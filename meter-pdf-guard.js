'use strict';

/**
 * 大 PDF 防会话溢出与按页安全切片保护模块 (meter-pdf-guard.js)
 * 完全独立模块，不触碰 meter-core.js 与 src/renderer/*：
 * 1. 发送前风险预检：纯 JS 零依赖探测 + Python (pypdf / pymupdf / stdlib) 深度探测，
 *    输出页数、原始字节数、Base64 传输体积、文字型/扫描型/图文混排粗分类与可配置启发式风险分级；
 * 2. 无损按页切片：将指定页码范围导出到独立临时副本（绝不修改原 PDF），无切片依赖时安全降级为只检不切；
 * 3. 可选 PreToolUse 保护 Hook（默认关闭，按需开启）：
 *    仅操作 ~/.gemini/config/hooks.json 中独立键 "pdf-read-guard"，绝不污染其他 Hook，支持测试路径隔离。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const childProcess = require('child_process');

const HOOK_NAME = 'pdf-read-guard';
const SCRIPT_FILENAME = 'pdf_slice_guard.py';
const HOOK_MATCHER = 'read_file|view_file';
const SLICE_DIR_NAME = 'ag-pdf-guard-slices';
const SLICE_SUFFIX = '.agslice.pdf';

const DEFAULT_THRESHOLDS = Object.freeze({
  warnMb: 8,
  highRiskMb: 16,
  warnPages: 30,
  highRiskPages: 80,
  scannedWarnMb: 4,
  scannedHighRiskMb: 8,
  scannedWarnPages: 15,
  scannedHighRiskPages: 25,
  warnAccumulatedRefs: 3,
  highRiskAccumulatedRefs: 5,
  warnAccumulatedMb: 12,
  highRiskAccumulatedMb: 20,
  warnAccumulatedPages: 60,
  highRiskAccumulatedPages: 120
});

const THRESHOLD_DISCLAIMER =
  '以上风险分级仅基于本地启发式防溢出参考阈值（可自定义，非所有模型或服务商的统一官方上限）；' +
  '不同模型、接口与网关对单次请求体积、页数及多轮累计载荷的限制存在差异。';

const CONTENT_TYPE_LABELS = Object.freeze({
  text: '文字型',
  scanned: '扫描型',
  mixed: '图文混排',
  unknown: '未知'
});

const PY_PROBE_CODE =
  "import sys, importlib.util; libs=[]; importlib.util.find_spec('pypdf') and libs.append('pypdf'); (importlib.util.find_spec('pymupdf') or importlib.util.find_spec('fitz')) and libs.append('pymupdf'); importlib.util.find_spec('PyPDF2') and libs.append('PyPDF2'); print(f'{sys.version_info[0]}.{sys.version_info[1]}|{sys.executable}|{\",\".join(libs)}'); raise SystemExit(0 if sys.version_info >= (3, 9) else 1)";

const WIN_UNSAFE_RE = /[\s"&|<>^%()!']/;
const POSIX_SAFE_RE = /^[A-Za-z0-9_./:@+-]+$/;

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isTestModeActive() {
  return (
    process.env.AG_METER_TEST_MODE === '1' ||
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT)
  );
}

function base64EncodedSize(rawBytes) {
  const n = Number(rawBytes);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.ceil(n / 3) * 4;
}

function roundMb(bytes) {
  return Math.round((Number(bytes || 0) / (1024 * 1024)) * 1000) / 1000;
}

function formatSizeHuman(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function isSlicedPdfPath(pdfPath) {
  const raw = String(pdfPath || '').trim();
  if (!raw) return false;
  const lowBase = path.basename(raw).toLowerCase();
  return lowBase.endsWith(SLICE_SUFFIX);
}

function getDefaultSliceDir(options = {}) {
  if (options && typeof options.outDir === 'string' && options.outDir.trim()) {
    return path.resolve(options.outDir.trim());
  }
  if (process.env.AG_PDF_GUARD_SLICE_DIR && process.env.AG_PDF_GUARD_SLICE_DIR.trim()) {
    return path.resolve(process.env.AG_PDF_GUARD_SLICE_DIR.trim());
  }
  return path.join(os.tmpdir(), SLICE_DIR_NAME);
}

/**
 * 解析 1-indexed 页码范围字符串（如 "1-5"、"1,3,5-8"），返回升序去重数组。
 */
function parsePageRange(spec, totalPages = null) {
  if (typeof spec !== 'string' || !spec.trim()) {
    throw new Error('页码范围不能为空，请使用如 1-5 或 1,3,5-8 的格式');
  }
  const tokens = spec.split(',').map(s => s.trim());
  const set = new Set();
  for (const tok of tokens) {
    if (!tok) {
      throw new Error(`页码范围包含空项: "${spec}"`);
    }
    if (tok.includes('-')) {
      const parts = tok.split('-').map(s => s.trim());
      if (parts.length !== 2 || !/^\d+$/.test(parts[0]) || !/^\d+$/.test(parts[1])) {
        throw new Error(`无效的页码区间 "${tok}"，请使用如 1-5 的正整数区间`);
      }
      const start = Number(parts[0]);
      const end = Number(parts[1]);
      if (start < 1 || end < 1) {
        throw new Error(`页码必须从 1 开始: "${tok}"`);
      }
      if (start > end) {
        throw new Error(`页码区间起止倒置 (${start} > ${end}): "${tok}"`);
      }
      if (end - start > 5000) {
        throw new Error(`单次请求页码跨度过大: "${tok}"`);
      }
      for (let p = start; p <= end; p++) set.add(p);
    } else {
      if (!/^\d+$/.test(tok)) {
        throw new Error(`无效页码 "${tok}"，页码必须为正整数`);
      }
      const p = Number(tok);
      if (p < 1) {
        throw new Error(`页码必须从 1 开始: "${tok}"`);
      }
      set.add(p);
    }
  }
  const pages = Array.from(set).sort((a, b) => a - b);
  if (!pages.length) {
    throw new Error('未解析出任何有效页码');
  }
  if (Number.isInteger(totalPages) && totalPages > 0) {
    const invalid = pages.find(p => p > totalPages);
    if (invalid !== undefined) {
      throw new Error(`请求页码 ${invalid} 超出 PDF 总页数 ${totalPages}（合法范围 1-${totalPages}）`);
    }
  }
  return pages;
}

