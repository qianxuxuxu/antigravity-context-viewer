'use strict';

process.env.AG_METER_TEST_MODE = '1';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const pdfGuard = require('./meter-pdf-guard');
const cli = require('./cli');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function createTmpDir(prefix = 'ag-pdf-guard-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmDirSafe(dirPath) {
  try {
    fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  } catch {}
}

function escapePdfLiteral(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/**
 * 程序生成标准合规的合法小型测试 PDF（含有效 xref、trailer、字体、内容流与可选真实 Image XObject）。
 */
function buildValidTestPdf({ pages = [{ text: 'Hello Antigravity PDF Guard' }], paddingBytes = 0 } = {}) {
  const pageSpecs = Array.isArray(pages) && pages.length ? pages : [{ text: 'Page 1' }];
  const hasAnyText = pageSpecs.some(p => typeof p.text === 'string' && p.text.length > 0);
  const hasAnyImage = pageSpecs.some(p => Boolean(p.hasImage));

  // Object numbering:
  // 1 = Catalog
  // 2 = Pages
  // optional fontObjNum
  // optional imageObjNum
  // optional paddingObjNum
  // per page: contentObjNum, pageObjNum
  let nextId = 3;
  const fontObjId = hasAnyText ? nextId++ : null;
  const imageObjId = hasAnyImage ? nextId++ : null;
  const paddingObjId = paddingBytes > 0 ? nextId++ : null;

  const pageEntries = [];
  for (const spec of pageSpecs) {
    const contentId = nextId++;
    const pageId = nextId++;
    pageEntries.push({ spec, contentId, pageId });
  }

  const objects = new Map();
  objects.set(1, Buffer.from(`<< /Type /Catalog /Pages 2 0 R >>`, 'latin1'));
  const kidsRef = pageEntries.map(e => `${e.pageId} 0 R`).join(' ');
  objects.set(2, Buffer.from(`<< /Type /Pages /Kids [${kidsRef}] /Count ${pageEntries.length} >>`, 'latin1'));

  if (fontObjId) {
    objects.set(
      fontObjId,
      Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', 'latin1')
    );
  }

  if (imageObjId) {
    // 2x2 RGB raw image (12 bytes)
    const rgbPixels = Buffer.from([
      255, 0, 0, 0, 255, 0,
      0, 0, 255, 255, 255, 0
    ]);
    const header = Buffer.from(
      `<< /Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${rgbPixels.length} >>\nstream\n`,
      'latin1'
    );
    const footer = Buffer.from('\nendstream', 'latin1');
    objects.set(imageObjId, Buffer.concat([header, rgbPixels, footer]));
  }

  if (paddingObjId) {
    const padBuf = Buffer.alloc(paddingBytes, 0x41); // 'A'
    const header = Buffer.from(`<< /Length ${padBuf.length} >>\nstream\n`, 'latin1');
    const footer = Buffer.from('\nendstream', 'latin1');
    objects.set(paddingObjId, Buffer.concat([header, padBuf, footer]));
  }

  for (const { spec, contentId, pageId } of pageEntries) {
    const cmds = [];
    if (spec.text) {
      cmds.push(`BT /F1 12 Tf 72 720 Td (${escapePdfLiteral(spec.text)}) Tj ET`);
    }
    if (spec.hasImage) {
      cmds.push('q 120 0 0 120 72 520 cm /Im0 Do Q');
    }
    const streamBody = Buffer.from(cmds.join('\n') || ' ', 'latin1');
    objects.set(
      contentId,
      Buffer.concat([
        Buffer.from(`<< /Length ${streamBody.length} >>\nstream\n`, 'latin1'),
        streamBody,
        Buffer.from('\nendstream', 'latin1')
      ])
    );

    const resParts = [];
    if (spec.text && fontObjId) resParts.push(`/Font << /F1 ${fontObjId} 0 R >>`);
    if (spec.hasImage && imageObjId) resParts.push(`/XObject << /Im0 ${imageObjId} 0 R >>`);
    const resources = `<< ${resParts.join(' ')} >>`;
    objects.set(
      pageId,
      Buffer.from(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${resources} /Contents ${contentId} 0 R >>`,
        'latin1'
      )
    );
  }

  const chunks = [];
  let offset = 0;
  const push = (buf) => {
    chunks.push(buf);
    offset += buf.length;
  };

  push(Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1'));

  const offsets = new Array(nextId).fill(0);
  for (let id = 1; id < nextId; id++) {
    offsets[id] = offset;
    push(Buffer.from(`${id} 0 obj\n`, 'latin1'));
    push(objects.get(id));
    push(Buffer.from('\nendobj\n', 'latin1'));
  }

  const xrefOffset = offset;
  push(Buffer.from(`xref\n0 ${nextId}\n`, 'latin1'));
  push(Buffer.from('0000000000 65535 f \n', 'latin1'));
  for (let id = 1; id < nextId; id++) {
    push(Buffer.from(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`, 'latin1'));
  }
  push(
    Buffer.from(
      `trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
      'latin1'
    )
  );
  return Buffer.concat(chunks);
}

test('1. Python 辅助脚本头部规范、LF 换行与 py_compile 语法检查', (t) => {
  const scriptPath = path.join(__dirname, 'scripts', 'pdf_slice_guard.py');
  assert.equal(fs.existsSync(scriptPath), true, 'scripts/pdf_slice_guard.py 必须存在');
  const scriptText = fs.readFileSync(scriptPath, 'utf8');
  assert.equal(scriptText.includes('\r\n'), false, 'Python 脚本应保持纯 LF 换行');
  assert.equal(scriptText.endsWith('\n'), true);
  assert.ok(
    scriptText.startsWith('#!/usr/bin/env python3\n# SPDX-License-Identifier: MIT\n'),
    'Python 脚本必须以 #!/usr/bin/env python3 与 SPDX MIT 声明开头'
  );

  pdfGuard.clearPythonProbeCache();
  const py = pdfGuard.resolvePythonForPdfGuard();
  if (!py.ok) {
    t.skip('本机未安装 Python 3.9+，跳过 py_compile 语法检查');
    return;
  }
  execFileSync(py.executable, ['-m', 'py_compile', scriptPath], { stdio: 'pipe', windowsHide: true });
});

test('2. PDF 体积、Base64 传输体积、页数与文字型/扫描型/图文混排粗分类（三引擎一致校验）', () => {
  const tmpDir = createTmpDir();
  try {
    const textPdf = path.join(tmpDir, 'text_doc.pdf');
    const scannedPdf = path.join(tmpDir, 'scanned_doc.pdf');
    const mixedPdf = path.join(tmpDir, 'mixed_doc.pdf');

    fs.writeFileSync(
      textPdf,
      buildValidTestPdf({
        pages: [
          { text: 'Chapter 1 Introduction to Context Budget Management in Antigravity' },
          { text: 'Chapter 2 Token Counting and Base64 Transport Overhead Estimation' },
          { text: 'Chapter 3 Safe Page Slicing Without Mutating Original Files' },
          { text: 'Chapter 4 Verification and Testing Best Practices' }
        ]
      })
    );
    fs.writeFileSync(
      scannedPdf,
      buildValidTestPdf({
        pages: [
          { hasImage: true },
          { hasImage: true },
          { hasImage: true }
        ]
      })
    );
    fs.writeFileSync(
      mixedPdf,
      buildValidTestPdf({
        pages: [
          { text: 'Figure 1 Architecture Diagram with detailed explanatory text caption', hasImage: true },
          { text: 'Section 2 Experimental Results Table and detailed textual discussion', hasImage: false },
          { text: 'Figure 2 Benchmark Comparison Chart and concluding notes for review', hasImage: true }
        ]
      })
    );

    const cases = [
      { file: textPdf, expectedPages: 4, expectedType: 'text', expectedLabel: '文字型' },
      { file: scannedPdf, expectedPages: 3, expectedType: 'scanned', expectedLabel: '扫描型' },
      { file: mixedPdf, expectedPages: 3, expectedType: 'mixed', expectedLabel: '图文混排' }
    ];

    for (const c of cases) {
      const rawSize = fs.statSync(c.file).size;
      const expectedB64 = Math.ceil(rawSize / 3) * 4;

      // 1) 默认路径（Python pypdf/pymupdf 或 stdlib）
      const rFull = pdfGuard.checkPdf(c.file);
      assert.equal(rFull.ok, true);
      assert.equal(rFull.fileBytes, rawSize);
      assert.equal(rFull.base64Bytes, expectedB64);
      assert.equal(rFull.pageCount, c.expectedPages);
      assert.equal(rFull.contentType, c.expectedType, `默认探测应识别 ${path.basename(c.file)} 为 ${c.expectedType}`);
      assert.equal(rFull.contentTypeLabel, c.expectedLabel);
      assert.equal(rFull.riskLevel, 'safe');

      // 2) Python 纯标准库回退路径（--no-pdf-libs）
      const rStdlib = pdfGuard.checkPdf(c.file, { noPdfLibs: true });
      assert.equal(rStdlib.ok, true);
      assert.equal(rStdlib.fileBytes, rawSize);
      assert.equal(rStdlib.base64Bytes, expectedB64);
      assert.equal(rStdlib.pageCount, c.expectedPages);
      assert.equal(rStdlib.contentType, c.expectedType, `stdlib 探测应识别 ${path.basename(c.file)} 为 ${c.expectedType}`);

      // 3) 纯 JS 零依赖路径
      const rPureJs = pdfGuard.checkPdf(c.file, { pureJsOnly: true });
      assert.equal(rPureJs.ok, true);
      assert.equal(rPureJs.probeBackend, 'pure-js');
      assert.equal(rPureJs.fileBytes, rawSize);
      assert.equal(rPureJs.base64Bytes, expectedB64);
      assert.equal(rPureJs.pageCount, c.expectedPages);
      assert.equal(rPureJs.contentType, c.expectedType, `pure-js 探测应识别 ${path.basename(c.file)} 为 ${c.expectedType}`);
    }
  } finally {
    rmDirSafe(tmpDir);
  }
});

test('3. 风险分级（safe / warn / high_risk）、累积引用叠加与非硬编码启发式阈值声明', () => {
  const tmpDir = createTmpDir();
  try {
    // 35 页文字型 -> warn（超过 30 页预警线）
    const p35 = path.join(tmpDir, 'pages35.pdf');
    fs.writeFileSync(
      p35,
      buildValidTestPdf({
        pages: Array.from({ length: 35 }, (_, i) => ({ text: `Page ${i + 1} content line for test` }))
      })
    );
    const r35 = pdfGuard.checkPdf(p35);
    assert.equal(r35.ok, true);
    assert.equal(r35.pageCount, 35);
    assert.equal(r35.riskLevel, 'warn');
    assert.ok(r35.riskReasons.some(s => s.includes('35 页')));
    assert.match(r35.thresholdDisclaimer, /启发式.*非所有模型/);

    // 85 页文字型 -> high_risk（超过 80 页高风险线）
    const p85 = path.join(tmpDir, 'pages85.pdf');
    fs.writeFileSync(
      p85,
      buildValidTestPdf({
        pages: Array.from({ length: 85 }, (_, i) => ({ text: `Page ${i + 1} content` }))
      })
    );
    const r85 = pdfGuard.checkPdf(p85);
    assert.equal(r85.ok, true);
    assert.equal(r85.pageCount, 85);
    assert.equal(r85.riskLevel, 'high_risk');

    // 单文件 > 8 MB (9 MB) -> warn；> 16 MB (17 MB) -> high_risk
    const big9 = path.join(tmpDir, 'big_9mb.pdf');
    fs.writeFileSync(
      big9,
      buildValidTestPdf({ pages: [{ text: 'Large payload test 9MB' }], paddingBytes: 9 * 1024 * 1024 })
    );
    const rBig9 = pdfGuard.checkPdf(big9);
    assert.equal(rBig9.ok, true);
    assert.equal(rBig9.riskLevel, 'warn');
    assert.ok(rBig9.base64Bytes > 12 * 1024 * 1024);

    const big17 = path.join(tmpDir, 'big_17mb.pdf');
    fs.writeFileSync(
      big17,
      buildValidTestPdf({ pages: [{ text: 'Huge payload test 17MB' }], paddingBytes: 17 * 1024 * 1024 })
    );
    const rBig17 = pdfGuard.checkPdf(big17);
    assert.equal(rBig17.ok, true);
    assert.equal(rBig17.riskLevel, 'high_risk');

    // 扫描型 PDF 更低页数即触发预警与高风险
    const scanWarn = pdfGuard.evaluatePdfRisk({ fileBytes: 2 * 1024 * 1024, pageCount: 18, contentType: 'scanned' });
    assert.equal(scanWarn.riskLevel, 'warn');
    const scanHigh = pdfGuard.evaluatePdfRisk({ fileBytes: 2 * 1024 * 1024, pageCount: 28, contentType: 'scanned' });
    assert.equal(scanHigh.riskLevel, 'high_risk');

    // 累积引用过多叠加升级风险
    const accWarn = pdfGuard.evaluatePdfRisk({ fileBytes: 500 * 1024, pageCount: 5, contentType: 'text', accumulatedRefs: 3 });
    assert.equal(accWarn.riskLevel, 'warn');
    const accHigh = pdfGuard.evaluatePdfRisk({ fileBytes: 500 * 1024, pageCount: 5, contentType: 'text', accumulatedRefs: 5 });
    assert.equal(accHigh.riskLevel, 'high_risk');

    // 自定义阈值覆盖（验证阈值可配置而非硬编码官方上限）
    const customRisk = pdfGuard.evaluatePdfRisk({
      fileBytes: 50 * 1024,
      pageCount: 6,
      contentType: 'text',
      thresholds: { warnPages: 3, highRiskPages: 5 }
    });
    assert.equal(customRisk.riskLevel, 'high_risk');
    assert.equal(customRisk.thresholds.highRiskPages, 5);
  } finally {
    rmDirSafe(tmpDir);
  }
});

test('4. 页码范围解析（合法区间、去重排序、越界与非法语法拒绝）', () => {
  assert.deepEqual(pdfGuard.parsePageRange('1-5'), [1, 2, 3, 4, 5]);
  assert.deepEqual(pdfGuard.parsePageRange('1, 3, 5-7'), [1, 3, 5, 6, 7]);
  assert.deepEqual(pdfGuard.parsePageRange('4-6, 1-3, 2, 5', 10), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(pdfGuard.parsePageRange('3', 3), [3]);

  for (const bad of ['', '   ', '0', '-1', '1-0', '5-2', 'abc', '1-a', '1,,3', '1-2-3']) {
    assert.throws(() => pdfGuard.parsePageRange(bad, 10), /页码|区间|空/, `应拒绝非法页码格式: ${JSON.stringify(bad)}`);
  }
  assert.throws(() => pdfGuard.parsePageRange('1-6', 4), /超出 PDF 总页数 4/);
});

test('5. 无损按页切片（完整保留原页内容与图像、绝不修改原 PDF）与无依赖安全降级', (t) => {
  const tmpDir = createTmpDir();
  const sliceDir = path.join(tmpDir, 'slices');
  try {
    const srcPdf = path.join(tmpDir, 'source_6pages.pdf');
    fs.writeFileSync(
      srcPdf,
      buildValidTestPdf({
        pages: [
          { text: 'PAGE_MARKER_1 alpha' },
          { text: 'PAGE_MARKER_2 beta' },
          { text: 'PAGE_MARKER_3 gamma with figure', hasImage: true },
          { text: 'PAGE_MARKER_4 delta' },
          { text: 'PAGE_MARKER_5 epsilon' },
          { text: 'PAGE_MARKER_6 zeta' }
        ]
      })
    );

    const origShaBefore = sha256File(srcPdf);
    const origStatBefore = fs.statSync(srcPdf);

    // A. 无依赖降级验证（--no-pdf-libs 与 pureJsOnly）：只检不切，原文件零改动，给出清晰安装提示
    const degradedPy = pdfGuard.checkPdf(srcPdf, {
      pages: '2-4',
      extract: true,
      outDir: sliceDir,
      noPdfLibs: true
    });
    assert.equal(degradedPy.ok, true);
    assert.equal(degradedPy.pageCount, 6);
    assert.equal(degradedPy.extract.ok, false);
    assert.equal(degradedPy.extract.degraded, true);
    assert.equal(degradedPy.extract.originalUntouched, true);
    assert.match(degradedPy.extract.installHint, /pypdf|pymupdf/i);
    assert.equal(sha256File(srcPdf), origShaBefore, '降级路径不得修改原 PDF');

    const degradedJs = pdfGuard.checkPdf(srcPdf, {
      pages: '2-4',
      extract: true,
      outDir: sliceDir,
      pureJsOnly: true
    });
    assert.equal(degradedJs.ok, true);
    assert.equal(degradedJs.extract.ok, false);
    assert.equal(degradedJs.extract.degraded, true);
    assert.equal(degradedJs.extract.originalUntouched, true);
    assert.equal(sha256File(srcPdf), origShaBefore, '纯 JS 降级路径不得修改原 PDF');

    // B. 真实无损切片（当本机存在 Python + pypdf/pymupdf 时完整验证）
    const py = pdfGuard.resolvePythonForPdfGuard();
    if (!py.ok || !py.pdfLibs.length) {
      t.skip('本机未安装 pypdf/pymupdf，跳过真实切片输出验证（已验证降级行为）');
      return;
    }

    const sliced = pdfGuard.checkPdf(srcPdf, {
      pages: '2-4',
      extract: true,
      outDir: sliceDir
    });
    assert.equal(sliced.ok, true);
    assert.equal(sliced.extract.ok, true, `切片失败: ${JSON.stringify(sliced.extract)}`);
    assert.equal(sliced.extract.degraded, false);
    assert.equal(sliced.extract.originalUntouched, true);
    assert.equal(sliced.extract.pageCount, 3);
    assert.deepEqual(sliced.extract.pages, [2, 3, 4]);
    assert.notEqual(path.resolve(sliced.extract.outputPath), path.resolve(srcPdf));
    assert.ok(sliced.extract.outputPath.endsWith(pdfGuard.SLICE_SUFFIX));
    assert.equal(fs.existsSync(sliced.extract.outputPath), true);

    // 校验原 PDF 的 SHA-256、体积与修改时间 100% 未变更
    const origStatAfter = fs.statSync(srcPdf);
    assert.equal(sha256File(srcPdf), origShaBefore, '原 PDF 内容哈希绝对不能被修改');
    assert.equal(origStatAfter.size, origStatBefore.size, '原 PDF 体积绝对不能被修改');
    assert.equal(origStatAfter.mtimeMs, origStatBefore.mtimeMs, '原 PDF mtime 绝对不能被修改');

    // 校验切片副本保留了第 2-4 页文字与第 3 页图像，且不包含第 1、5、6 页
    const verifyPy = [
      'import sys',
      'from pypdf import PdfReader',
      'r = PdfReader(sys.argv[1])',
      'texts = [p.extract_text() or "" for p in r.pages]',
      'assert len(r.pages) == 3, f"expected 3 pages, got {len(r.pages)}"',
      'assert "PAGE_MARKER_2" in texts[0]',
      'assert "PAGE_MARKER_3" in texts[1]',
      'assert "PAGE_MARKER_4" in texts[2]',
      'joined = "\\n".join(texts)',
      'assert "PAGE_MARKER_1" not in joined and "PAGE_MARKER_5" not in joined and "PAGE_MARKER_6" not in joined',
      'res = r.pages[1].get("/Resources").get_object()',
      'xobj = res.get("/XObject").get_object()',
      'assert len(xobj) >= 1, "expected image XObject preserved on sliced page 3"'
    ].join('\n');
    if (py.pdfLibs.includes('pypdf')) {
      execFileSync(py.executable, ['-X', 'utf8', '-c', verifyPy, sliced.extract.outputPath], {
        stdio: 'pipe',
        windowsHide: true
      });
    } else {
      const sliceReinspect = pdfGuard.checkPdf(sliced.extract.outputPath);
      assert.equal(sliceReinspect.pageCount, 3);
      assert.equal(sliceReinspect.contentType, 'mixed');
    }
  } finally {
    rmDirSafe(tmpDir);
  }
});

test('6. PreToolUse Hook 运行契约：非 PDF 放行、安全 PDF 放行、超大 PDF 拦截/预警、已切片副本放行与累计引用检测', (t) => {
  const py = pdfGuard.resolvePythonForPdfGuard();
  if (!py.ok) {
    t.skip('本机未安装 Python 3.9+，跳过 PreToolUse Hook 运行契约测试');
    return;
  }

  const scriptPath = path.join(__dirname, 'scripts', 'pdf_slice_guard.py');
  const tmpDir = createTmpDir();
  const runHook = (payloadObj, extraEnv = {}) => {
    const input = typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj);
    const out = execFileSync(py.executable, ['-X', 'utf8', scriptPath], {
      input,
      encoding: 'utf8',
      windowsHide: true,
      env: { ...process.env, ...extraEnv }
    });
    return JSON.parse(out.trim());
  };

  try {
    // 空负载 / BOM 负载 / 非 PDF 读取快速放行
    assert.deepEqual(runHook('{}'), {});
    assert.deepEqual(runHook('\ufeff{}'), {});
    assert.deepEqual(
      runHook({ toolCall: { name: 'read_file', args: { Path: path.join(tmpDir, 'notes.md') } } }),
      {}
    );

    const safePdf = path.join(tmpDir, 'safe.pdf');
    const warnPdf = path.join(tmpDir, 'warn_35p.pdf');
    const highPdf = path.join(tmpDir, 'high_85p.pdf');
    const slicedCopy = path.join(tmpDir, 'high_85p.pages_1-5.deadbeef.agslice.pdf');

    fs.writeFileSync(safePdf, buildValidTestPdf({ pages: [{ text: 'Small safe document' }] }));
    fs.writeFileSync(
      warnPdf,
      buildValidTestPdf({ pages: Array.from({ length: 35 }, (_, i) => ({ text: `Warn page ${i + 1}` })) })
    );
    fs.writeFileSync(
      highPdf,
      buildValidTestPdf({ pages: Array.from({ length: 85 }, (_, i) => ({ text: `High risk page ${i + 1}` })) })
    );
    // 模拟已切片副本
    fs.writeFileSync(
      slicedCopy,
      buildValidTestPdf({ pages: Array.from({ length: 5 }, (_, i) => ({ text: `Sliced page ${i + 1}` })) })
    );

    // 1) 小 PDF 放行
    const outSafe = runHook({ toolCall: { name: 'read_file', args: { Path: safePdf } } });
    assert.equal(outSafe.decision, 'allow');

    // 2) 预警 PDF -> ask + 严格 protojson 键校验（仅允许 decision / reason）
    const outWarn = runHook({ toolCall: { name: 'read_file', args: { Path: warnPdf } } });
    assert.equal(outWarn.decision, 'ask');
    assert.deepEqual(Object.keys(outWarn).sort(), ['decision', 'reason']);
    assert.match(outWarn.reason, /WARN/);
    assert.match(outWarn.reason, /pdf-check/);
    assert.match(outWarn.reason, /\.agslice\.pdf/);

    // 3) 高风险 PDF -> deny 防止打成永久 HTTP 400 + 给出建议切片命令与副本路径
    const outHigh = runHook({ toolCall: { name: 'read_file', args: { Path: highPdf } } });
    assert.equal(outHigh.decision, 'deny');
    assert.deepEqual(Object.keys(outHigh).sort(), ['decision', 'reason']);
    assert.match(outHigh.reason, /HIGH_RISK/);
    assert.match(outHigh.reason, /--extract/);
    assert.match(outHigh.reason, /\.agslice\.pdf/);

    // 3b) 带 DocumentOptions 请求第 11-15 页时，建议切片区间精确锚定 11-15
    const outDocOpts = runHook({
      toolCall: {
        name: 'read_file',
        args: { Path: highPdf, DocumentOptions: { StartPage: 11, EndPage: 15 } }
      }
    });
    assert.equal(outDocOpts.decision, 'deny');
    assert.match(outDocOpts.reason, /--pages 11-15 --extract/);

    // 4) 已指向 .agslice.pdf 切片副本 -> 直接放行
    const outSlice = runHook({ toolCall: { name: 'read_file', args: { Path: slicedCopy } } });
    assert.equal(outSlice.decision, 'allow');

    // 5) 会话 transcript.jsonl 累计已读取 4 份不同 PDF + 当前第 5 份 -> 触发累积引用高风险保护
    const priorPdfs = [1, 2, 3, 4].map(n => {
      const p = path.join(tmpDir, `prior_${n}.pdf`);
      fs.writeFileSync(p, buildValidTestPdf({ pages: [{ text: `Prior doc ${n}` }] }));
      return p;
    });
    const transcriptPath = path.join(tmpDir, 'transcript.jsonl');
    const records = priorPdfs.map((p, idx) => ({
      step_index: idx + 1,
      type: 'PLANNER_RESPONSE',
      tool_calls: [{ name: 'read_file', args: { Path: p } }]
    }));
    fs.writeFileSync(transcriptPath, records.map(r => JSON.stringify(r)).join('\n') + '\n', 'utf8');

    const outAcc = runHook({
      transcriptPath,
      toolCall: { name: 'read_file', args: { Path: safePdf } }
    });
    assert.equal(outAcc.decision, 'deny');
    assert.match(outAcc.reason, /累计引用 PDF 已达 5 份/);
  } finally {
    rmDirSafe(tmpDir);
  }
});

test('7. Hook 生命周期启停、同级 Hook 零污染、损坏 hooks.json 防护、跨平台命令与测试路径隔离', () => {
  // 测试模式路径隔离守卫：默认绝不指向真实 ~/.gemini/config
  const realConfigDir = path.join(os.homedir(), '.gemini', 'config');
  const prevEnv1 = process.env.AG_PDF_GUARD_CONFIG_DIR;
  const prevEnv2 = process.env.AG_METER_GEMINI_CONFIG_DIR;
  delete process.env.AG_PDF_GUARD_CONFIG_DIR;
  delete process.env.AG_METER_GEMINI_CONFIG_DIR;
  try {
    assert.notEqual(path.resolve(pdfGuard.resolveGeminiConfigDir()), path.resolve(realConfigDir));
  } finally {
    if (prevEnv1 !== undefined) process.env.AG_PDF_GUARD_CONFIG_DIR = prevEnv1;
    if (prevEnv2 !== undefined) process.env.AG_METER_GEMINI_CONFIG_DIR = prevEnv2;
  }

  const tmpRoot = createTmpDir('ag-pdf-hooks-iso-');
  try {
    const configDir = path.join(tmpRoot, 'gemini-config');
    const hooksDir = path.join(configDir, 'hooks');
    const hooksJsonPath = path.join(configDir, 'hooks.json');
    const siblingScript = path.join(hooksDir, 'herdr-agent-state.ps1');
    fs.mkdirSync(hooksDir, { recursive: true });
    fs.writeFileSync(siblingScript, '# keep untouched\n', 'utf8');

    const initialHooks = {
      herdr: {
        PreInvocation: [{ type: 'command', command: 'powershell -File herdr-agent-state.ps1', timeout: 10 }]
      },
      'post-compact-rehydrate': {
        enabled: true,
        PreInvocation: [{ type: 'command', command: 'python -X utf8 rehydrate_after_compact.py', timeout: 10 }]
      }
    };
    fs.writeFileSync(hooksJsonPath, JSON.stringify(initialHooks, null, 2) + '\n', 'utf8');

    const mockPy = () => ({ ok: true, command: 'python', executable: 'python', version: '3.12', pdfLibs: ['pypdf'] });
    const opts = { configDir, _pythonProbe: mockPy };

    // 1) 默认关闭
    const st0 = pdfGuard.getPdfGuardStatus(opts);
    assert.equal(st0.status, 'not_installed');
    assert.equal(st0.enabled, false);
    assert.deepEqual(st0.otherHookNames.sort(), ['herdr', 'post-compact-rehydrate']);

    // 2) 开启（仅写入独立键 pdf-read-guard，同级 Hook 零污染）
    const en1 = pdfGuard.enablePdfGuard(opts);
    assert.equal(en1.ok, true);
    assert.equal(en1.changed, true);
    assert.equal(en1.status.status, 'enabled');
    assert.equal(en1.status.enabled, true);
    assert.equal(en1.status.scriptInstalled, true);
    assert.equal(en1.status.scriptMatchesBundled, true);

    const hooksAfterEn = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
    assert.deepEqual(hooksAfterEn.herdr, initialHooks.herdr, '不得修改同级 herdr Hook');
    assert.deepEqual(hooksAfterEn['post-compact-rehydrate'], initialHooks['post-compact-rehydrate'], '不得修改同级 rehydrate Hook');
    assert.equal(hooksAfterEn['pdf-read-guard'].enabled, true);
    assert.equal(hooksAfterEn['pdf-read-guard'].PreToolUse[0].matcher, 'read_file|view_file');
    assert.equal(hooksAfterEn['pdf-read-guard'].PreToolUse[0].hooks[0].type, 'command');

    // 3) 幂等重开启
    const en2 = pdfGuard.enablePdfGuard(opts);
    assert.equal(en2.ok, true);
    assert.equal(en2.changed, false);

    // 4) 停用（enabled: false，同级 Hook 零污染）
    const dis1 = pdfGuard.disablePdfGuard(opts);
    assert.equal(dis1.ok, true);
    assert.equal(dis1.changed, true);
    assert.equal(dis1.status.status, 'disabled');
    assert.equal(dis1.status.enabled, false);
    const hooksAfterDis = JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8'));
    assert.equal(hooksAfterDis['pdf-read-guard'].enabled, false);
    assert.deepEqual(hooksAfterDis.herdr, initialHooks.herdr);
    assert.deepEqual(hooksAfterDis['post-compact-rehydrate'], initialHooks['post-compact-rehydrate']);

    // 5) 彻底移除（--remove），精准恢复为原始同级 Hook 且不碰同级脚本
    const rem = pdfGuard.disablePdfGuard({ ...opts, remove: true });
    assert.equal(rem.ok, true);
    assert.equal(rem.changed, true);
    assert.equal(rem.status.status, 'not_installed');
    assert.equal(fs.existsSync(rem.status.deployedScriptPath), false);
    assert.equal(fs.existsSync(siblingScript), true, '同级脚本必须完好保留');
    assert.deepEqual(JSON.parse(fs.readFileSync(hooksJsonPath, 'utf8')), initialHooks);

    // 6) 损坏 hooks.json fail-closed 防护
    const corruptRaw = '{ "herdr": broken json ';
    fs.writeFileSync(hooksJsonPath, corruptRaw, 'utf8');
    const stCorrupt = pdfGuard.getPdfGuardStatus(opts);
    assert.equal(stCorrupt.status, 'corrupt_hooks_json');
    const failEn = pdfGuard.enablePdfGuard(opts);
    assert.equal(failEn.ok, false);
    assert.equal(fs.readFileSync(hooksJsonPath, 'utf8'), corruptRaw, '损坏时绝不能覆写 hooks.json');

    // 7) 跨平台含空格/特殊字符 Hook 命令构造校验
    const winSpaced = pdfGuard.buildHookCommand(
      'C:\\Program Files (x86)\\Bob & Co\\Python312\\python.exe',
      'C:\\Users\\Alice Smith\\.gemini\\config\\hooks\\pdf_slice_guard.py',
      'win32'
    );
    assert.equal(winSpaced.includes('"'), false, 'Windows 含空格路径命令不得含双引号');
    assert.match(winSpaced, /#pdf_slice_guard\.py$/);

    const posixSpaced = pdfGuard.buildHookCommand(
      '/opt/my py/python3',
      '/Users/alice smith/.gemini/config/hooks/pdf_slice_guard.py',
      'darwin'
    );
    assert.equal(
      posixSpaced,
      "'/opt/my py/python3' -X utf8 '/Users/alice smith/.gemini/config/hooks/pdf_slice_guard.py'"
    );

    if (process.platform === 'win32') {
      const realPy = pdfGuard.resolvePythonForPdfGuard();
      if (realPy.ok) {
        const spacedDir = path.join(tmpRoot, 'Alice & Smith (x86)', 'hooks');
        fs.mkdirSync(spacedDir, { recursive: true });
        const spacedScript = path.join(spacedDir, 'pdf_slice_guard.py');
        fs.copyFileSync(path.join(__dirname, 'scripts', 'pdf_slice_guard.py'), spacedScript);
        const cmdStr = pdfGuard.buildHookCommand(realPy.executable, spacedScript, 'win32');
        const runRes = spawnSync('cmd.exe', ['/c', cmdStr], {
          cwd: os.tmpdir(),
          input: '{}',
          encoding: 'utf8',
          windowsHide: true
        });
        assert.equal(runRes.status, 0, `Windows cmd /c 含空格路径 Hook 执行失败: ${runRes.stderr}`);
        assert.equal(String(runRes.stdout || '').trim(), '{}');
      }
    }
  } finally {
    rmDirSafe(tmpRoot);
  }
});

test('8. CLI 端到端集成（pdf-check / pdf-guard:status|enable|disable 与 parseCliArgs）', () => {
  // parseCliArgs 验证
  assert.equal(cli.parseCliArgs(['pdf-check', 'sample.pdf', '--pages', '1-5', '--extract', '--json']).cmd, 'pdf-check');
  assert.equal(cli.parseCliArgs(['pdf-guard:status', '--json']).cmd, 'pdf-guard:status');
  assert.equal(cli.parseCliArgs(['pdf-guard:enable', '--config-dir', '/tmp/x']).cmd, 'pdf-guard:enable');
  assert.equal(cli.parseCliArgs(['pdf-guard:disable', '--remove']).cmd, 'pdf-guard:disable');
  assert.equal(cli.parseCliArgs(['pdf-check', 'a.pdf', 'extra.pdf']).showHelp, true);

  const tmpRoot = createTmpDir('ag-pdf-cli-e2e-');
  const cliJs = path.join(__dirname, 'cli.js');
  try {
    const samplePdf = path.join(tmpRoot, 'cli_sample.pdf');
    const outDir = path.join(tmpRoot, 'cli-slices');
    const cfgDir = path.join(tmpRoot, 'cli-hooks-cfg');
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(
      path.join(cfgDir, 'hooks.json'),
      JSON.stringify({ keepMe: { PreInvocation: [{ type: 'command', command: 'echo ok' }] } }, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(
      samplePdf,
      buildValidTestPdf({
        pages: [
          { text: 'CLI Page One' },
          { text: 'CLI Page Two' },
          { text: 'CLI Page Three' }
        ]
      })
    );

    const runCli = (args) =>
      spawnSync(process.execPath, [cliJs, ...args], {
        encoding: 'utf8',
        windowsHide: true,
        env: { ...process.env, AG_METER_TEST_MODE: '1' }
      });

    // pdf-check --pages 1-2 --extract --json
    const chk = runCli(['pdf-check', samplePdf, '--pages', '1-2', '--extract', '--out-dir', outDir, '--json']);
    assert.equal(chk.status, 0, `CLI pdf-check 失败: stderr=${chk.stderr}\nstdout=${chk.stdout}`);
    const chkData = JSON.parse(chk.stdout);
    assert.equal(chkData.ok, true);
    assert.equal(chkData.pageCount, 3);
    assert.deepEqual(chkData.requestedPages, [1, 2]);
    assert.equal(chkData.extract.originalUntouched, true);

    // pdf-check 非 JSON 人类可读输出
    const chkText = runCli(['pdf-check', samplePdf]);
    assert.equal(chkText.status, 0);
    assert.match(chkText.stdout, /PDF 风险预检报告/);
    assert.match(chkText.stdout, /Base64 传输体积/);

    // pdf-guard:status -> enable -> disable --remove
    const st0 = runCli(['pdf-guard:status', '--config-dir', cfgDir, '--json']);
    assert.equal(st0.status, 0);
    assert.equal(JSON.parse(st0.stdout).status, 'not_installed');

    const py = pdfGuard.resolvePythonForPdfGuard();
    if (py.ok) {
      const en = runCli(['pdf-guard:enable', '--config-dir', cfgDir, '--json']);
      assert.equal(en.status, 0, `CLI enable 失败: ${en.stderr}\n${en.stdout}`);
      assert.equal(JSON.parse(en.stdout).status.status, 'enabled');

      const hooksNow = JSON.parse(fs.readFileSync(path.join(cfgDir, 'hooks.json'), 'utf8'));
      assert.ok(hooksNow.keepMe, 'CLI enable 不得破坏同级 Hook');
      assert.ok(hooksNow['pdf-read-guard']);

      const dis = runCli(['pdf-guard:disable', '--config-dir', cfgDir, '--remove', '--json']);
      assert.equal(dis.status, 0);
      assert.equal(JSON.parse(dis.stdout).status.status, 'not_installed');

      const hooksAfter = JSON.parse(fs.readFileSync(path.join(cfgDir, 'hooks.json'), 'utf8'));
      assert.deepEqual(Object.keys(hooksAfter), ['keepMe']);
    }
  } finally {
    rmDirSafe(tmpRoot);
  }
});