function resolveThresholds(overrides = {}) {
  const th = { ...DEFAULT_THRESHOLDS };
  const envMap = {
    warnMb: process.env.AG_PDF_GUARD_WARN_MB,
    highRiskMb: process.env.AG_PDF_GUARD_HIGH_RISK_MB,
    warnPages: process.env.AG_PDF_GUARD_WARN_PAGES,
    highRiskPages: process.env.AG_PDF_GUARD_HIGH_RISK_PAGES
  };
  for (const [k, raw] of Object.entries(envMap)) {
    if (raw !== undefined && String(raw).trim()) {
      const n = Number(raw);
      if (Number.isFinite(n) && n > 0) {
        th[k] = Number.isInteger(DEFAULT_THRESHOLDS[k]) ? Math.round(n) : n;
      }
    }
  }
  if (overrides && typeof overrides === 'object') {
    for (const [k, raw] of Object.entries(overrides)) {
      if (Object.prototype.hasOwnProperty.call(th, k) && raw !== undefined && raw !== null) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) {
          th[k] = Number.isInteger(DEFAULT_THRESHOLDS[k]) ? Math.round(n) : n;
        }
      }
    }
  }
  if (th.highRiskMb < th.warnMb) th.highRiskMb = th.warnMb;
  if (th.highRiskPages < th.warnPages) th.highRiskPages = th.warnPages;
  return th;
}

/**
 * 可配置启发式风险分级（不将社区经验阈值硬编码成所有模型的固定官方上限）
 */
function evaluatePdfRisk({
  fileBytes = 0,
  base64Bytes = null,
  pageCount = null,
  contentType = 'unknown',
  accumulatedRefs = 1,
  accumulatedBytes = 0,
  accumulatedPages = 0,
  thresholds = {}
} = {}) {
  const th = resolveThresholds(thresholds);
  const rawBytes = Math.max(0, Number(fileBytes) || 0);
  const b64Bytes = base64Bytes !== null && base64Bytes !== undefined
    ? Math.max(0, Number(base64Bytes) || 0)
    : base64EncodedSize(rawBytes);
  const pages = Number.isInteger(pageCount) && pageCount > 0 ? pageCount : null;
  const cType = Object.prototype.hasOwnProperty.call(CONTENT_TYPE_LABELS, contentType) ? contentType : 'unknown';

  const warnBytes = th.warnMb * 1024 * 1024;
  const highBytes = th.highRiskMb * 1024 * 1024;
  const scannedWarnBytes = th.scannedWarnMb * 1024 * 1024;
  const scannedHighBytes = th.scannedHighRiskMb * 1024 * 1024;
  const warnAccBytes = th.warnAccumulatedMb * 1024 * 1024;
  const highAccBytes = th.highRiskAccumulatedMb * 1024 * 1024;

  const order = { safe: 0, warn: 1, high_risk: 2 };
  let riskLevel = 'safe';
  const riskReasons = [];
  const bump = (lvl, reason) => {
    if (order[lvl] > order[riskLevel]) riskLevel = lvl;
    riskReasons.push(reason);
  };

  if (rawBytes > highBytes) {
    bump(
      'high_risk',
      `单文件体积 ${formatSizeHuman(rawBytes)}（Base64 约 ${formatSizeHuman(b64Bytes)}）超过高风险参考线 ${th.highRiskMb} MB`
    );
  } else if (rawBytes > warnBytes) {
    bump(
      'warn',
      `单文件体积 ${formatSizeHuman(rawBytes)}（Base64 约 ${formatSizeHuman(b64Bytes)}）超过预警参考线 ${th.warnMb} MB`
    );
  }

  if (pages !== null) {
    if (pages > th.highRiskPages) {
      bump('high_risk', `总页数 ${pages} 页超过高风险参考线 ${th.highRiskPages} 页`);
    } else if (pages > th.warnPages) {
      bump('warn', `总页数 ${pages} 页超过预警参考线 ${th.warnPages} 页`);
    }
  }

  if (cType === 'scanned') {
    if ((pages !== null && pages > th.scannedHighRiskPages) || rawBytes > scannedHighBytes) {
      bump(
        'high_risk',
        `检测到扫描型 PDF（${pages ?? '未知'} 页 / ${formatSizeHuman(rawBytes)}），按页视觉编码载荷与溢出风险显著偏高`
      );
    } else if ((pages !== null && pages > th.scannedWarnPages) || rawBytes > scannedWarnBytes) {
      bump(
        'warn',
        `检测到扫描型 PDF（${pages ?? '未知'} 页 / ${formatSizeHuman(rawBytes)}），建议按小页窗切片读取以降低图像载荷`
      );
    }
  }

  const effRefs = Math.max(1, Math.floor(Number(accumulatedRefs) || 1));
  const effAccBytes = Math.max(rawBytes, Number(accumulatedBytes) || 0);
  const effAccPages = Math.max(pages || 0, Math.floor(Number(accumulatedPages) || 0));

  if (effRefs >= th.highRiskAccumulatedRefs) {
    bump(
      'high_risk',
      `本会话累计引用 PDF 已达 ${effRefs} 份（参考线 ${th.highRiskAccumulatedRefs} 份），多份附件叠加易触发会话载荷溢出`
    );
  } else if (effRefs >= th.warnAccumulatedRefs) {
    bump(
      'warn',
      `本会话累计引用 PDF 已达 ${effRefs} 份（预警线 ${th.warnAccumulatedRefs} 份），建议控制单会话内大 PDF 累计引用数`
    );
  }

  if (effRefs > 1) {
    if (effAccBytes > highAccBytes) {
      bump(
        'high_risk',
        `本会话累计 PDF 原始体积约 ${formatSizeHuman(effAccBytes)}（Base64 约 ${formatSizeHuman(base64EncodedSize(effAccBytes))}），超过累计高风险参考线 ${th.highRiskAccumulatedMb} MB`
      );
    } else if (effAccBytes > warnAccBytes) {
      bump(
        'warn',
        `本会话累计 PDF 原始体积约 ${formatSizeHuman(effAccBytes)}，超过累计预警参考线 ${th.warnAccumulatedMb} MB`
      );
    }
    if (effAccPages > th.highRiskAccumulatedPages) {
      bump('high_risk', `本会话累计 PDF 页数约 ${effAccPages} 页，超过累计高风险参考线 ${th.highRiskAccumulatedPages} 页`);
    } else if (effAccPages > th.warnAccumulatedPages) {
      bump('warn', `本会话累计 PDF 页数约 ${effAccPages} 页，超过累计预警参考线 ${th.warnAccumulatedPages} 页`);
    }
  }

  const recommendedBatchSize =
    cType === 'scanned' || riskLevel === 'high_risk'
      ? 5
      : (cType === 'mixed' || riskLevel === 'warn' ? 10 : 15);
  const endP = pages ? Math.min(pages, recommendedBatchSize) : recommendedBatchSize;
  const suggestedRange = endP > 1 ? `1-${endP}` : '1';

  return {
    riskLevel,
    riskReasons,
    thresholdDisclaimer: THRESHOLD_DISCLAIMER,
    thresholds: th,
    recommendedBatchSize,
    suggestedRange,
    accumulated: {
      refs: effRefs,
      bytes: effAccBytes,
      base64Bytes: base64EncodedSize(effAccBytes),
      pages: effAccPages
    }
  };
}

function extractTextCharsFromPdfStreamLatin1(streamStr) {
  let chars = 0;
  const btRe = /\bBT\b([\s\S]*?)\bET\b/g;
  let bm;
  while ((bm = btRe.exec(streamStr)) !== null) {
    const block = bm[1];
    const litRe = /\((?:\\.|[^\\)])*\)/g;
    let lm;
    while ((lm = litRe.exec(block)) !== null) {
      const inner = lm[0].slice(1, -1).replace(/\\./g, 'x').replace(/\s+/g, '');
      chars += inner.length;
    }
    const hexRe = /<([0-9A-Fa-f\s]{2,})>\s*(?:Tj|['"\]]|TJ)/g;
    let hm;
    while ((hm = hexRe.exec(block)) !== null) {
      const hexDigits = hm[1].replace(/\s+/g, '');
      chars += Math.max(1, Math.floor(hexDigits.length / 4));
    }
  }
  return chars;
}

/**
 * 纯 Node.js 标准库 PDF 结构探测（完全不依赖 Python 或第三方包）
 */
function inspectPdfPureJs(pdfPathInput, options = {}) {
  const pdfPath = path.resolve(String(pdfPathInput || ''));
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`PDF 文件不存在: ${pdfPath}`);
  }
  const st = fs.statSync(pdfPath);
  if (!st.isFile()) {
    throw new Error(`目标路径不是常规文件: ${pdfPath}`);
  }

  const fileBytes = st.size;
  const b64Bytes = base64EncodedSize(fileBytes);
  const scanCap = Math.min(fileBytes, 32 * 1024 * 1024);

  const fd = fs.openSync(pdfPath, 'r');
  let headBuf;
  let mainBuf;
  let tailBuf = Buffer.alloc(0);
  try {
    headBuf = Buffer.alloc(Math.min(1024, fileBytes));
    fs.readSync(fd, headBuf, 0, headBuf.length, 0);
    mainBuf = Buffer.alloc(scanCap);
    fs.readSync(fd, mainBuf, 0, scanCap, 0);
    if (fileBytes > scanCap) {
      const tailLen = Math.min(1024 * 1024, fileBytes);
      tailBuf = Buffer.alloc(tailLen);
      fs.readSync(fd, tailBuf, 0, tailLen, fileBytes - tailLen);
    }
  } finally {
    fs.closeSync(fd);
  }

  const headStr = headBuf.toString('latin1');
  const hdrMatch = headStr.match(/%PDF-(\d+\.\d+)/);
  if (!hdrMatch) {
    throw new Error('不是有效的 PDF 文件（文件头缺少 %PDF- 标识）');
  }
  const pdfVersion = hdrMatch[1];

  const mainStr = mainBuf.toString('latin1');
  const tailStr = tailBuf.length ? tailBuf.toString('latin1') : '';
  const encrypted = /\/Encrypt\b/.test(mainStr) || /\/Encrypt\b/.test(tailStr);

  const extraObjParts = [];
  let streamTextChars = 0;
  let streamTextBlocks = 0;
  let inlineImages = 0;
  let streamsScanned = 0;

  const streamHdrRe = /(<<[\s\S]{0,2048}?>>)\s*stream\r?\n/g;
  let sm;
  while ((sm = streamHdrRe.exec(mainStr)) !== null && streamsScanned < 160) {
    const dictStr = sm[1];
    const startOffset = sm.index + sm[0].length;
    const endOffset = mainStr.indexOf('endstream', startOffset);
    if (endOffset < 0) continue;
    streamsScanned++;
    if (/\/Subtype\s*\/Image\b/.test(dictStr)) continue;

    let sliceEnd = endOffset;
    if (sliceEnd >= 2 && mainBuf[sliceEnd - 2] === 13 && mainBuf[sliceEnd - 1] === 10) sliceEnd -= 2;
    else if (sliceEnd >= 1 && mainBuf[sliceEnd - 1] === 10) sliceEnd -= 1;

    let decodedBuf = mainBuf.subarray(startOffset, sliceEnd);
    if (/\/FlateDecode\b/.test(dictStr)) {
      try {
        decodedBuf = zlib.inflateSync(decodedBuf, { maxOutputLength: 512 * 1024 });
      } catch {
        continue;
      }
    }
    const decodedStr = decodedBuf.toString('latin1');
    if (/\/Type\s*\/ObjStm\b/.test(dictStr)) {
      extraObjParts.push(decodedStr);
    } else {
      if (decodedStr.includes('BT') && decodedStr.includes('ET')) {
        const c = extractTextCharsFromPdfStreamLatin1(decodedStr);
        if (c > 0) {
          streamTextChars += c;
          streamTextBlocks++;
        }
      }
      if (/\bBI\b[\s\S]{0,1024}?\bID\b[\s\S]*?\bEI\b/.test(decodedStr)) {
        inlineImages++;
      }
    }
  }

  const corpus = [mainStr, tailStr, ...extraObjParts].join('\n');

  let pageCount = null;
  const catalogRe = /\/Type\s*\/Catalog\b[\s\S]{0,2048}?\/Pages\s+(\d+)\s+(\d+)\s+R/g;
  let lastCatalog = null;
  let cm;
  while ((cm = catalogRe.exec(corpus)) !== null) {
    lastCatalog = cm;
  }
  if (lastCatalog) {
    const objRe = new RegExp(`(?:^|[\\r\\n])\\s*${lastCatalog[1]}\\s+${lastCatalog[2]}\\s+obj\\b([\\s\\S]*?)endobj`, 'g');
    let lastObj = null;
    let om;
    while ((om = objRe.exec(corpus)) !== null) lastObj = om;
    if (lastObj) {
      const cntM = lastObj[1].match(/\/Count\s+(\d+)/);
      if (cntM) pageCount = Number(cntM[1]);
    }
  }

  if (!pageCount) {
    const pagesDictRe = /<<[^<>]{0,2048}\/Type\s*\/Pages\b[^<>]{0,2048}>>/g;
    let maxCnt = 0;
    let pm;
    while ((pm = pagesDictRe.exec(corpus)) !== null) {
      const cntM = pm[0].match(/\/Count\s+(\d+)/);
      if (cntM) maxCnt = Math.max(maxCnt, Number(cntM[1]));
    }
    if (maxCnt > 0) pageCount = maxCnt;
  }

  const leafPages = (corpus.match(/\/Type\s*\/Page(?![A-Za-z0-9_])/g) || []).length;
  if (!pageCount && leafPages > 0) pageCount = leafPages;

  const imageXObjects = (corpus.match(/\/Subtype\s*\/Image\b/g) || []).length;
  const totalImages = imageXObjects + inlineImages;
  const hasFonts = /\/Font\b/.test(corpus);

  const sampledPages = Math.min(pageCount || 1, Math.max(1, streamTextBlocks, totalImages, leafPages || 1));
  const textPages = streamTextBlocks > 0 ? streamTextBlocks : (streamTextChars > 0 || (hasFonts && totalImages === 0) ? 1 : 0);
  const imagePages = totalImages > 0 ? Math.min(sampledPages, totalImages) : 0;

  let contentType = 'unknown';
  if (imagePages === 0 && totalImages === 0) {
    contentType = (textPages > 0 || streamTextChars > 0 || (hasFonts && !encrypted)) ? 'text' : 'unknown';
  } else if (textPages === 0 || (streamTextChars / Math.max(1, sampledPages) < 20 && textPages / Math.max(1, sampledPages) < 0.25)) {
    contentType = 'scanned';
  } else {
    contentType = 'mixed';
  }

  const estPages = pageCount || sampledPages || 1;
  const scale = sampledPages > 0 && estPages > sampledPages ? estPages / sampledPages : 1;
  const estChars = Math.round(streamTextChars * scale);
  const textLow = estChars > 0 ? Math.ceil(estChars / 4) : 0;
  const textHigh = estChars > 0 ? Math.ceil(estChars * 1.2) : 0;
  const visLow = contentType === 'scanned' ? estPages * 900 : (contentType === 'mixed' ? Math.max(1, Math.round(imagePages * scale)) * 500 : (contentType === 'unknown' ? estPages * 300 : 0));
  const visHigh = contentType === 'scanned' ? estPages * 2200 : (contentType === 'mixed' ? Math.max(1, Math.round(imagePages * scale)) * 1600 : (contentType === 'unknown' ? estPages * 1500 : 0));

  const risk = evaluatePdfRisk({
    fileBytes,
    base64Bytes: b64Bytes,
    pageCount,
    contentType,
    accumulatedRefs: options.accumulatedRefs,
    accumulatedBytes: options.accumulatedBytes,
    accumulatedPages: options.accumulatedPages,
    thresholds: options.thresholds
  });

  return {
    ok: true,
    path: pdfPath,
    fileName: path.basename(pdfPath),
    isSlicedCopy: isSlicedPdfPath(pdfPath),
    fileBytes,
    fileMB: roundMb(fileBytes),
    base64Bytes: b64Bytes,
    base64MB: roundMb(b64Bytes),
    base64OverheadRatio: fileBytes > 0 ? Math.round((b64Bytes / fileBytes) * 10000) / 10000 : 1,
    pdfVersion,
    encrypted,
    pageCount,
    pageCountExact: false,
    probeBackend: 'pure-js',
    availableBackends: [],
    probeWarnings: [],
    sampledPages,
    textPagesSampled: textPages,
    imagePagesSampled: imagePages,
    sampledTextChars: streamTextChars,
    sampledImageCount: totalImages,
    contentType,
    contentTypeLabel: CONTENT_TYPE_LABELS[contentType],
    estimatedTokens: {
      low: Math.max(1, textLow + visLow),
      high: Math.max(1, textHigh + visHigh),
      estimatedTextChars: estChars
    },
    ...risk,
    suggestedCommand: `node cli.js pdf-check "${pdfPath}" --pages ${risk.suggestedRange} --extract`
  };
}

function resolveBundledPdfGuardScript(options = {}) {
  const candidates = [];
  if (options && typeof options.bundledScriptPath === 'string' && options.bundledScriptPath.trim()) {
    candidates.push(path.resolve(options.bundledScriptPath.trim()));
  }
  candidates.push(
    path.join(__dirname, 'scripts', SCRIPT_FILENAME),
    path.join(__dirname, 'dist', 'scripts', SCRIPT_FILENAME),
    path.join(__dirname, '..', 'scripts', SCRIPT_FILENAME)
  );
  for (const cand of candidates) {
    try {
      if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        const buf = fs.readFileSync(cand);
        return {
          path: cand,
          content: buf.toString('utf8'),
          sha256: sha256Buffer(buf)
        };
      }
    } catch {}
  }
  return { path: null, content: null, sha256: null };
}

function collectPythonCandidates(options = {}) {
  const platform = options.platform || process.platform;
  const home = options.homeDir ? path.resolve(options.homeDir) : os.homedir();
  const candidates = [];

  if (process.env.AG_METER_PYTHON && process.env.AG_METER_PYTHON.trim()) {
    candidates.push({ command: process.env.AG_METER_PYTHON.trim(), preferBare: false });
  }

  if (platform === 'win32') {
    candidates.push({ command: 'python', preferBare: true });
    candidates.push({ command: 'python3', preferBare: true });
    candidates.push({ command: 'py', args: ['-3'], preferBare: true });
    for (const exe of [
      path.join(home, '.gemini', 'antigravity-cli', 'runtimes', 'python', 'python.exe'),
      path.join(home, '.gemini', 'antigravity', 'runtimes', 'python', 'python.exe')
    ]) {
      if (fs.existsSync(exe)) candidates.push({ command: exe, preferBare: false });
    }
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    for (const rootDir of [
      path.join(localAppData, 'Programs', 'Python'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Python')
    ]) {
      try {
        if (!fs.existsSync(rootDir)) continue;
        const dirs = fs.readdirSync(rootDir).filter(d => /^Python3\d+/i.test(d)).sort().reverse();
        for (const d of dirs) {
          const exe = path.join(rootDir, d, 'python.exe');
          if (fs.existsSync(exe)) candidates.push({ command: exe, preferBare: false });
        }
      } catch {}
    }
  } else {
    for (const p of [
      path.join(home, '.gemini/antigravity-cli/runtimes/python/bin/python3'),
      '/opt/homebrew/bin/python3',
      '/usr/local/bin/python3',
      '/usr/bin/python3'
    ]) {
      try {
        if (fs.existsSync(p)) candidates.push({ command: p, preferBare: false });
      } catch {}
    }
    candidates.push({ command: 'python3', preferBare: true });
    candidates.push({ command: 'python', preferBare: true });
  }
  return candidates;
}

function parsePythonProbeOutput(stdout) {
  const line = String(stdout || '').trim().split(/\r?\n/)[0] || '';
  const parts = line.split('|');
  if (parts.length < 2) return null;
  const version = parts[0].trim();
  const executable = parts[1].trim();
  const libsRaw = (parts[2] || '').trim();
  if (executable && /microsoft[\\/]windowsapps[\\/]python/i.test(executable)) {
    return null;
  }
  const [majStr, minStr] = version.split('.');
  const major = Number(majStr);
  const minor = Number(minStr);
  if (!Number.isInteger(major) || !Number.isInteger(minor)) return null;
  return {
    ok: major > 3 || (major === 3 && minor >= 9),
    version,
    major,
    minor,
    executable,
    pdfLibs: libsRaw ? libsRaw.split(',').filter(Boolean) : []
  };
}

let cachedPythonProbe = null;

function clearPythonProbeCache() {
  cachedPythonProbe = null;
}

function resolvePythonForPdfGuard(options = {}) {
  if (typeof options._pythonProbe === 'function') {
    return options._pythonProbe();
  }
  if (options.useCache !== false && cachedPythonProbe && !options.platform && !options.homeDir) {
    return { ...cachedPythonProbe };
  }
  let detectedOldVer = null;
  for (const cand of collectPythonCandidates(options)) {
    const args = [...(cand.args || []), '-c', PY_PROBE_CODE];
    try {
      const out = childProcess.execFileSync(cand.command, args, {
        encoding: 'utf8',
        timeout: 4000,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      const parsed = parsePythonProbeOutput(out);
      if (parsed && parsed.ok) {
        const res = {
          ok: true,
          command: cand.preferBare ? cand.command : (parsed.executable || cand.command),
          executable: parsed.executable || cand.command,
          version: parsed.version,
          pdfLibs: parsed.pdfLibs
        };
        if (!options.platform && !options.homeDir) cachedPythonProbe = res;
        return { ...res };
      }
      if (parsed && !detectedOldVer) detectedOldVer = parsed.version;
    } catch (err) {
      const parsed = parsePythonProbeOutput(err?.stdout);
      if (parsed && !detectedOldVer) detectedOldVer = parsed.version;
    }
  }
  return { ok: false, command: null, executable: null, version: detectedOldVer, pdfLibs: [] };
}

/**
 * 综合 PDF 发送前预检与可选无损按页切片：
 * - 优先使用 scripts/pdf_slice_guard.py（支持 pypdf / pymupdf 无损切片 + stdlib 回退）
 * - 无 Python 时自动降级到纯 Node.js 探测（extract 请求安全降级为只检不切，原文件绝对不动）
 */
function checkPdf(pdfPathInput, options = {}) {
  const pdfPath = path.resolve(String(pdfPathInput || ''));
  if (!pdfPathInput || !fs.existsSync(pdfPath)) {
    return { ok: false, error: `PDF 文件不存在: ${pdfPath || '(空路径)'}` };
  }
  if (!fs.statSync(pdfPath).isFile()) {
    return { ok: false, error: `目标路径不是常规文件: ${pdfPath}` };
  }

  const usePureJsOnly = Boolean(options.pureJsOnly);
  const pyInfo = usePureJsOnly ? { ok: false } : resolvePythonForPdfGuard(options);
  const bundled = resolveBundledPdfGuardScript(options);

  if (pyInfo.ok && bundled.path) {
    const pyArgs = ['-X', 'utf8', bundled.path, 'inspect', pdfPath];
    if (options.pages) pyArgs.push('--pages', String(options.pages));
    if (options.extract) pyArgs.push('--extract');
    if (options.outDir) pyArgs.push('--out-dir', path.resolve(String(options.outDir)));
    if (options.accumulatedRefs) pyArgs.push('--refs', String(options.accumulatedRefs));
    if (options.accumulatedBytes) pyArgs.push('--accumulated-bytes', String(options.accumulatedBytes));
    if (options.accumulatedPages) pyArgs.push('--accumulated-pages', String(options.accumulatedPages));
    if (options.noPdfLibs) pyArgs.push('--no-pdf-libs');
    if (options.thresholds?.warnMb) pyArgs.push('--warn-mb', String(options.thresholds.warnMb));
    if (options.thresholds?.highRiskMb) pyArgs.push('--high-risk-mb', String(options.thresholds.highRiskMb));
    if (options.thresholds?.warnPages) pyArgs.push('--warn-pages', String(options.thresholds.warnPages));
    if (options.thresholds?.highRiskPages) pyArgs.push('--high-risk-pages', String(options.thresholds.highRiskPages));

    const run = childProcess.spawnSync(pyInfo.executable || pyInfo.command, pyArgs, {
      encoding: 'utf8',
      timeout: options.timeoutMs || 30000,
      windowsHide: true
    });
    const stdoutStr = String(run.stdout || '').trim();
    if (stdoutStr) {
      const candidates = [stdoutStr, stdoutStr.split(/\r?\n/).reverse().find(l => l.trim().startsWith('{')) || ''];
      for (const cand of candidates) {
        if (!cand) continue;
        try {
          const parsed = JSON.parse(cand);
          if (parsed && typeof parsed === 'object') {
            return parsed;
          }
        } catch {}
      }
    }
    if (run.status !== 0 && !options.fallbackToPureJsOnPyError) {
      return {
        ok: false,
        error: `Python PDF 检测脚本执行失败: ${String(run.stderr || run.error?.message || '').trim() || `exit ${run.status}`}`
      };
    }
  }

  // Fallback to zero-dependency pure-JS inspection
  try {
    const report = inspectPdfPureJs(pdfPath, options);
    if (options.pages) {
      const parsedPages = parsePageRange(String(options.pages), report.pageCount);
      report.requestedPages = parsedPages;
      report.requestedPageSpec = String(options.pages);
    }
    if (options.extract) {
      const effectiveSpec = options.pages ? String(options.pages) : report.suggestedRange;
      const requestedPages = parsePageRange(effectiveSpec, report.pageCount);
      report.extract = {
        ok: false,
        degraded: true,
        reason: 'missing_python_runtime',
        requestedPages,
        pageSpec: effectiveSpec,
        originalUntouched: true,
        message: '未检测到 Python 3.9+ 运行环境，已安全降级为纯 JS 只检不切，原 PDF 文件未做任何修改。',
        installHint: '安装 Python 3.10+ 后执行: pip install pypdf  (或 pip install pymupdf)'
      };
    }
    return report;
  } catch (err) {
    return {
      ok: false,
      error: err?.message || String(err)
    };
  }
}

// ============================================================================
// PreToolUse Hook 管理（独立键 pdf-read-guard，零污染同级 Hook，支持隔离测试路径）
// ============================================================================

function resolveGeminiConfigDir(options = {}) {
  if (options && typeof options.configDir === 'string' && options.configDir.trim()) {
    return path.resolve(options.configDir.trim());
  }
  if (options && typeof options.homeDir === 'string' && options.homeDir.trim()) {
    return path.join(path.resolve(options.homeDir.trim()), '.gemini', 'config');
  }
  if (process.env.AG_PDF_GUARD_CONFIG_DIR && process.env.AG_PDF_GUARD_CONFIG_DIR.trim()) {
    return path.resolve(process.env.AG_PDF_GUARD_CONFIG_DIR.trim());
  }
  if (process.env.AG_METER_GEMINI_CONFIG_DIR && process.env.AG_METER_GEMINI_CONFIG_DIR.trim()) {
    return path.resolve(process.env.AG_METER_GEMINI_CONFIG_DIR.trim());
  }
  if (isTestModeActive()) {
    return path.join(os.tmpdir(), 'ag-pdf-guard-isolated-gemini-config');
  }
  return path.join(os.homedir(), '.gemini', 'config');
}

function quotePosixArg(arg) {
  const s = String(arg || '');
  if (POSIX_SAFE_RE.test(s)) return s;
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

function escapeCmdSetVal(val) {
  return String(val || '').replace(/([\^&|<>()])/g, '^$1');
}

function buildHookCommand(pythonCmd, deployedScriptPath, platform = process.platform) {
  const py = String(pythonCmd || (platform === 'win32' ? 'python' : 'python3')).trim();
  const normScript = String(deployedScriptPath || '').replace(/\\/g, '/');

  if (platform !== 'win32') {
    return `${quotePosixArg(py)} -X utf8 ${quotePosixArg(normScript)}`;
  }

  const pyUnsafe = WIN_UNSAFE_RE.test(py);
  const scriptUnsafe = WIN_UNSAFE_RE.test(normScript);
  if (!pyUnsafe && !scriptUnsafe) {
    return `${py} -X utf8 ${normScript}`;
  }

  const b64 = Buffer.from(normScript, 'utf8').toString('base64');
  const runnerArgs = `-X utf8 -c __import__('runpy').run_path(__import__('base64').b64decode('${b64}').decode('utf-8'),run_name='__main__')#${SCRIPT_FILENAME}`;
  if (!pyUnsafe) {
    return `${py} ${runnerArgs}`;
  }

  const pyDir = path.win32.dirname(py).replace(/\//g, '\\');
  const pyBase = path.win32.basename(py);
  if (!WIN_UNSAFE_RE.test(pyBase) && pyDir && pyDir !== '.' && !pyDir.includes(';')) {
    return `set PATH=${escapeCmdSetVal(pyDir)};%PATH%&&${pyBase} ${runnerArgs}`;
  }
  return `call "${py}" ${runnerArgs}`;
}

function isSymlinkPath(targetPath) {
  try {
    return fs.lstatSync(targetPath).isSymbolicLink();
  } catch {
    return false;
  }
}

function hasAnySymlink(paths) {
  return paths.some(p => isSymlinkPath(p));
}

function readHooksJsonSafe(hooksJsonPath, guardPaths = []) {
  if (hasAnySymlink([...guardPaths, hooksJsonPath])) {
    return {
      exists: true,
      valid: false,
      isSymlink: true,
      error: '检测到 ~/.gemini/config 或 hooks.json 为符号链接，出于安全考虑已中止读写'
    };
  }
  if (!fs.existsSync(hooksJsonPath)) {
    return { exists: false, valid: true, data: {} };
  }
  try {
    const stat = fs.statSync(hooksJsonPath);
    if (!stat.isFile()) {
      return {
        exists: true,
        valid: false,
        error: 'hooks.json 不是常规文件，为保护现有 Hook 配置已中止操作'
      };
    }
    const raw = fs.readFileSync(hooksJsonPath, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        exists: true,
        valid: false,
        error: 'hooks.json 根节点必须为 JSON 对象，为保护现有 Hook 配置已中止写入'
      };
    }
    return { exists: true, valid: true, data: parsed };
  } catch {
    return {
      exists: true,
      valid: false,
      error: 'hooks.json 格式损坏或无法解析，为保护现有其他 Hook 配置已中止写入'
    };
  }
}

function writeFileAtomic(targetPath, content, mode = undefined) {
  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(targetPath)}.tmp_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  try {
    if (Buffer.isBuffer(content)) {
      fs.writeFileSync(tmpPath, content);
    } else {
      fs.writeFileSync(tmpPath, content, 'utf8');
    }
    if (mode !== undefined && process.platform !== 'win32') {
      try { fs.chmodSync(tmpPath, mode); } catch {}
    }
    fs.renameSync(tmpPath, targetPath);
  } catch (err) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    throw err;
  }
}

function extractHookHandlerFromEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const groups = Array.isArray(entry.PreToolUse) ? entry.PreToolUse : [];
  for (const grp of groups) {
    if (!grp || typeof grp !== 'object') continue;
    const handlers = Array.isArray(grp.hooks) ? grp.hooks : [];
    for (const h of handlers) {
      if (h && typeof h === 'object' && typeof h.command === 'string' && h.command.includes(SCRIPT_FILENAME)) {
        return { matcher: grp.matcher || HOOK_MATCHER, command: h.command, timeout: h.timeout || 10 };
      }
    }
  }
  return null;
}

function getPdfGuardStatus(options = {}) {
  const configDir = resolveGeminiConfigDir(options);
  const hooksDir = path.join(configDir, 'hooks');
  const hooksJsonPath = path.join(configDir, 'hooks.json');
  const deployedScriptPath = path.join(hooksDir, SCRIPT_FILENAME);
  const bundled = resolveBundledPdfGuardScript(options);
  const pyInfo = resolvePythonForPdfGuard(options);

  const hooksRead = readHooksJsonSafe(hooksJsonPath, [configDir, hooksDir, deployedScriptPath]);
  const otherHookNames = hooksRead.valid
    ? Object.keys(hooksRead.data).filter(k => k !== HOOK_NAME)
    : [];

  let hookRegistered = false;
  let hookEnabled = false;
  let currentCommand = null;
  let currentMatcher = null;
  if (hooksRead.valid && hooksRead.data[HOOK_NAME]) {
    const entry = hooksRead.data[HOOK_NAME];
    const matched = extractHookHandlerFromEntry(entry);
    if (matched) {
      hookRegistered = true;
      hookEnabled = entry.enabled !== false;
      currentCommand = matched.command;
      currentMatcher = matched.matcher;
    }
  }

  let scriptInstalled = false;
  let scriptMatchesBundled = false;
  if (!hasAnySymlink([configDir, hooksDir, deployedScriptPath]) && fs.existsSync(deployedScriptPath)) {
    try {
      if (fs.statSync(deployedScriptPath).isFile()) {
        scriptInstalled = true;
        const sha = sha256Buffer(fs.readFileSync(deployedScriptPath));
        scriptMatchesBundled = Boolean(bundled.sha256 && sha === bundled.sha256);
      }
    } catch {}
  }

  let status = 'not_installed';
  let error = null;
  if (!hooksRead.valid) {
    status = 'corrupt_hooks_json';
    error = hooksRead.error;
  } else if (hookRegistered && hookEnabled) {
    if (!scriptInstalled) {
      status = 'broken';
      error = `hooks.json 已注册 ${HOOK_NAME}，但缺失脚本 ${SCRIPT_FILENAME}`;
    } else if (!pyInfo.ok) {
      status = 'broken';
      error = '未检测到 Python 3.9+ 运行环境，Hook 无法执行';
    } else {
      status = 'enabled';
    }
  } else if (hookRegistered && !hookEnabled) {
    status = 'disabled';
  }

  return {
    ok: hooksRead.valid,
    status,
    enabled: status === 'enabled',
    hookName: HOOK_NAME,
    hookEvent: 'PreToolUse',
    matcher: currentMatcher || HOOK_MATCHER,
    hookRegistered,
    hookEnabled,
    scriptInstalled,
    scriptMatchesBundled,
    bundledAvailable: Boolean(bundled.path),
    bundledScriptPath: bundled.path,
    configDir,
    hooksJsonPath,
    hooksFileExists: hooksRead.exists,
    hooksFileValid: hooksRead.valid,
    deployedScriptPath,
    otherHookNames,
    pythonReady: Boolean(pyInfo.ok),
    pythonVersion: pyInfo.version || null,
    pythonCommand: pyInfo.command || null,
    pdfLibs: Array.isArray(pyInfo.pdfLibs) ? pyInfo.pdfLibs : [],
    command: currentCommand,
    error
  };
}

function isManagedPdfGuardScript(filePath, bundledSha = null) {
  if (!filePath || isSymlinkPath(filePath) || !fs.existsSync(filePath)) return false;
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return false;
    const buf = fs.readFileSync(filePath);
    if (bundledSha && sha256Buffer(buf) === bundledSha) return true;
    const head = buf.slice(0, 4096).toString('utf8');
    return head.includes('SLICE_SUFFIX = ".agslice.pdf"')
      || head.includes('ag-pdf-guard-slices')
      || head.includes('antigravity-context-viewer');
  } catch {
    return false;
  }
}

function isManagedPdfGuardHookEntry(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
  return Boolean(extractHookHandlerFromEntry(entry));
}

function enablePdfGuard(options = {}) {
  const configDir = resolveGeminiConfigDir(options);
  const hooksDir = path.join(configDir, 'hooks');
  const hooksJsonPath = path.join(configDir, 'hooks.json');
  const deployedScriptPath = path.join(hooksDir, SCRIPT_FILENAME);

  const hooksRead = readHooksJsonSafe(hooksJsonPath, [configDir, hooksDir, deployedScriptPath]);
  if (!hooksRead.valid) {
    return { ok: false, error: hooksRead.error, status: getPdfGuardStatus(options) };
  }

  // 所有权保护：不覆盖用户自建的同名非托管 Hook 或脚本
  if (
    hooksRead.exists
    && Object.prototype.hasOwnProperty.call(hooksRead.data, HOOK_NAME)
    && !isManagedPdfGuardHookEntry(hooksRead.data[HOOK_NAME])
    && options.force !== true
  ) {
    return {
      ok: false,
      error: `hooks.json 中已存在非本插件托管的同名 Hook "${HOOK_NAME}"，已拒绝覆盖以保护用户自定义配置`,
      status: getPdfGuardStatus(options)
    };
  }

  const pyInfo = resolvePythonForPdfGuard(options);
  if (!pyInfo.ok) {
    return {
      ok: false,
      error: '未检测到 Python 3.9+ 运行环境，请安装 Python 后再开启 PDF 读取保护 Hook',
      status: getPdfGuardStatus(options)
    };
  }

  const bundled = resolveBundledPdfGuardScript(options);
  if (!bundled.path || bundled.content === null) {
    return {
      ok: false,
      error: `未找到随包附带的 ${SCRIPT_FILENAME} 脚本文件`,
      status: getPdfGuardStatus(options)
    };
  }

  if (
    fs.existsSync(deployedScriptPath)
    && !isManagedPdfGuardScript(deployedScriptPath, bundled.sha256)
    && options.force !== true
  ) {
    return {
      ok: false,
      error: `hooks 目录已存在非本插件托管的 ${SCRIPT_FILENAME}，已拒绝覆盖`,
      status: getPdfGuardStatus(options)
    };
  }

  fs.mkdirSync(hooksDir, { recursive: true });

  let scriptChanged = false;
  if (!fs.existsSync(deployedScriptPath) || sha256Buffer(fs.readFileSync(deployedScriptPath)) !== bundled.sha256) {
    writeFileAtomic(deployedScriptPath, bundled.content, 0o755);
    scriptChanged = true;
  } else if (process.platform !== 'win32') {
    try { fs.chmodSync(deployedScriptPath, 0o755); } catch {}
  }

  const verifiedSha = sha256Buffer(fs.readFileSync(deployedScriptPath));
  if (verifiedSha !== bundled.sha256) {
    return { ok: false, error: `部署的 ${SCRIPT_FILENAME} SHA-256 校验失败`, status: getPdfGuardStatus(options) };
  }

  const targetCmd = buildHookCommand(pyInfo.command, deployedScriptPath, options.platform || process.platform);
  const nextEntry = {
    enabled: true,
    PreToolUse: [
      {
        matcher: HOOK_MATCHER,
        hooks: [
          {
            type: 'command',
            command: targetCmd,
            timeout: 10
          }
        ]
      }
    ]
  };

  const hooksObj = { ...hooksRead.data };
  const hookChanged = JSON.stringify(hooksObj[HOOK_NAME]) !== JSON.stringify(nextEntry);
  if (hookChanged || !hooksRead.exists) {
    hooksObj[HOOK_NAME] = nextEntry;
    writeFileAtomic(hooksJsonPath, JSON.stringify(hooksObj, null, 2) + '\n');
  }

  return {
    ok: true,
    changed: Boolean(scriptChanged || hookChanged || !hooksRead.exists),
    status: getPdfGuardStatus(options)
  };
}

function disablePdfGuard(options = {}) {
  const configDir = resolveGeminiConfigDir(options);
  const hooksDir = path.join(configDir, 'hooks');
  const hooksJsonPath = path.join(configDir, 'hooks.json');
  const deployedScriptPath = path.join(hooksDir, SCRIPT_FILENAME);

  const hooksRead = readHooksJsonSafe(hooksJsonPath, [configDir, hooksDir, deployedScriptPath]);
  if (!hooksRead.valid) {
    return { ok: false, error: hooksRead.error, status: getPdfGuardStatus(options) };
  }

  const removeCompletely = Boolean(options && options.remove === true);
  let changed = false;

  if (hooksRead.exists && Object.prototype.hasOwnProperty.call(hooksRead.data, HOOK_NAME)) {
    if (!isManagedPdfGuardHookEntry(hooksRead.data[HOOK_NAME]) && options.force !== true) {
      return {
        ok: false,
        error: `hooks.json 中 "${HOOK_NAME}" 非本插件托管，已拒绝修改或删除`,
        status: getPdfGuardStatus(options)
      };
    }
    const hooksObj = { ...hooksRead.data };
    if (removeCompletely) {
      delete hooksObj[HOOK_NAME];
      writeFileAtomic(hooksJsonPath, JSON.stringify(hooksObj, null, 2) + '\n');
      changed = true;
    } else if (hooksObj[HOOK_NAME] && typeof hooksObj[HOOK_NAME] === 'object' && !Array.isArray(hooksObj[HOOK_NAME])) {
      if (hooksObj[HOOK_NAME].enabled !== false) {
        hooksObj[HOOK_NAME] = { ...hooksObj[HOOK_NAME], enabled: false };
        writeFileAtomic(hooksJsonPath, JSON.stringify(hooksObj, null, 2) + '\n');
        changed = true;
      }
    }
  }

  if (removeCompletely && fs.existsSync(deployedScriptPath) && !isSymlinkPath(deployedScriptPath)) {
    const bundled = resolveBundledPdfGuardScript(options);
    if (isManagedPdfGuardScript(deployedScriptPath, bundled.sha256) || options.force === true) {
      try {
        if (fs.statSync(deployedScriptPath).isFile()) {
          fs.unlinkSync(deployedScriptPath);
          changed = true;
        }
      } catch {}
    }
  }

  return {
    ok: true,
    changed,
    removed: removeCompletely,
    status: getPdfGuardStatus(options)
  };
}

function formatPdfCheckReport(res) {
  if (!res || !res.ok) {
    return `❌ PDF 风险预检失败: ${res?.error || '未知错误'}`;
  }
  const badgeMap = {
    safe: '🟢 SAFE（安全）',
    warn: '🟡 WARN（预警）',
    high_risk: '🔴 HIGH_RISK（高风险）'
  };
  const lines = [
    `📄 PDF 风险预检报告: ${res.fileName}`,
    `   - 风险分级: ${badgeMap[res.riskLevel] || res.riskLevel}`,
    `   - 原始体积: ${formatSizeHuman(res.fileBytes)} (${res.fileBytes} bytes)`,
    `   - Base64 传输体积: ${formatSizeHuman(res.base64Bytes)} (${res.base64Bytes} bytes, 约 ${res.base64OverheadRatio}x)`,
    `   - 总页数: ${res.pageCount !== null && res.pageCount !== undefined ? `${res.pageCount} 页${res.pageCountExact ? '（精确）' : '（结构估算）'}` : '未知'}`,
    `   - 内容分类: ${res.contentTypeLabel || res.contentType} (探测引擎: ${res.probeBackend})`,
    `   - 估算 Token 区间: ${res.estimatedTokens?.low ?? '-'} ~ ${res.estimatedTokens?.high ?? '-'}`
  ];
  if (res.isSlicedCopy) {
    lines.push('   - 切片标记: ✅ 当前文件已为安全切片副本 (.agslice.pdf)');
  }
  if (Array.isArray(res.riskReasons) && res.riskReasons.length) {
    lines.push('   - 风险依据:');
    for (const r of res.riskReasons) lines.push(`     * ${r}`);
  }
  lines.push(`   - 阈值说明: ${res.thresholdDisclaimer}`);
  if (res.riskLevel !== 'safe' && !res.extract?.ok) {
    lines.push(`   - 建议切片命令: ${res.suggestedCommand}`);
  }
  if (res.extract) {
    if (res.extract.ok) {
      lines.push(`   - ✅ 无损切片完成 (引擎: ${res.extract.backend}, 原文件绝对未修改):`);
      lines.push(`     * 输出副本: ${res.extract.outputPath}`);
      lines.push(`     * 切片页数: ${res.extract.pageCount} 页 (${res.extract.pageSpec}) | 体积: ${formatSizeHuman(res.extract.fileBytes)} | Base64: ${formatSizeHuman(res.extract.base64Bytes)} | 分级: ${res.extract.riskLevel}`);
    } else if (res.extract.degraded) {
      lines.push(`   - ⚠️ 无损切片降级（只检不切，原文件未修改）: ${res.extract.message}`);
      if (res.extract.installHint) {
        lines.push(`     * 安装轻量依赖提示: ${res.extract.installHint}`);
      }
    }
  }
  return lines.join('\n');
}

function formatPdfGuardStatus(st) {
  const lines = [
    `🛡️ PDF 读取保护 Hook (${HOOK_NAME} / PreToolUse):`,
    `   - 状态: ${st.status} (${st.enabled ? '已开启' : '未开启'})`,
    `   - 配置文件: ${st.hooksJsonPath}`,
    `   - 匹配工具: ${st.matcher}`,
    `   - 保护脚本: ${st.scriptInstalled ? `已部署 (${st.deployedScriptPath})` : '未部署'}`,
    `   - Python 运行时: ${st.pythonReady ? `就绪 (${st.pythonVersion})` : '未就绪'}`,
    `   - 切片引擎依赖: ${st.pdfLibs?.length ? st.pdfLibs.join(', ') : '未安装（可用纯标准库检测，切片需 pip install pypdf 或 pymupdf）'}`,
    `   - 同级共存 Hook: ${st.otherHookNames?.length ? st.otherHookNames.join(', ') : '无'}`
  ];
  if (st.error) lines.push(`   - ⚠️ 异常: ${st.error}`);
  return lines.join('\n');
}

module.exports = {
  HOOK_NAME,
  SCRIPT_FILENAME,
  HOOK_MATCHER,
  SLICE_DIR_NAME,
  SLICE_SUFFIX,
  DEFAULT_THRESHOLDS,
  THRESHOLD_DISCLAIMER,
  CONTENT_TYPE_LABELS,
  base64EncodedSize,
  roundMb,
  formatSizeHuman,
  isSlicedPdfPath,
  getDefaultSliceDir,
  parsePageRange,
  resolveThresholds,
  evaluatePdfRisk,
  inspectPdfPureJs,
  checkPdf,
  resolveBundledPdfGuardScript,
  resolvePythonForPdfGuard,
  clearPythonProbeCache,
  resolveGeminiConfigDir,
  buildHookCommand,
  getPdfGuardStatus,
  enablePdfGuard,
  disablePdfGuard,
  formatPdfCheckReport,
  formatPdfGuardStatus
};
