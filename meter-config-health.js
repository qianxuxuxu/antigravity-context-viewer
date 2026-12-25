'use strict';

/**
 * Antigravity 规则、Skills、MCP、Workflows 与子代理配置健康检查模块 (meter-config-health.js)
 *
 * 设计铁律：
 * 1. 100% 纯只读诊断：绝不写入、创建、修改或删除用户任何规则、Skill、MCP、hooks 或宿主文件；
 * 2. 四态诚实分级：ok / warning / risk_evicted / unverified，绝不将无法确认的宿主内部状态假装成已确认；
 * 3. 对照 AGY 官方限制：
 *    - 单规则文件 UTF-8 字节红线：24,000 B（含 @[label](path) 展开估算），80% (19,200 B) 预警；
 *    - always_on 常驻规则汇总预算红线：20,000 Token（超出将降级为文件路径指针），80% (16,000 Token) 预警；
 *    - 自定义配置共享预算红线（Skills + MCP + Workflows + Subagents）：20,000 Token，80% (16,000 Token) 预警；
 *    - G08 子代理工具名校验：检测自定义子代理 YAML tools 中的拼写错误、外部 Agent 工具名及未知工具名，提前预警运行时挂起风险；
 * 4. 秘密信息隔离：读取 config.json / mcp_config.json 时绝不回传 env、headers、token 或凭据值。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const SCHEMA_VERSION = 1;

const STATUS = Object.freeze({
  OK: 'ok',
  WARNING: 'warning',
  RISK_EVICTED: 'risk_evicted',
  UNVERIFIED: 'unverified'
});

const STATUS_LABELS_ZH = Object.freeze({
  ok: '正常',
  warning: '预警',
  risk_evicted: '淘汰/截断风险',
  unverified: '无法确认'
});

const THRESHOLDS = Object.freeze({
  ruleFileWarnBytes: 19200,
  ruleFileMaxBytes: 24000,
  rulesBudgetWarnTokens: 16000,
  rulesBudgetMaxTokens: 20000,
  customizationBudgetWarnTokens: 16000,
  customizationBudgetMaxTokens: 20000
});

const AGENT_ROOT_DIR_NAMES = Object.freeze(['.agents', '.agent', '_agents', '_agent']);
const STANDALONE_RULE_FILES = Object.freeze(['AGENTS.md', 'GEMINI.md']);
const BUILTIN_SUBAGENT_NAMES = new Set(['self', 'research', 'browser', 'image-generator']);

const NESTED_SCAN_IGNORED_DIRS = new Set([
  '.git',
  '.hg',
  '.svn',
  'node_modules',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.venv',
  'venv',
  '__pycache__',
  'target',
  'vendor',
  '.cache',
  '.idea',
  '.vscode',
  'coverage',
  '.turbo',
  '.parcel-cache',
  'tmp',
  'temp'
]);

const NESTED_SCAN_MAX_DEPTH = 6;
const NESTED_SCAN_MAX_DIRS = 2000;

/**
 * Antigravity 2.0 原生内置工具名白名单（用于 G08 子代理工具名校验）
 */
const KNOWN_NATIVE_TOOLS = new Set([
  'read_file',
  'write_file',
  'edit_file',
  'run_command',
  'manage_task',
  'schedule',
  'search_web',
  'invoke_subagent',
  'define_subagent',
  'manage_subagents',
  'send_message',
  'run_workflow',
  'swarm',
  'ask_question',
  'update_focus',
  'update_steps',
  'call_mcp_tool',
  'list_resources',
  'read_resource',
  'list_plugin_accounts',
  'search_marketplace',
  'generate_image'
]);

/**
 * 旧版 Antigravity IDE / Windsurf 谱系工具名（无法静态确认当前 AGY 运行时是否兼容 -> unverified）
 */
const LEGACY_IDE_TOOL_ALIASES = Object.freeze({
  view_file: 'read_file',
  write_to_file: 'write_file',
  replace_file_content: 'edit_file',
  multi_replace_file_content: 'edit_file',
  view_file_outline: 'read_file',
  view_code_item: 'read_file',
  list_dir: 'run_command',
  find_by_name: 'run_command',
  grep_search: 'run_command',
  command_status: 'manage_task',
  send_command_input: 'manage_task',
  read_terminal: 'manage_task',
  read_url_content: 'search_web',
  view_content_chunk: 'read_file',
  notify_user: 'ask_question',
  task_boundary: 'update_steps',
  browser_subagent: 'invoke_subagent'
});

/**
 * 外部 Agent（Claude Code / Cursor / Codex 等）常见工具名 -> Antigravity 原生映射建议
 */
const FOREIGN_TOOL_ALIASES = Object.freeze({
  read: 'read_file',
  write: 'write_file',
  edit: 'edit_file',
  multiedit: 'edit_file',
  multi_edit: 'edit_file',
  bash: 'run_command',
  shell: 'run_command',
  terminal: 'run_command',
  glob: 'read_file',
  grep: 'read_file',
  ls: 'run_command',
  websearch: 'search_web',
  web_search: 'search_web',
  webfetch: 'search_web',
  web_fetch: 'search_web',
  task: 'invoke_subagent',
  agent: 'invoke_subagent',
  askuserquestion: 'ask_question',
  todowrite: 'update_steps',
  notebookedit: 'edit_file'
});

function isTestModeActive() {
  return (
    process.env.AG_METER_TEST_MODE === '1' ||
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT)
  );
}

/**
 * 与 meter-core.js 对齐的 UTF-8 字节与 CJK 感知 Token 估算器
 * middle = (chars - cjk) / 4 + cjk * 1.2
 */
function measureTextStats(rawText) {
  const text = String(rawText || '');
  const utf8Bytes = Buffer.byteLength(text, 'utf8');
  let chars = 0;
  let cjk = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
      const c2 = text.charCodeAt(i + 1);
      if (c2 >= 0xdc00 && c2 <= 0xdfff) {
        i++;
        chars++;
        continue;
      }
    }
    chars++;
    if (
      (c >= 0x2e80 && c <= 0x9fff) ||
      (c >= 0xf900 && c <= 0xfaff) ||
      (c >= 0x3000 && c <= 0x303f) ||
      (c >= 0xff00 && c <= 0xffef)
    ) {
      cjk++;
    }
  }
  if (chars === 0) {
    return { chars: 0, cjkChars: 0, utf8Bytes: 0, estimatedTokens: 0, lowTokens: 0, highTokens: 0 };
  }
  const middle = (chars - cjk) / 4 + cjk * 1.2;
  return {
    chars,
    cjkChars: cjk,
    utf8Bytes,
    estimatedTokens: Math.ceil(middle),
    lowTokens: Math.ceil(middle * 0.7),
    highTokens: Math.ceil(Math.max(middle * 1.6, utf8Bytes / 2))
  };
}

function safeRealpath(targetPath) {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

function normalizePathKey(targetPath) {
  const rp = safeRealpath(targetPath);
  return process.platform === 'win32' ? rp.toLowerCase() : rp;
}

function safeStat(targetPath) {
  try {
    return fs.statSync(targetPath);
  } catch {
    return null;
  }
}

function safeReadDirEntries(dirPath) {
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

function safeReadFileBuffer(filePath) {
  try {
    return { ok: true, buffer: fs.readFileSync(filePath), error: null, code: null };
  } catch (err) {
    return { ok: false, buffer: null, error: err?.message || String(err), code: err?.code || null };
  }
}

function formatDisplayPath(targetPath, context = {}) {
  if (!targetPath) return '';
  const abs = path.resolve(targetPath);
  if (context.workspaceDir) {
    const ws = path.resolve(context.workspaceDir);
    const rel = path.relative(ws, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return '<workspace>/' + rel.replace(/\\/g, '/');
    }
  }
  if (context.repoRoot) {
    const rr = path.resolve(context.repoRoot);
    const rel = path.relative(rr, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return '<repo>/' + rel.replace(/\\/g, '/');
    }
  }
  if (context.globalConfigDir) {
    const gc = path.resolve(context.globalConfigDir);
    const rel = path.relative(gc, abs);
    if (rel === '') return '~/.gemini/config';
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return '~/.gemini/config/' + rel.replace(/\\/g, '/');
    }
  }
  if (context.appDataDir) {
    const ad = path.resolve(context.appDataDir);
    const rel = path.relative(ad, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return '~/.gemini/antigravity/' + rel.replace(/\\/g, '/');
    }
  }
  if (context.homeDir) {
    const hd = path.resolve(context.homeDir);
    const rel = path.relative(hd, abs);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
      return '~/' + rel.replace(/\\/g, '/');
    }
  }
  return abs.replace(/\\/g, '/');
}

/**
 * 剥离 JSONC 注释与尾逗号后安全解析 JSON
 */
function parseJsonc(rawText) {
  let text = String(rawText || '');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  let out = '';
  let inStr = false;
  let escaped = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const next = i + 1 < text.length ? text[i + 1] : '';
    if (inStr) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inStr = false;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < text.length && text[i] !== '\n' && text[i] !== '\r') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i + 1 < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    out += ch;
    i++;
  }
  // 清理尾逗号（仅清理字符串外的 , 紧跟 } 或 ]）
  let cleaned = '';
  inStr = false;
  escaped = false;
  for (let j = 0; j < out.length; j++) {
    const ch = out[j];
    if (inStr) {
      cleaned += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      cleaned += ch;
      continue;
    }
    if (ch === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k++;
      if (out[k] === '}' || out[k] === ']') {
        continue;
      }
    }
    cleaned += ch;
  }
  try {
    return { ok: true, data: JSON.parse(cleaned), error: null };
  } catch (err) {
    // 绝不回显原始 JSON 报错片段（Node 报错可能附带配置文件中的令牌或密钥内容）
    const msg = String(err?.message || '');
    const lineColMatch = msg.match(/\bline\s+(\d+)\s+column\s+(\d+)\b/i);
    const posMatch = msg.match(/\bposition\s+(\d+)\b/i);
    const loc = lineColMatch
      ? `line ${lineColMatch[1]} col ${lineColMatch[2]}`
      : (posMatch ? `position ${posMatch[1]}` : 'syntax_error');
    return { ok: false, data: null, error: `JSON_PARSE_ERROR (${loc})` };
  }
}

function unquoteYamlScalar(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
    }
  }
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  return s;
}

function stripInlineYamlComment(val) {
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < val.length; i++) {
    const ch = val[i];
    if (inDouble) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
    } else if (ch === "'") {
      inSingle = true;
    } else if (ch === '#' && (i === 0 || /\s/.test(val[i - 1]))) {
      return val.slice(0, i).trim();
    }
  }
  return val.trim();
}

function parseInlineYamlArray(raw) {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inDouble) {
      cur += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inSingle) {
      cur += ch;
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      cur += ch;
    } else if (ch === "'") {
      inSingle = true;
      cur += ch;
    } else if (ch === ',') {
      const token = unquoteYamlScalar(cur);
      if (token !== '') items.push(token);
      cur = '';
    } else {
      cur += ch;
    }
  }
  const last = unquoteYamlScalar(cur);
  if (last !== '') items.push(last);
  return items;
}

function coerceYamlScalar(raw) {
  const cleaned = stripInlineYamlComment(raw);
  if (cleaned === '') return '';
  if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
    return parseInlineYamlArray(cleaned);
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    return unquoteYamlScalar(cleaned);
  }
  const lower = cleaned.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  if (lower === 'null' || lower === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) return Number(cleaned);
  return cleaned;
}

/**
 * 零依赖 YAML Frontmatter 解析器（支持单行/引号/折行块 > >- | |-/多行续行/内联与多行列表/BOM/CRLF）
 */
function parseYamlFrontmatter(rawText) {
  let text = String(rawText || '');
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const lines = text.split(/\r?\n/);
  if (lines.length === 0 || !/^---\s*$/.test(lines[0])) {
    return {
      hasFrontmatter: false,
      valid: true,
      error: null,
      fields: {},
      body: text,
      rawFrontmatter: ''
    };
  }
  let endIdx = -1;
  for (let i = 1; i < lines.length; i++) {
    if (/^(?:---|\.\.\.)\s*$/.test(lines[i])) {
      endIdx = i;
      break;
    }
  }
  if (endIdx < 0) {
    return {
      hasFrontmatter: true,
      valid: false,
      error: 'unclosed_frontmatter',
      fields: {},
      body: text,
      rawFrontmatter: ''
    };
  }

  const fmLines = lines.slice(1, endIdx);
  const body = lines.slice(endIdx + 1).join('\n');
  const fields = {};

  let i = 0;
  while (i < fmLines.length) {
    const line = fmLines[i];
    if (!line.trim() || /^\s*#/.test(line)) {
      i++;
      continue;
    }
    const match = line.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
    if (!match) {
      i++;
      continue;
    }
    const key = match[1];
    const restRaw = match[2] || '';
    const rest = stripInlineYamlComment(restRaw);

    // 块级标量 (> / >- / >+ / | / |- / |+)
    if (/^[>|][+-]?\d*$/.test(rest)) {
      const folded = rest.startsWith('>');
      const blockLines = [];
      let blockIndent = null;
      i++;
      while (i < fmLines.length) {
        const nextLine = fmLines[i];
        if (!nextLine.trim()) {
          blockLines.push('');
          i++;
          continue;
        }
        const indentMatch = nextLine.match(/^(\s+)/);
        if (!indentMatch) break;
        const indentLen = indentMatch[1].length;
        if (blockIndent === null) blockIndent = indentLen;
        if (indentLen < blockIndent) break;
        blockLines.push(nextLine.slice(blockIndent));
        i++;
      }
      while (blockLines.length > 0 && blockLines[blockLines.length - 1] === '') {
        blockLines.pop();
      }
      if (folded) {
        let joined = '';
        for (let b = 0; b < blockLines.length; b++) {
          const cur = blockLines[b];
          if (cur === '') {
            joined += '\n';
          } else {
            if (joined && !joined.endsWith('\n')) joined += ' ';
            joined += cur;
          }
        }
        fields[key] = joined.trim();
      } else {
        fields[key] = blockLines.join('\n').trim();
      }
      continue;
    }

    // 空值后面紧跟多行列表或缩进内容
    if (rest === '') {
      const listItems = [];
      const subLines = [];
      i++;
      while (i < fmLines.length) {
        const nextLine = fmLines[i];
        if (!nextLine.trim() || /^\s*#/.test(nextLine)) {
          i++;
          continue;
        }
        const listMatch = nextLine.match(/^\s*-\s+(.*)$/);
        if (listMatch) {
          const val = coerceYamlScalar(listMatch[1]);
          if (val !== '') listItems.push(val);
          i++;
          continue;
        }
        if (/^\s+/.test(nextLine)) {
          subLines.push(nextLine.trim());
          i++;
          continue;
        }
        break;
      }
      if (listItems.length > 0) {
        fields[key] = listItems;
      } else if (subLines.length > 0) {
        fields[key] = subLines.join(' ');
      } else {
        fields[key] = '';
      }
      continue;
    }

    // 普通单行标量（支持后续缩进续行，如未加 > 的折行描述）
    const scalarVal = coerceYamlScalar(restRaw);
    i++;
    if (typeof scalarVal === 'string') {
      const continuations = [];
      while (i < fmLines.length) {
        const nextLine = fmLines[i];
        if (/^\s+\S/.test(nextLine) && !/^\s*-\s+/.test(nextLine)) {
          continuations.push(nextLine.trim());
          i++;
        } else {
          break;
        }
      }
      fields[key] =
        continuations.length > 0 ? [scalarVal, ...continuations].join(' ').trim() : scalarVal;
    } else {
      fields[key] = scalarVal;
    }
  }

  return {
    hasFrontmatter: true,
    valid: true,
    error: null,
    fields,
    body,
    rawFrontmatter: fmLines.join('\n')
  };
}

/**
 * 剥离 Markdown 代码块与行内代码后再匹配 @[label](path) 引用，避免把文档示例误判为缺失引用
 */
function stripMarkdownCodeForIncludeScan(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const kept = [];
  let inFence = false;
  let fenceMarker = '';
  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceMarker = marker;
      } else if (marker === fenceMarker) {
        inFence = false;
        fenceMarker = '';
      }
      continue;
    }
    if (!inFence) {
      kept.push(line.replace(/`[^`]*`/g, ''));
    }
  }
  return kept.join('\n');
}

function buildAllowedIncludeRoots(context) {
  if (!context || typeof context !== 'object') return [];
  const rawList = [
    context.workspaceDir,
    context.repoRoot,
    context.globalConfigDir,
    context.appDataDir,
    context.homeDir ? path.join(context.homeDir, '.gemini') : null,
    context.homeDir ? path.join(context.homeDir, '.agents') : null
  ];
  const roots = [];
  for (const r of rawList) {
    if (!r || typeof r !== 'string') continue;
    const norm = normalizePathKey(safeRealpath(r)).replace(/[\\/]+$/, '');
    if (norm && !roots.includes(norm)) roots.push(norm);
  }
  return roots;
}

function isPathWithinAllowedRoots(targetPath, allowedRoots) {
  if (!Array.isArray(allowedRoots) || allowedRoots.length === 0) return true;
  const normTarget = normalizePathKey(safeRealpath(targetPath));
  if (!normTarget) return false;
  for (const rootKey of allowedRoots) {
    if (normTarget === rootKey) return true;
    if (normTarget.startsWith(`${rootKey}/`) || normTarget.startsWith(`${rootKey}\\`)) return true;
  }
  return false;
}

function expandRuleIncludes(filePath, rawText, homeDir, visited = new Set(), depth = 0, allowedRoots = null) {
  const ownKey = normalizePathKey(filePath);
  const nextVisited = new Set(visited);
  nextVisited.add(ownKey);

  const includes = [];
  const brokenIncludes = [];
  const outOfBoundsIncludes = [];
  let expandedText = rawText;

  if (depth >= 5) {
    return {
      expandedText,
      effectiveUtf8Bytes: Buffer.byteLength(expandedText, 'utf8'),
      includes,
      brokenIncludes,
      outOfBoundsIncludes
    };
  }

  const scannable = stripMarkdownCodeForIncludeScan(rawText);
  const includeRegex = /@\[([^\]]*)\]\(([^)\r\n]+)\)/g;
  const matchedEntries = [];
  let m;
  while ((m = includeRegex.exec(scannable)) !== null) {
    const label = m[1] || '';
    const targetRaw = String(m[2] || '').trim();
    if (!targetRaw || /^https?:\/\//i.test(targetRaw)) continue;
    matchedEntries.push({ fullMatch: m[0], label, targetRaw });
  }

  let extraBytes = 0;
  const appendedTexts = [];
  const baseDir = path.dirname(filePath);

  for (const entry of matchedEntries) {
    let resolvedTarget;
    if (entry.targetRaw.startsWith('~/') || entry.targetRaw.startsWith('~\\')) {
      resolvedTarget = path.join(homeDir || os.homedir(), entry.targetRaw.slice(2));
    } else if (path.isAbsolute(entry.targetRaw)) {
      resolvedTarget = entry.targetRaw;
    } else {
      resolvedTarget = path.resolve(baseDir, entry.targetRaw);
    }

    if (Array.isArray(allowedRoots) && allowedRoots.length > 0 && !isPathWithinAllowedRoots(resolvedTarget, allowedRoots)) {
      outOfBoundsIncludes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        reason: 'outside_allowed_roots'
      });
      includes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        exists: false,
        blocked: true,
        reason: 'outside_allowed_roots',
        utf8Bytes: 0
      });
      continue;
    }

    const targetKey = normalizePathKey(resolvedTarget);
    if (nextVisited.has(targetKey)) {
      includes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        exists: true,
        cyclic: true,
        utf8Bytes: 0
      });
      continue;
    }

    const st = safeStat(resolvedTarget);
    if (!st || !st.isFile()) {
      brokenIncludes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        reason: 'referenced_file_not_found'
      });
      includes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        exists: false,
        utf8Bytes: 0
      });
      continue;
    }

    const readRes = safeReadFileBuffer(resolvedTarget);
    if (!readRes.ok) {
      brokenIncludes.push({
        rawPath: entry.targetRaw,
        resolvedPath: resolvedTarget,
        reason: readRes.code || 'read_error'
      });
      continue;
    }

    const incText = readRes.buffer.toString('utf8');
    const nested = expandRuleIncludes(resolvedTarget, incText, homeDir, nextVisited, depth + 1, allowedRoots);
    const directiveBytes = Buffer.byteLength(entry.fullMatch, 'utf8');
    extraBytes += Math.max(0, nested.effectiveUtf8Bytes - directiveBytes);
    appendedTexts.push(nested.expandedText);
    includes.push({
      rawPath: entry.targetRaw,
      resolvedPath: resolvedTarget,
      exists: true,
      utf8Bytes: nested.effectiveUtf8Bytes
    });
    for (const sub of nested.includes) includes.push(sub);
    for (const brk of nested.brokenIncludes) brokenIncludes.push(brk);
    for (const oob of (nested.outOfBoundsIncludes || [])) outOfBoundsIncludes.push(oob);
  }

  const baseBytes = Buffer.byteLength(rawText, 'utf8');
  const effectiveUtf8Bytes = baseBytes + extraBytes;
  if (appendedTexts.length > 0) {
    expandedText = rawText + '\n' + appendedTexts.join('\n');
  }

  return {
    expandedText,
    effectiveUtf8Bytes,
    includes,
    brokenIncludes,
    outOfBoundsIncludes
  };
}

function levenshteinDistance(a, b) {
  const s = String(a || '');
  const t = String(b || '');
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function findClosestKnownTool(rawTool) {
  const lower = String(rawTool || '').toLowerCase();
  const compact = lower.replace(/[-_\s]/g, '');
  let best = null;
  let bestDist = Infinity;

  for (const known of KNOWN_NATIVE_TOOLS) {
    if (known === lower) return { tool: known, distance: 0, exactIgnoreCase: true };
    if (known.replace(/_/g, '') === compact) {
      return { tool: known, distance: 1, exactIgnoreCase: false };
    }
    const d = levenshteinDistance(lower, known);
    if (d < bestDist) {
      bestDist = d;
      best = known;
    }
  }
  const threshold = lower.length >= 10 ? 3 : 2;
  if (best && bestDist <= threshold) {
    return { tool: best, distance: bestDist, exactIgnoreCase: false };
  }
  return null;
}

/**
 * 解析并规范化诊断路径（测试模式下默认严格隔离，避免误读本机真实 ~/.gemini/config）
 */
function resolveConfigHealthPaths(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  let homeDir = os.homedir();
  if (typeof opts.homeDir === 'string' && opts.homeDir.trim()) {
    homeDir = path.resolve(opts.homeDir.trim());
  }

  let globalConfigDir;
  if (typeof opts.configDir === 'string' && opts.configDir.trim()) {
    globalConfigDir = path.resolve(opts.configDir.trim());
  } else if (typeof opts.homeDir === 'string' && opts.homeDir.trim()) {
    globalConfigDir = path.join(homeDir, '.gemini', 'config');
  } else if (
    process.env.AG_METER_GEMINI_CONFIG_DIR &&
    process.env.AG_METER_GEMINI_CONFIG_DIR.trim()
  ) {
    globalConfigDir = path.resolve(process.env.AG_METER_GEMINI_CONFIG_DIR.trim());
  } else if (isTestModeActive() && opts.allowRealHomeInTest !== true) {
    const baseState =
      typeof opts.stateDir === 'string' && opts.stateDir.trim()
        ? path.resolve(opts.stateDir.trim())
        : process.env.AG_METER_STATE_DIR
          ? path.resolve(process.env.AG_METER_STATE_DIR)
          : os.tmpdir();
    globalConfigDir = path.join(baseState, 'isolated-gemini-config');
  } else {
    globalConfigDir = path.join(homeDir, '.gemini', 'config');
  }

  const globalGeminiDir = path.dirname(globalConfigDir);

  let appDataDir;
  if (typeof opts.appDataDir === 'string' && opts.appDataDir.trim()) {
    appDataDir = path.resolve(opts.appDataDir.trim());
  } else if (typeof opts.configDir === 'string' && opts.configDir.trim()) {
    appDataDir = path.join(globalGeminiDir, 'antigravity');
  } else if (typeof opts.homeDir === 'string' && opts.homeDir.trim()) {
    appDataDir = path.join(homeDir, '.gemini', 'antigravity');
  } else if (
    process.env.AG_METER_GEMINI_CONFIG_DIR &&
    process.env.AG_METER_GEMINI_CONFIG_DIR.trim()
  ) {
    appDataDir = path.join(globalGeminiDir, 'antigravity');
  } else if (isTestModeActive() && opts.allowRealHomeInTest !== true) {
    appDataDir = path.join(globalGeminiDir, 'antigravity');
  } else {
    appDataDir = path.join(homeDir, '.gemini', 'antigravity');
  }

  let workspaceDir = null;
  let workspaceStatus = STATUS.UNVERIFIED;
  let workspaceUnverifiedReason = '未指定工作区目录，本次仅扫描全局配置。';

  const rawWorkspace =
    typeof opts.workspaceDir === 'string'
      ? opts.workspaceDir.trim()
      : typeof opts.workspace === 'string'
        ? opts.workspace.trim()
        : '';

  if (rawWorkspace) {
    const resolvedWs = path.resolve(rawWorkspace);
    const st = safeStat(resolvedWs);
    if (st && st.isDirectory()) {
      workspaceDir = resolvedWs;
      workspaceStatus = STATUS.OK;
      workspaceUnverifiedReason = null;
    } else {
      workspaceDir = resolvedWs;
      workspaceStatus = STATUS.UNVERIFIED;
      workspaceUnverifiedReason = `指定的工作区路径不存在或不是目录: ${resolvedWs}`;
    }
  }

  let repoRoot = null;
  if (workspaceDir && workspaceStatus === STATUS.OK) {
    repoRoot = findRepoRoot(workspaceDir);
  }

  return {
    homeDir,
    globalConfigDir,
    globalGeminiDir,
    appDataDir,
    workspaceDir,
    repoRoot,
    workspaceStatus,
    workspaceUnverifiedReason
  };
}

/**
 * 向上查找包含 .git 的仓库根目录（若未找到则返回工作区自身）
 */
function findRepoRoot(startDir) {
  let cur = path.resolve(startDir);
  const visited = new Set();
  for (let depth = 0; depth < 32; depth++) {
    const key = process.platform === 'win32' ? cur.toLowerCase() : cur;
    if (visited.has(key)) break;
    visited.add(key);
    const gitPath = path.join(cur, '.git');
    if (safeStat(gitPath)) return cur;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return path.resolve(startDir);
}

/**
 * 返回从 workspaceDir 向上到 repoRoot（含）的目录链（顺序：从最近工作区到仓库根）
 */
function getWorkspaceAncestorChain(workspaceDir, repoRoot) {
  const chain = [];
  if (!workspaceDir) return chain;
  let cur = path.resolve(workspaceDir);
  const stopKey = normalizePathKey(repoRoot || workspaceDir);
  const visited = new Set();
  for (let depth = 0; depth < 32; depth++) {
    const key = normalizePathKey(cur);
    if (visited.has(key)) break;
    visited.add(key);
    chain.push(cur);
    if (key === stopKey) break;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return chain;
}

/**
 * 安全只读提取 config.json 中的 plugins[dir].enabled 开关（绝不保留或输出任何其他字段/凭据）
 */
function readPluginEnablementOverrides(globalConfigDir) {
  const configPath = path.join(globalConfigDir, 'config.json');
  const st = safeStat(configPath);
  if (!st || !st.isFile()) {
    return {
      exists: false,
      readable: true, // 文件本身不存在时默认开关语义可确定，不构成权限阻塞
      status: STATUS.OK,
      reason: null,
      overrides: new Map()
    };
  }
  const readRes = safeReadFileBuffer(configPath);
  if (!readRes.ok) {
    return {
      exists: true,
      readable: false,
      status: STATUS.UNVERIFIED,
      reason: `无法读取 config.json (${readRes.code || readRes.error})，插件启用/停用覆盖状态无法确认`,
      overrides: new Map()
    };
  }
  const parsed = parseJsonc(readRes.buffer.toString('utf8'));
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
    return {
      exists: true,
      readable: false,
      status: STATUS.UNVERIFIED,
      reason: `config.json 解析失败 (${parsed.error || 'invalid_json'})，插件启用/停用覆盖状态无法确认`,
      overrides: new Map()
    };
  }
  const overrides = new Map();
  const pluginsMap = parsed.data.plugins;
  if (pluginsMap && typeof pluginsMap === 'object' && !Array.isArray(pluginsMap)) {
    for (const [dirName, entry] of Object.entries(pluginsMap)) {
      if (entry && typeof entry === 'object' && typeof entry.enabled === 'boolean') {
        overrides.set(dirName, entry.enabled);
      }
    }
  }
  return {
    exists: true,
    readable: true,
    status: STATUS.OK,
    reason: null,
    overrides
  };
}

function resolveManifestPathEntry(rawPath, manifestDir, repoRoot, homeDir) {
  const p = String(rawPath || '').trim();
  if (!p) return null;
  if (p.startsWith('~/') || p.startsWith('~\\')) {
    return path.join(homeDir || os.homedir(), p.slice(2));
  }
  if (path.isAbsolute(p)) return path.resolve(p);
  const baseDir = AGENT_ROOT_DIR_NAMES.includes(path.basename(manifestDir))
    ? path.dirname(manifestDir)
    : manifestDir;
  const candidate1 = path.resolve(baseDir, p);
  if (safeStat(candidate1)) return candidate1;
  if (repoRoot) {
    const candidate2 = path.resolve(repoRoot, p);
    if (safeStat(candidate2)) return candidate2;
  }
  return candidate1;
}

function matchesJsonConfigFilter(itemName, fullItemDir, includeOnly, exclude, isInherit = false) {
  const normFull = fullItemDir.replace(/\\/g, '/');
  if (Array.isArray(exclude) && exclude.length > 0) {
    for (const ex of exclude) {
      const s = String(ex || '').trim();
      if (!s) continue;
      if (s.includes('/')) {
        if (normFull.endsWith(s)) return false;
      } else if (itemName === s) {
        return false;
      }
    }
  }
  if (Array.isArray(includeOnly) && includeOnly.length > 0) {
    let matched = false;
    for (const inc of includeOnly) {
      const s = String(inc || '').trim();
      if (!s) continue;
      if (s.includes('/')) {
        if (isInherit) {
          if (normFull.endsWith(s)) matched = true;
        } else if (!s.startsWith('/') && !s.includes('..')) {
          if (normFull.endsWith('/' + s) || itemName === s) matched = true;
        }
      } else if (itemName === s) {
        matched = true;
      }
    }
    if (!matched) return false;
  }
  return true;
}

/**
 * 解析 skills.json / plugins.json / rules.json / workflows.json（含 inherits 递归防环）
 */
function readJsonConfigManifest(manifestPath, context, visited = new Set(), depth = 0) {
  const resolved = path.resolve(manifestPath);
  const key = normalizePathKey(resolved);
  const result = { entries: [], warnings: [] };
  if (depth >= 8 || visited.has(key)) return result;
  const st = safeStat(resolved);
  if (!st || !st.isFile()) return result;

  const nextVisited = new Set(visited);
  nextVisited.add(key);

  const readRes = safeReadFileBuffer(resolved);
  if (!readRes.ok) {
    result.warnings.push({
      path: resolved,
      code: 'MANIFEST_READ_ERROR',
      message: `无法读取配置文件 ${path.basename(resolved)}: ${readRes.error}`
    });
    return result;
  }
  const parsed = parseJsonc(readRes.buffer.toString('utf8'));
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
    result.warnings.push({
      path: resolved,
      code: 'MANIFEST_PARSE_ERROR',
      message: `JSON 解析失败 ${path.basename(resolved)}: ${parsed.error || '格式无效'}`
    });
    return result;
  }

  const manifestDir = path.dirname(resolved);
  const data = parsed.data;

  if (Array.isArray(data.inherits)) {
    for (const inh of data.inherits) {
      if (!inh || typeof inh.path !== 'string') continue;
      const target = resolveManifestPathEntry(inh.path, manifestDir, context.repoRoot, context.homeDir);
      if (!target || !safeStat(target)?.isFile()) {
        result.warnings.push({
          path: resolved,
          code: 'MANIFEST_INHERIT_MISSING',
          message: `${path.basename(resolved)} 引用的继承路径不存在: ${inh.path}`
        });
        continue;
      }
      const sub = readJsonConfigManifest(target, context, nextVisited, depth + 1);
      for (const e of sub.entries) {
        result.entries.push({
          ...e,
          inheritIncludeOnly: Array.isArray(inh.include_only) ? inh.include_only : e.inheritIncludeOnly,
          inheritExclude: [
            ...(Array.isArray(e.inheritExclude) ? e.inheritExclude : []),
            ...(Array.isArray(inh.exclude) ? inh.exclude : [])
          ]
        });
      }
      result.warnings.push(...sub.warnings);
    }
  }

  if (Array.isArray(data.entries)) {
    for (const ent of data.entries) {
      if (!ent || typeof ent.path !== 'string') continue;
      const target = resolveManifestPathEntry(ent.path, manifestDir, context.repoRoot, context.homeDir);
      if (!target || !safeStat(target)) {
        result.warnings.push({
          path: resolved,
          code: 'MANIFEST_ENTRY_MISSING',
          message: `${path.basename(resolved)} 声明的路径不存在: ${ent.path}`
        });
        continue;
      }
      result.entries.push({
        targetPath: target,
        declaredIn: resolved,
        includeOnly: Array.isArray(ent.include_only) ? ent.include_only : null,
        exclude: Array.isArray(ent.exclude) ? ent.exclude : null,
        inheritIncludeOnly: null,
        inheritExclude: null
      });
    }
  }

  return result;
}

function readPluginManifest(pluginDirPath) {
  const candidates = [
    path.join(pluginDirPath, 'plugin.json'),
    path.join(pluginDirPath, '.antigravity-plugin', 'plugin.json'),
    path.join(pluginDirPath, '.gemini-plugin', 'plugin.json')
  ];
  for (const cand of candidates) {
    const st = safeStat(cand);
    if (st && st.isFile()) {
      const readRes = safeReadFileBuffer(cand);
      if (!readRes.ok) {
        return { found: true, path: cand, valid: false, data: null, error: readRes.error };
      }
      const parsed = parseJsonc(readRes.buffer.toString('utf8'));
      if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
        return { found: true, path: cand, valid: false, data: null, error: parsed.error || 'invalid_json' };
      }
      return { found: true, path: cand, valid: true, data: parsed.data, error: null };
    }
  }
  return { found: false, path: null, valid: true, data: null, error: null };
}

function pluginHasMcpVariables(pluginDirPath) {
  const mcpPath = path.join(pluginDirPath, 'mcp_config.json');
  const st = safeStat(mcpPath);
  if (!st || !st.isFile()) return false;
  const readRes = safeReadFileBuffer(mcpPath);
  if (!readRes.ok) return false;
  const parsed = parseJsonc(readRes.buffer.toString('utf8'));
  if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') return false;
  const servers = parsed.data.mcpServers;
  if (!servers || typeof servers !== 'object') return false;
  for (const cfg of Object.values(servers)) {
    if (cfg && typeof cfg === 'object' && Array.isArray(cfg.variables) && cfg.variables.length > 0) {
      return true;
    }
  }
  return false;
}

/**
 * 发现工作区与全局插件，并解析启用状态（严格区分已确认与 unverified）
 */
function discoverPlugins(pathsInfo, pluginOverridesInfo, context) {
  const plugins = [];
  const seenPluginDirs = new Set();
  const manifestWarnings = [];

  const addPluginDir = (dirPath, scope, scopePriority) => {
    const st = safeStat(dirPath);
    if (!st || !st.isDirectory()) return;
    const key = normalizePathKey(dirPath);
    if (seenPluginDirs.has(key)) return;
    const dirName = path.basename(dirPath);
    if (dirName.startsWith('.')) return; // 跳过 .plugins_disabled_backup 等隐藏备份目录

    const manifest = readPluginManifest(dirPath);
    const hasSubParts =
      manifest.found ||
      Boolean(safeStat(path.join(dirPath, 'skills'))?.isDirectory()) ||
      Boolean(safeStat(path.join(dirPath, 'rules'))?.isDirectory()) ||
      Boolean(safeStat(path.join(dirPath, 'agents'))?.isDirectory()) ||
      Boolean(safeStat(path.join(dirPath, 'mcp_config.json'))?.isFile());
    if (!hasSubParts) return;

    seenPluginDirs.add(key);

    const declaredName =
      manifest.valid && manifest.data && typeof manifest.data.name === 'string' && manifest.data.name.trim()
        ? manifest.data.name.trim()
        : dirName;
    const declaredDisabled = Boolean(manifest.valid && manifest.data && manifest.data.disabled === true);
    const hasVars = pluginHasMcpVariables(dirPath);

    let enabled = !declaredDisabled;
    let enablementSource = declaredDisabled ? 'plugin.json' : 'default';
    let enablementVerified = pluginOverridesInfo.readable;

    if (pluginOverridesInfo.overrides.has(dirName)) {
      enabled = pluginOverridesInfo.overrides.get(dirName);
      enablementSource = 'config.json';
      enablementVerified = true;
    } else if (hasVars && !declaredDisabled) {
      // plugin/SKILL.md: 含 MCP variables 的插件默认以 disabled 启动，需用户配置后启用
      enablementVerified = false;
    }

    const reasons = [];
    let status = STATUS.OK;
    if (!manifest.valid) {
      status = STATUS.WARNING;
      reasons.push(`plugin.json 解析失败: ${manifest.error}`);
    } else if (!enablementVerified) {
      status = STATUS.UNVERIFIED;
      if (!pluginOverridesInfo.readable) {
        reasons.push(pluginOverridesInfo.reason || 'config.json 不可读，无法确认该插件当前启用/停用状态');
      } else if (hasVars) {
        reasons.push('该插件 MCP 声明了 variables 参数，宿主可能默认禁用，需通过运行态确认启用状态');
      }
    }

    plugins.push({
      dirName,
      name: declaredName,
      path: path.resolve(dirPath),
      displayPath: formatDisplayPath(dirPath, context),
      scope,
      scopePriority,
      enabled,
      enablementSource,
      enablementVerified,
      mayStartDisabledByVariables: hasVars,
      manifestValid: manifest.valid,
      manifestError: manifest.error,
      counts: { rules: 0, skills: 0, subagents: 0, mcpServers: 0 },
      status,
      reasons
    });
  };

  // 1. 工作区插件（按目录链从工作区到仓库根）
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (const dir of chain) {
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        const dotRoot = path.join(dir, dotName);
        const pluginsDir = path.join(dotRoot, 'plugins');
        for (const ent of safeReadDirEntries(pluginsDir)) {
          if (ent.isDirectory() && !ent.name.startsWith('.')) {
            addPluginDir(path.join(pluginsDir, ent.name), 'workspace_plugin', 2);
          }
        }
        const pluginsJson = path.join(dotRoot, 'plugins.json');
        const mf = readJsonConfigManifest(pluginsJson, context);
        manifestWarnings.push(...mf.warnings);
        for (const entry of mf.entries) {
          const st = safeStat(entry.targetPath);
          if (!st || !st.isDirectory()) continue;
          if (readPluginManifest(entry.targetPath).found) {
            addPluginDir(entry.targetPath, 'workspace_plugin_declared', 2);
          } else {
            for (const sub of safeReadDirEntries(entry.targetPath)) {
              if (!sub.isDirectory() || sub.name.startsWith('.')) continue;
              const subFull = path.join(entry.targetPath, sub.name);
              if (!matchesJsonConfigFilter(sub.name, subFull, entry.includeOnly, entry.exclude, false)) continue;
              if (
                !matchesJsonConfigFilter(sub.name, subFull, entry.inheritIncludeOnly, entry.inheritExclude, true)
              ) {
                continue;
              }
              addPluginDir(subFull, 'workspace_plugin_declared', 2);
            }
          }
        }
      }
    }
  }

  // 2. 全局插件 (~/.gemini/config/plugins/* + plugins.json)
  const globalPluginsDir = path.join(pathsInfo.globalConfigDir, 'plugins');
  for (const ent of safeReadDirEntries(globalPluginsDir)) {
    if (ent.isDirectory() && !ent.name.startsWith('.')) {
      addPluginDir(path.join(globalPluginsDir, ent.name), 'global_plugin', 5);
    }
  }
  const globalPluginsJson = path.join(pathsInfo.globalConfigDir, 'plugins.json');
  const gmf = readJsonConfigManifest(globalPluginsJson, context);
  manifestWarnings.push(...gmf.warnings);
  for (const entry of gmf.entries) {
    const st = safeStat(entry.targetPath);
    if (!st || !st.isDirectory()) continue;
    if (readPluginManifest(entry.targetPath).found) {
      addPluginDir(entry.targetPath, 'global_plugin_declared', 5);
    } else {
      for (const sub of safeReadDirEntries(entry.targetPath)) {
        if (!sub.isDirectory() || sub.name.startsWith('.')) continue;
        const subFull = path.join(entry.targetPath, sub.name);
        if (!matchesJsonConfigFilter(sub.name, subFull, entry.includeOnly, entry.exclude, false)) continue;
        if (!matchesJsonConfigFilter(sub.name, subFull, entry.inheritIncludeOnly, entry.inheritExclude, true)) {
          continue;
        }
        addPluginDir(subFull, 'global_plugin_declared', 5);
      }
    }
  }

  // 检测启用插件同名冲突（AGY 文档：同名插件后发现者将被静默丢弃）
  const activeByName = new Map();
  let collisionCount = 0;
  for (const p of plugins) {
    if (!p.enabled) continue;
    const key = p.name.toLowerCase();
    if (activeByName.has(key)) {
      collisionCount++;
      const winner = activeByName.get(key);
      p.status = STATUS.WARNING;
      p.reasons.push(`插件名 "${p.name}" 与高优先级插件 ${winner.dirName} 冲突，可能被宿主静默丢弃`);
    } else {
      activeByName.set(key, p);
    }
  }

  return { plugins, collisionCount, manifestWarnings };
}

function inferRuleTrigger(filePath, frontmatterFields, scope) {
  const baseName = path.basename(filePath);
  const isStandalone = STANDALONE_RULE_FILES.includes(baseName);
  const rawTrigger =
    typeof frontmatterFields.trigger === 'string' ? frontmatterFields.trigger.trim().toLowerCase() : '';

  if (rawTrigger === 'always_on' || rawTrigger === 'always') {
    return { trigger: 'always_on', inferred: false };
  }
  if (rawTrigger === 'glob' || rawTrigger === 'globs') {
    return { trigger: 'glob', inferred: false };
  }
  if (rawTrigger === 'model_decision' || rawTrigger === 'model') {
    return { trigger: 'model_decision', inferred: false };
  }
  if (rawTrigger === 'manual') {
    return { trigger: 'manual', inferred: false };
  }
  if (frontmatterFields.alwaysApply === true) {
    return { trigger: 'always_on', inferred: false };
  }
  if (isStandalone) {
    return { trigger: 'always_on', inferred: false };
  }
  if (frontmatterFields.globs && String(frontmatterFields.globs).trim()) {
    return { trigger: 'glob', inferred: true };
  }
  if (frontmatterFields.description && String(frontmatterFields.description).trim()) {
    return { trigger: 'model_decision', inferred: true };
  }
  // 插件 rules/ 或未标 trigger 的独立规则文件：保守按 always_on 计入并标注 inferred
  if (scope.includes('plugin')) {
    return { trigger: 'always_on', inferred: false };
  }
  return { trigger: 'always_on', inferred: true };
}

function scanRuleFile(filePath, meta, context) {
  const readRes = safeReadFileBuffer(filePath);
  if (!readRes.ok) {
    return {
      path: path.resolve(filePath),
      displayPath: formatDisplayPath(filePath, context),
      scope: meta.scope,
      scopePriority: meta.scopePriority,
      pluginDir: meta.pluginDir || null,
      trigger: 'unknown',
      triggerInferred: true,
      rawUtf8Bytes: 0,
      effectiveUtf8Bytes: 0,
      fileLimitPct: 0,
      estimatedTokens: 0,
      lowTokens: 0,
      highTokens: 0,
      includes: [],
      brokenIncludes: [],
      demotionCandidate: false,
      builtinExempt: Boolean(meta.builtinExempt),
      status: STATUS.UNVERIFIED,
      reasons: [`规则文件读取失败: ${readRes.code || readRes.error}`]
    };
  }

  const rawUtf8Bytes = readRes.buffer.length;
  const rawText = readRes.buffer.toString('utf8');
  const fm = parseYamlFrontmatter(rawText);
  const { trigger, inferred } = inferRuleTrigger(filePath, fm.fields, meta.scope);
  const allowedRoots = buildAllowedIncludeRoots(context);
  const incResult = expandRuleIncludes(filePath, rawText, context.homeDir, new Set(), 0, allowedRoots);
  const stats = measureTextStats(incResult.expandedText);
  const effectiveUtf8Bytes = incResult.effectiveUtf8Bytes;
  const fileLimitPct = Number(((effectiveUtf8Bytes / THRESHOLDS.ruleFileMaxBytes) * 100).toFixed(1));

  const reasons = [];
  let status = STATUS.OK;

  if (!fm.valid) {
    status = STATUS.WARNING;
    reasons.push(`YAML Frontmatter 未正常闭合 (${fm.error})`);
  }
  if (incResult.brokenIncludes.length > 0) {
    status = STATUS.WARNING;
    reasons.push(`包含 ${incResult.brokenIncludes.length} 个缺失的 @[...](...) 引用文件`);
  }
  if (Array.isArray(incResult.outOfBoundsIncludes) && incResult.outOfBoundsIncludes.length > 0) {
    if (status === STATUS.OK) status = STATUS.UNVERIFIED;
    reasons.push(`包含 ${incResult.outOfBoundsIncludes.length} 个超出允许扫描边界的 @[...](...) 引用，已跳过读取`);
  }
  if (effectiveUtf8Bytes > THRESHOLDS.ruleFileMaxBytes) {
    status = STATUS.RISK_EVICTED;
    const overBytes = effectiveUtf8Bytes - THRESHOLDS.ruleFileMaxBytes;
    reasons.push(
      `UTF-8 体积 ${effectiveUtf8Bytes.toLocaleString('en-US')} B 超出单文件 24,000 B 红线（超出 ${overBytes.toLocaleString('en-US')} B，尾部将被按行静默截断）`
    );
  } else if (effectiveUtf8Bytes >= THRESHOLDS.ruleFileWarnBytes) {
    if (status !== STATUS.RISK_EVICTED) status = STATUS.WARNING;
    reasons.push(
      `UTF-8 体积 ${effectiveUtf8Bytes.toLocaleString('en-US')} B 已达单文件 24,000 B 红线的 ${fileLimitPct}%`
    );
  }

  if (meta.enablementVerified === false && status === STATUS.OK) {
    status = STATUS.UNVERIFIED;
    reasons.push('所属插件启用状态无法从 config.json 静态确认');
  }

  return {
    path: path.resolve(filePath),
    displayPath: formatDisplayPath(filePath, context),
    scope: meta.scope,
    scopePriority: meta.scopePriority,
    pluginDir: meta.pluginDir || null,
    trigger,
    triggerInferred: inferred,
    rawUtf8Bytes,
    effectiveUtf8Bytes,
    fileLimitPct,
    estimatedTokens: stats.estimatedTokens,
    lowTokens: stats.lowTokens,
    highTokens: stats.highTokens,
    includes: incResult.includes,
    brokenIncludes: incResult.brokenIncludes,
    demotionCandidate: false,
    builtinExempt: Boolean(meta.builtinExempt),
    status,
    reasons
  };
}

/**
 * 扫描规则文件（全局 + 工作区祖先链 + 插件 + rules.json + 内置豁免 + 嵌套孤立规则）
 */
function scanRulesSection(pathsInfo, plugins, context) {
  const items = [];
  const builtinExemptItems = [];
  const nestedOrphanRules = [];
  const seenKeys = new Set();
  const seenOrphanKeys = new Set();

  const collectRuleFile = (filePath, meta) => {
    const st = safeStat(filePath);
    if (!st || !st.isFile()) return;
    const key = normalizePathKey(filePath);
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const scanned = scanRuleFile(filePath, meta, context);
    if (meta.builtinExempt) {
      builtinExemptItems.push(scanned);
    } else {
      items.push(scanned);
      if (meta.pluginRef) meta.pluginRef.counts.rules++;
    }
  };

  const collectNestedInsideRulesDir = (rulesDir, baseScopeLabel) => {
    for (const ent of safeReadDirEntries(rulesDir)) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const subDir = path.join(rulesDir, ent.name);
      const stack = [{ dir: subDir, depth: 1 }];
      while (stack.length > 0) {
        const cur = stack.pop();
        for (const subEnt of safeReadDirEntries(cur.dir)) {
          const full = path.join(cur.dir, subEnt.name);
          if (subEnt.isDirectory()) {
            if (!subEnt.name.startsWith('.') && cur.depth < 4) {
              stack.push({ dir: full, depth: cur.depth + 1 });
            }
          } else if (subEnt.isFile() && /\.(?:md|mdc)$/i.test(subEnt.name)) {
            const k = normalizePathKey(full);
            if (seenKeys.has(k) || seenOrphanKeys.has(k)) continue;
            seenOrphanKeys.add(k);
            const bufRes = safeReadFileBuffer(full);
            const bytes = bufRes.ok ? bufRes.buffer.length : 0;
            const tokens = bufRes.ok ? measureTextStats(bufRes.buffer.toString('utf8')).estimatedTokens : 0;
            nestedOrphanRules.push({
              path: path.resolve(full),
              displayPath: formatDisplayPath(full, context),
              relativePath: path.relative(rulesDir, full).replace(/\\/g, '/'),
              kind: 'nested_rules_subdir',
              utf8Bytes: bytes,
              estimatedTokens: tokens,
              status: STATUS.WARNING,
              reasons: [
                `位于 ${baseScopeLabel} rules/ 嵌套子目录内，AGY 默认单层规则目录扫描可能不会加载此文件`
              ]
            });
          }
        }
      }
    }
  };

  const collectRulesDir = (rulesDir, meta, scopeLabel) => {
    const st = safeStat(rulesDir);
    if (!st || !st.isDirectory()) return;
    const entries = safeReadDirEntries(rulesDir).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (ent.isFile() && /\.md$/i.test(ent.name)) {
        collectRuleFile(path.join(rulesDir, ent.name), meta);
      }
    }
    collectNestedInsideRulesDir(rulesDir, scopeLabel);
  };

  // 1. 工作区规则（从当前工作区向上至仓库根）
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (let idx = 0; idx < chain.length; idx++) {
      const dir = chain[idx];
      const scope = idx === 0 ? 'workspace' : 'workspace_ancestor';
      for (const fname of STANDALONE_RULE_FILES) {
        collectRuleFile(path.join(dir, fname), { scope, scopePriority: 1 });
      }
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        const dotRoot = path.join(dir, dotName);
        collectRulesDir(path.join(dotRoot, 'rules'), { scope: 'workspace_rules', scopePriority: 1 }, dotName);
        const rulesJson = path.join(dotRoot, 'rules.json');
        const rmf = readJsonConfigManifest(rulesJson, context);
        for (const entry of rmf.entries) {
          const st = safeStat(entry.targetPath);
          if (!st) continue;
          if (st.isFile() && /\.md$/i.test(entry.targetPath)) {
            collectRuleFile(entry.targetPath, { scope: 'workspace_rules_declared', scopePriority: 2 });
          } else if (st.isDirectory()) {
            for (const sub of safeReadDirEntries(entry.targetPath)) {
              if (!sub.isFile() || !/\.md$/i.test(sub.name)) continue;
              const full = path.join(entry.targetPath, sub.name);
              if (!matchesJsonConfigFilter(sub.name, full, entry.includeOnly, entry.exclude, false)) continue;
              collectRuleFile(full, { scope: 'workspace_rules_declared', scopePriority: 2 });
            }
          }
        }
      }
    }
  }

  // 2. 工作区已启用插件的规则
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('workspace')) continue;
    collectRulesDir(
      path.join(p.path, 'rules'),
      {
        scope: 'workspace_plugin_rule',
        scopePriority: 2,
        pluginDir: p.dirName,
        pluginRef: p,
        enablementVerified: p.enablementVerified
      },
      `plugin:${p.dirName}`
    );
  }

  // 3. 全局规则 (~/.gemini/config/{AGENTS.md, GEMINI.md, rules/*.md, rules.json} 及旧版 ~/.gemini/{GEMINI.md, AGENTS.md})
  for (const fname of STANDALONE_RULE_FILES) {
    collectRuleFile(path.join(pathsInfo.globalConfigDir, fname), {
      scope: 'global',
      scopePriority: 3
    });
  }
  collectRulesDir(
    path.join(pathsInfo.globalConfigDir, 'rules'),
    { scope: 'global_rules', scopePriority: 3 },
    '全局'
  );
  const globalRulesJson = path.join(pathsInfo.globalConfigDir, 'rules.json');
  const grmf = readJsonConfigManifest(globalRulesJson, context);
  for (const entry of grmf.entries) {
    const st = safeStat(entry.targetPath);
    if (!st) continue;
    if (st.isFile() && /\.md$/i.test(entry.targetPath)) {
      collectRuleFile(entry.targetPath, { scope: 'global_rules_declared', scopePriority: 4 });
    } else if (st.isDirectory()) {
      for (const sub of safeReadDirEntries(entry.targetPath)) {
        if (!sub.isFile() || !/\.md$/i.test(sub.name)) continue;
        const full = path.join(entry.targetPath, sub.name);
        if (!matchesJsonConfigFilter(sub.name, full, entry.includeOnly, entry.exclude, false)) continue;
        collectRuleFile(full, { scope: 'global_rules_declared', scopePriority: 4 });
      }
    }
  }
  // 兼容旧版 ~/.gemini/GEMINI.md 或 ~/.gemini/AGENTS.md
  for (const fname of STANDALONE_RULE_FILES) {
    collectRuleFile(path.join(pathsInfo.globalGeminiDir, fname), {
      scope: 'global_legacy_root',
      scopePriority: 4
    });
  }

  // 4. 全局已启用插件的规则
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('global')) continue;
    collectRulesDir(
      path.join(p.path, 'rules'),
      {
        scope: 'global_plugin_rule',
        scopePriority: 5,
        pluginDir: p.dirName,
        pluginRef: p,
        enablementVerified: p.enablementVerified
      },
      `plugin:${p.dirName}`
    );
  }

  // 5. 内置插件规则（官方文档明确豁免 20K 规则预算，仅作独立信息统计）
  const builtinPluginsDir = path.join(pathsInfo.appDataDir, 'builtin', 'plugins');
  for (const ent of safeReadDirEntries(builtinPluginsDir)) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    const bRulesDir = path.join(builtinPluginsDir, ent.name, 'rules');
    for (const rEnt of safeReadDirEntries(bRulesDir)) {
      if (rEnt.isFile() && /\.md$/i.test(rEnt.name)) {
        collectRuleFile(path.join(bRulesDir, rEnt.name), {
          scope: 'builtin_plugin_rule',
          scopePriority: 9,
          pluginDir: ent.name,
          builtinExempt: true
        });
      }
    }
  }

  // 6. 检测工作区嵌套子目录中的孤立规则文件（深度与目录数受限，防大仓卡死）
  let nestedScanTruncated = false;
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const wsRoot = path.resolve(pathsInfo.workspaceDir);
    const visitedDirs = new Set([normalizePathKey(wsRoot)]);
    const queue = [];

    for (const ent of safeReadDirEntries(wsRoot)) {
      if (!ent.isDirectory()) continue;
      if (NESTED_SCAN_IGNORED_DIRS.has(ent.name)) continue;
      if (AGENT_ROOT_DIR_NAMES.includes(ent.name)) continue; // 根目录的 .agents 已作为活动规则扫描
      if (ent.name.startsWith('.')) continue;
      queue.push({ dir: path.join(wsRoot, ent.name), depth: 1 });
    }

    let dirsVisited = 0;
    while (queue.length > 0) {
      if (dirsVisited >= NESTED_SCAN_MAX_DIRS) {
        nestedScanTruncated = true;
        break;
      }
      const { dir, depth } = queue.shift();
      const dirKey = normalizePathKey(dir);
      if (visitedDirs.has(dirKey)) continue;
      visitedDirs.add(dirKey);
      dirsVisited++;

      const entries = safeReadDirEntries(dir);
      for (const ent of entries) {
        const full = path.join(dir, ent.name);
        if (ent.isFile() && STANDALONE_RULE_FILES.includes(ent.name)) {
          const k = normalizePathKey(full);
          if (!seenKeys.has(k) && !seenOrphanKeys.has(k)) {
            seenOrphanKeys.add(k);
            const bufRes = safeReadFileBuffer(full);
            const bytes = bufRes.ok ? bufRes.buffer.length : 0;
            const tokens = bufRes.ok ? measureTextStats(bufRes.buffer.toString('utf8')).estimatedTokens : 0;
            nestedOrphanRules.push({
              path: path.resolve(full),
              displayPath: formatDisplayPath(full, context),
              relativePath: path.relative(wsRoot, full).replace(/\\/g, '/'),
              kind: 'nested_standalone_rule',
              utf8Bytes: bytes,
              estimatedTokens: tokens,
              status: STATUS.WARNING,
              reasons: [
                '位于工作区嵌套子目录，从工作区根目录启动会话时 AGY 默认仅向上回溯至仓库根而不向下扫描，该规则文件默认不会被加载'
              ]
            });
          }
        } else if (ent.isDirectory()) {
          if (AGENT_ROOT_DIR_NAMES.includes(ent.name)) {
            const nestedRulesDir = path.join(full, 'rules');
            for (const rEnt of safeReadDirEntries(nestedRulesDir)) {
              if (!rEnt.isFile() || !/\.md$/i.test(rEnt.name)) continue;
              const rFull = path.join(nestedRulesDir, rEnt.name);
              const k = normalizePathKey(rFull);
              if (seenKeys.has(k) || seenOrphanKeys.has(k)) continue;
              seenOrphanKeys.add(k);
              const bufRes = safeReadFileBuffer(rFull);
              const bytes = bufRes.ok ? bufRes.buffer.length : 0;
              const tokens = bufRes.ok ? measureTextStats(bufRes.buffer.toString('utf8')).estimatedTokens : 0;
              nestedOrphanRules.push({
                path: path.resolve(rFull),
                displayPath: formatDisplayPath(rFull, context),
                relativePath: path.relative(wsRoot, rFull).replace(/\\/g, '/'),
                kind: 'nested_agent_rules_dir',
                utf8Bytes: bytes,
                estimatedTokens: tokens,
                status: STATUS.WARNING,
                reasons: [
                  `位于嵌套子目录 ${ent.name}/rules/ 内，从工作区根启动会话时 AGY 默认不会向下扫描此目录`
                ]
              });
            }
          } else if (!NESTED_SCAN_IGNORED_DIRS.has(ent.name) && !ent.name.startsWith('.')) {
            if (depth < NESTED_SCAN_MAX_DEPTH) {
              queue.push({ dir: full, depth: depth + 1 });
            } else {
              nestedScanTruncated = true;
            }
          }
        }
      }
    }
  }

  // 7. 计算 always_on 常驻规则 20,000 Token 预算与降级风险
  items.sort((a, b) => a.scopePriority - b.scopePriority || a.displayPath.localeCompare(b.displayPath));
  const alwaysOnItems = items.filter(it => it.trigger === 'always_on');
  const conditionalItems = items.filter(it => it.trigger !== 'always_on');

  let alwaysOnEstimatedTokens = 0;
  let demotionCandidateCount = 0;
  for (const rule of alwaysOnItems) {
    alwaysOnEstimatedTokens += rule.estimatedTokens;
    if (alwaysOnEstimatedTokens > THRESHOLDS.rulesBudgetMaxTokens) {
      rule.demotionCandidate = true;
      demotionCandidateCount++;
      rule.status = STATUS.RISK_EVICTED;
      rule.reasons.push(
        `常驻规则累计估算已达 ${alwaysOnEstimatedTokens.toLocaleString('en-US')} Token，超出 20,000 Token 预算红线，该规则可能被降级为文件路径指针`
      );
    }
  }

  const alwaysOnUtilizationPct = Number(
    ((alwaysOnEstimatedTokens / THRESHOLDS.rulesBudgetMaxTokens) * 100).toFixed(1)
  );

  let budgetStatus = STATUS.OK;
  if (alwaysOnEstimatedTokens > THRESHOLDS.rulesBudgetMaxTokens) {
    budgetStatus = STATUS.RISK_EVICTED;
  } else if (alwaysOnEstimatedTokens >= THRESHOLDS.rulesBudgetWarnTokens) {
    budgetStatus = STATUS.WARNING;
  } else if (alwaysOnItems.some(it => it.status === STATUS.UNVERIFIED)) {
    budgetStatus = STATUS.UNVERIFIED;
  }

  const overFileLimitCount = items.filter(it => it.effectiveUtf8Bytes > THRESHOLDS.ruleFileMaxBytes).length;
  const nearFileLimitCount = items.filter(
    it =>
      it.effectiveUtf8Bytes >= THRESHOLDS.ruleFileWarnBytes &&
      it.effectiveUtf8Bytes <= THRESHOLDS.ruleFileMaxBytes
  ).length;

  let nestedOrphansStatus = STATUS.OK;
  if (nestedOrphanRules.length > 0) {
    nestedOrphansStatus = STATUS.WARNING;
  } else if (nestedScanTruncated || pathsInfo.workspaceStatus === STATUS.UNVERIFIED) {
    nestedOrphansStatus = STATUS.UNVERIFIED;
  }

  const rulesStatus = rollupStatus([
    budgetStatus,
    nestedOrphansStatus,
    ...items.map(it => it.status)
  ]);

  const builtinExemptEstimatedTokens = builtinExemptItems.reduce((sum, it) => sum + it.estimatedTokens, 0);

  return {
    status: rulesStatus,
    perFileLimitBytes: THRESHOLDS.ruleFileMaxBytes,
    perFileWarnBytes: THRESHOLDS.ruleFileWarnBytes,
    budgetLimitTokens: THRESHOLDS.rulesBudgetMaxTokens,
    budgetWarnTokens: THRESHOLDS.rulesBudgetWarnTokens,
    budgetStatus,
    alwaysOnCount: alwaysOnItems.length,
    alwaysOnEstimatedTokens,
    alwaysOnUtilizationPct,
    conditionalCount: conditionalItems.length,
    builtinExemptCount: builtinExemptItems.length,
    builtinExemptEstimatedTokens,
    overFileLimitCount,
    nearFileLimitCount,
    demotionCandidateCount,
    nestedOrphanCount: nestedOrphanRules.length,
    nestedScanTruncated,
    nestedOrphansStatus,
    items,
    builtinExemptItems,
    nestedOrphanRules
  };
}

function scanSkillFile(skillMdPath, meta, context) {
  const dirName = path.basename(path.dirname(skillMdPath));
  const readRes = safeReadFileBuffer(skillMdPath);
  if (!readRes.ok) {
    return {
      name: dirName,
      dirName,
      path: path.resolve(skillMdPath),
      displayPath: formatDisplayPath(skillMdPath, context),
      scope: meta.scope,
      scopePriority: meta.scopePriority,
      pluginDir: meta.pluginDir || null,
      hasFrontmatter: false,
      missingFields: ['name', 'description'],
      description: '',
      descriptionChars: 0,
      descriptionUtf8Bytes: 0,
      estimatedTokens: 0,
      fullFileUtf8Bytes: 0,
      fullFileEstimatedTokens: 0,
      shadowed: false,
      shadowedBy: null,
      evictionCandidate: false,
      evictionReason: null,
      heavyDescription: false,
      status: STATUS.UNVERIFIED,
      reasons: [`SKILL.md 读取失败: ${readRes.code || readRes.error}`]
    };
  }

  const rawText = readRes.buffer.toString('utf8');
  const fullStats = measureTextStats(rawText);
  const fm = parseYamlFrontmatter(rawText);

  const rawName = typeof fm.fields.name === 'string' ? fm.fields.name.trim() : '';
  const rawDesc = typeof fm.fields.description === 'string' ? fm.fields.description.trim() : '';
  const name = rawName || dirName;

  const missingFields = [];
  if (!rawName) missingFields.push('name');
  if (!rawDesc) missingFields.push('description');

  // 与 AGY 实际注入格式一致: "- <name> (<path>): <description>"
  const promptEntryLine = `- ${name} (${path.resolve(skillMdPath)}): ${rawDesc}`;
  const descStats = measureTextStats(rawDesc);
  const promptStats = measureTextStats(promptEntryLine);

  const reasons = [];
  let status = STATUS.OK;

  if (!fm.hasFrontmatter) {
    status = STATUS.WARNING;
    reasons.push('缺少 YAML Frontmatter（AGY 会跳过无 frontmatter 的 SKILL.md）');
  } else if (!fm.valid) {
    status = STATUS.WARNING;
    reasons.push(`YAML Frontmatter 未闭合 (${fm.error})`);
  } else if (missingFields.length > 0) {
    status = STATUS.WARNING;
    reasons.push(`Frontmatter 缺少必填字段: ${missingFields.join(', ')}`);
  }

  if (meta.enablementVerified === false && status === STATUS.OK) {
    status = STATUS.UNVERIFIED;
    reasons.push('所属插件启用状态无法从 config.json 静态确认');
  }

  return {
    name,
    dirName,
    path: path.resolve(skillMdPath),
    displayPath: formatDisplayPath(skillMdPath, context),
    scope: meta.scope,
    scopePriority: meta.scopePriority,
    pluginDir: meta.pluginDir || null,
    hasFrontmatter: fm.hasFrontmatter,
    missingFields,
    description: rawDesc,
    descriptionChars: descStats.chars,
    descriptionUtf8Bytes: descStats.utf8Bytes,
    estimatedTokens: promptStats.estimatedTokens,
    fullFileUtf8Bytes: fullStats.utf8Bytes,
    fullFileEstimatedTokens: fullStats.estimatedTokens,
    shadowed: false,
    shadowedBy: null,
    evictionCandidate: false,
    evictionReason: null,
    heavyDescription: descStats.utf8Bytes >= 600 || promptStats.estimatedTokens >= 220,
    status,
    reasons
  };
}

function scanSkills(pathsInfo, plugins, context) {
  const skills = [];
  const builtinSkills = [];
  const manifestWarnings = [];
  const seenFiles = new Set();

  const addSkillDir = (skillDir, meta) => {
    const skillMd = path.join(skillDir, 'SKILL.md');
    const st = safeStat(skillMd);
    if (!st || !st.isFile()) return;
    const key = normalizePathKey(skillMd);
    if (seenFiles.has(key)) return;
    seenFiles.add(key);
    const scanned = scanSkillFile(skillMd, meta, context);
    if (meta.isBuiltin) {
      builtinSkills.push(scanned);
    } else {
      skills.push(scanned);
      if (meta.pluginRef) meta.pluginRef.counts.skills++;
    }
  };

  const scanSkillsContainer = (skillsDir, meta, filterFn = null) => {
    const st = safeStat(skillsDir);
    if (!st || !st.isDirectory()) return;
    const entries = safeReadDirEntries(skillsDir).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const full = path.join(skillsDir, ent.name);
      if (filterFn && !filterFn(ent.name, full)) continue;
      addSkillDir(full, meta);
    }
  };

  // 1. 工作区 skills + skills.json
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (const dir of chain) {
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        const dotRoot = path.join(dir, dotName);
        scanSkillsContainer(path.join(dotRoot, 'skills'), {
          scope: 'workspace_skill',
          scopePriority: 1
        });
        const skillsJson = path.join(dotRoot, 'skills.json');
        const smf = readJsonConfigManifest(skillsJson, context);
        manifestWarnings.push(...smf.warnings);
        for (const entry of smf.entries) {
          if (safeStat(path.join(entry.targetPath, 'SKILL.md'))?.isFile()) {
            addSkillDir(entry.targetPath, { scope: 'workspace_skill_declared', scopePriority: 2 });
          } else {
            scanSkillsContainer(
              entry.targetPath,
              { scope: 'workspace_skill_declared', scopePriority: 2 },
              (name, full) =>
                matchesJsonConfigFilter(name, full, entry.includeOnly, entry.exclude, false) &&
                matchesJsonConfigFilter(name, full, entry.inheritIncludeOnly, entry.inheritExclude, true)
            );
          }
        }
      }
    }
  }

  // 2. 工作区启用插件 skills
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('workspace')) continue;
    scanSkillsContainer(path.join(p.path, 'skills'), {
      scope: 'workspace_plugin_skill',
      scopePriority: 2,
      pluginDir: p.dirName,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  // 3. 全局独立 skills + skills.json
  scanSkillsContainer(path.join(pathsInfo.globalConfigDir, 'skills'), {
    scope: 'global_skill',
    scopePriority: 3
  });
  const globalSkillsJson = path.join(pathsInfo.globalConfigDir, 'skills.json');
  const gsmf = readJsonConfigManifest(globalSkillsJson, context);
  manifestWarnings.push(...gsmf.warnings);
  for (const entry of gsmf.entries) {
    if (safeStat(path.join(entry.targetPath, 'SKILL.md'))?.isFile()) {
      addSkillDir(entry.targetPath, { scope: 'global_skill_declared', scopePriority: 4 });
    } else {
      scanSkillsContainer(
        entry.targetPath,
        { scope: 'global_skill_declared', scopePriority: 4 },
        (name, full) =>
          matchesJsonConfigFilter(name, full, entry.includeOnly, entry.exclude, false) &&
          matchesJsonConfigFilter(name, full, entry.inheritIncludeOnly, entry.inheritExclude, true)
      );
    }
  }

  // 4. 全局启用插件 skills
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('global')) continue;
    scanSkillsContainer(path.join(p.path, 'skills'), {
      scope: 'global_plugin_skill',
      scopePriority: 5,
      pluginDir: p.dirName,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  // 5. 内置 skills（独立统计，提示宿主按名称挂载）
  scanSkillsContainer(path.join(pathsInfo.appDataDir, 'builtin', 'skills'), {
    scope: 'builtin_skill',
    scopePriority: 9,
    isBuiltin: true
  });
  const builtinPluginsDir = path.join(pathsInfo.appDataDir, 'builtin', 'plugins');
  for (const ent of safeReadDirEntries(builtinPluginsDir)) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    scanSkillsContainer(path.join(builtinPluginsDir, ent.name, 'skills'), {
      scope: 'builtin_plugin_skill',
      scopePriority: 9,
      pluginDir: ent.name,
      isBuiltin: true
    });
  }

  // 同名覆盖检测（高优先级胜出，低优先级标记 shadowed）
  skills.sort((a, b) => a.scopePriority - b.scopePriority || a.name.localeCompare(b.name));
  const seenSkillNames = new Map();
  for (const sk of skills) {
    const key = sk.name.toLowerCase();
    if (seenSkillNames.has(key)) {
      const winner = seenSkillNames.get(key);
      sk.shadowed = true;
      sk.shadowedBy = winner.displayPath;
      if (sk.status === STATUS.OK) sk.status = STATUS.WARNING;
      sk.reasons.push(`同名 Skill "${sk.name}" 已被高优先级路径 ${winner.displayPath} 覆盖`);
    } else {
      seenSkillNames.set(key, sk);
    }
  }

  return { skills, builtinSkills, manifestWarnings };
}

function sanitizeUrlForReport(rawUrl) {
  try {
    const u = new URL(rawUrl);
    // 仅保留协议与主机，剥离 pathname/query/hash/userinfo 防止 /webhook/<token> 等路径密钥泄露
    return `${u.protocol}//${u.host}`;
  } catch {
    return '<invalid-url>';
  }
}

/**
 * 扫描本地缓存的 MCP 工具 Schema (<appDataDir>/mcp/<server>/*.json)
 */
function loadCachedMcpSchemas(appDataDir) {
  const mcpRoot = path.join(appDataDir, 'mcp');
  const byDirName = new Map();
  const st = safeStat(mcpRoot);
  if (!st || !st.isDirectory()) return byDirName;

  for (const ent of safeReadDirEntries(mcpRoot)) {
    if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
    const serverDir = path.join(mcpRoot, ent.name);
    const tools = [];
    let instructionsBytes = 0;
    let instructionsTokens = 0;

    for (const fEnt of safeReadDirEntries(serverDir)) {
      if (!fEnt.isFile()) continue;
      const full = path.join(serverDir, fEnt.name);
      if (fEnt.name.toLowerCase() === 'instructions.md') {
        const readRes = safeReadFileBuffer(full);
        if (readRes.ok) {
          instructionsBytes = readRes.buffer.length;
          instructionsTokens = measureTextStats(readRes.buffer.toString('utf8')).estimatedTokens;
        }
        continue;
      }
      if (/\.json$/i.test(fEnt.name)) {
        const readRes = safeReadFileBuffer(full);
        if (!readRes.ok) continue;
        const raw = readRes.buffer.toString('utf8');
        const parsed = parseJsonc(raw);
        const toolName =
          parsed.ok && parsed.data && typeof parsed.data.name === 'string' && parsed.data.name.trim()
            ? parsed.data.name.trim()
            : fEnt.name.replace(/\.json$/i, '');
        const schemaStats = measureTextStats(raw);
        const lazyLineStats = measureTextStats(toolName + '\n');
        tools.push({
          name: toolName,
          schemaUtf8Bytes: schemaStats.utf8Bytes,
          schemaEstimatedTokens: schemaStats.estimatedTokens,
          lazyEstimatedTokens: lazyLineStats.estimatedTokens
        });
      }
    }

    byDirName.set(ent.name, {
      cacheDirName: ent.name,
      cachePath: serverDir,
      tools,
      instructionsBytes,
      instructionsTokens
    });
  }
  return byDirName;
}

function findMatchingMcpCache(cachedMap, serverName, pluginDir, pluginName) {
  const candidates = [];
  if (pluginDir) candidates.push(`${pluginDir}_${serverName}`);
  if (pluginName && pluginName !== pluginDir) candidates.push(`${pluginName}_${serverName}`);
  candidates.push(serverName);

  for (const cand of candidates) {
    if (cachedMap.has(cand)) return cachedMap.get(cand);
  }
  const lowerMap = new Map();
  for (const [k, v] of cachedMap.entries()) lowerMap.set(k.toLowerCase(), v);
  for (const cand of candidates) {
    const hit = lowerMap.get(cand.toLowerCase());
    if (hit) return hit;
  }
  return null;
}

function scanMcpDeclarations(pathsInfo, plugins, context) {
  const cachedMap = loadCachedMcpSchemas(pathsInfo.appDataDir);
  const matchedCacheKeys = new Set();
  const servers = [];
  const configErrors = [];
  const seenConfigFiles = new Set();

  const inspectMcpConfigFile = (filePath, meta) => {
    const st = safeStat(filePath);
    if (!st || !st.isFile()) return;
    const key = normalizePathKey(filePath);
    if (seenConfigFiles.has(key)) return;
    seenConfigFiles.add(key);

    const readRes = safeReadFileBuffer(filePath);
    if (!readRes.ok) {
      configErrors.push({
        path: path.resolve(filePath),
        displayPath: formatDisplayPath(filePath, context),
        code: 'MCP_CONFIG_READ_ERROR',
        status: STATUS.UNVERIFIED,
        message: `无法读取 mcp_config.json: ${readRes.code || readRes.error}`
      });
      return;
    }
    const parsed = parseJsonc(readRes.buffer.toString('utf8'));
    if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
      configErrors.push({
        path: path.resolve(filePath),
        displayPath: formatDisplayPath(filePath, context),
        code: 'MCP_CONFIG_PARSE_ERROR',
        status: STATUS.WARNING,
        message: `mcp_config.json 解析失败: ${parsed.error || '格式无效'}`
      });
      return;
    }

    const mcpServers = parsed.data.mcpServers;
    if (!mcpServers || typeof mcpServers !== 'object' || Array.isArray(mcpServers)) return;

    for (const [serverName, rawCfg] of Object.entries(mcpServers)) {
      const cfg = rawCfg && typeof rawCfg === 'object' ? rawCfg : {};
      const disabled = cfg.disabled === true || meta.pluginEnabled === false;
      const hasCommand = typeof cfg.command === 'string' && cfg.command.trim().length > 0;
      const rawUrl =
        typeof cfg.url === 'string' && cfg.url.trim()
          ? cfg.url.trim()
          : typeof cfg.serverUrl === 'string' && cfg.serverUrl.trim()
            ? cfg.serverUrl.trim()
            : '';
      const hasUrl = rawUrl.length > 0;

      let transport = 'invalid';
      if (hasCommand) transport = 'stdio';
      else if (hasUrl) {
        if (String(cfg.type || '').toLowerCase() === 'sse' || /\/sse\/?$/i.test(rawUrl)) {
          transport = 'legacy_sse_unsupported';
        } else {
          transport = 'streamable_http';
        }
      }

      const declaredVariables = Array.isArray(cfg.variables)
        ? cfg.variables
            .map(v => (typeof v === 'string' ? v : v && typeof v.name === 'string' ? v.name : null))
            .filter(Boolean)
        : [];

      const eagerToolNames = new Set();
      if (cfg.tools && typeof cfg.tools === 'object' && !Array.isArray(cfg.tools)) {
        for (const [tName, tCfg] of Object.entries(cfg.tools)) {
          if (tCfg && typeof tCfg === 'object' && tCfg.eager === true) {
            eagerToolNames.add(tName);
          }
        }
      }
      const serverAllEager = cfg.eager === true;

      const cache = findMatchingMcpCache(cachedMap, serverName, meta.pluginDir, meta.pluginName);
      if (cache) matchedCacheKeys.add(cache.cacheDirName);

      const reasons = [];
      let status = STATUS.OK;
      let schemaSource = 'none';
      let cachedToolCount = 0;
      let eagerToolCount = 0;
      let lazyToolCount = 0;
      let estimatedTokens = 0;
      let fullSchemaEstimatedTokens = 0;
      let cachedToolNames = [];

      if (transport === 'invalid') {
        status = STATUS.WARNING;
        reasons.push('MCP 配置缺少有效的 command 或 url 字段');
      } else if (transport === 'legacy_sse_unsupported') {
        status = STATUS.WARNING;
        reasons.push('检测到旧版 HTTP+SSE (/sse) 端点，Antigravity 仅支持 Streamable HTTP 或 stdio 桥接');
      }

      if (!disabled) {
        if (cache && cache.tools.length > 0) {
          schemaSource = 'cached_schema';
          cachedToolCount = cache.tools.length;
          cachedToolNames = cache.tools.map(t => t.name);
          const headerTokens = measureTextStats(`# ${cache.cacheDirName}\n`).estimatedTokens;
          let promptTokens = headerTokens;
          let fullTokens = headerTokens + cache.instructionsTokens;

          for (const t of cache.tools) {
            fullTokens += t.schemaEstimatedTokens;
            if (serverAllEager || eagerToolNames.has(t.name)) {
              eagerToolCount++;
              promptTokens += t.schemaEstimatedTokens;
            } else {
              lazyToolCount++;
              promptTokens += t.lazyEstimatedTokens;
            }
          }
          estimatedTokens = promptTokens;
          fullSchemaEstimatedTokens = fullTokens;
        } else {
          schemaSource = 'config_only_unverified';
          estimatedTokens = measureTextStats(`# ${serverName}\n`).estimatedTokens;
          if (status === STATUS.OK) status = STATUS.UNVERIFIED;
          reasons.push(
            '仅发现 mcp_config.json 声明，未找到本地缓存的 MCP 工具 Schema，无法确认运行时工具数与实际 Token 占用'
          );
        }
      }

      if (meta.enablementVerified === false && !disabled && status === STATUS.OK) {
        status = STATUS.UNVERIFIED;
        reasons.push('所属插件启用状态无法从 config.json 静态确认');
      }

      if (meta.pluginRef) meta.pluginRef.counts.mcpServers++;

      servers.push({
        serverName,
        cacheKey: cache ? cache.cacheDirName : meta.pluginDir ? `${meta.pluginDir}_${serverName}` : serverName,
        scope: meta.scope,
        pluginDir: meta.pluginDir || null,
        sourcePath: path.resolve(filePath),
        displayPath: formatDisplayPath(filePath, context),
        transport,
        commandBase: hasCommand ? path.basename(cfg.command.trim()) : null,
        urlSanitized: hasUrl ? sanitizeUrlForReport(rawUrl) : null,
        disabled,
        declaredVariables,
        schemaSource,
        cachedToolCount,
        cachedToolNames,
        eagerToolCount,
        lazyToolCount,
        estimatedTokens,
        fullSchemaEstimatedTokens,
        status,
        reasons
      });
    }
  };

  // 1. 工作区 mcp_config.json + 工作区插件 mcp_config.json
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (const dir of chain) {
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        inspectMcpConfigFile(path.join(dir, dotName, 'mcp_config.json'), {
          scope: 'workspace_mcp',
          pluginDir: null,
          pluginName: null,
          pluginEnabled: true,
          enablementVerified: true
        });
      }
    }
  }
  for (const p of plugins) {
    if (!p.scope.startsWith('workspace')) continue;
    inspectMcpConfigFile(path.join(p.path, 'mcp_config.json'), {
      scope: 'workspace_plugin_mcp',
      pluginDir: p.dirName,
      pluginName: p.name,
      pluginEnabled: p.enabled,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  // 2. 全局 mcp_config.json + 全局插件 mcp_config.json
  inspectMcpConfigFile(path.join(pathsInfo.globalConfigDir, 'mcp_config.json'), {
    scope: 'global_mcp',
    pluginDir: null,
    pluginName: null,
    pluginEnabled: true,
    enablementVerified: true
  });
  for (const p of plugins) {
    if (!p.scope.startsWith('global')) continue;
    inspectMcpConfigFile(path.join(p.path, 'mcp_config.json'), {
      scope: 'global_plugin_mcp',
      pluginDir: p.dirName,
      pluginName: p.name,
      pluginEnabled: p.enabled,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  // 检测活跃 MCP 服务器重名冲突
  const activeNames = new Map();
  for (const s of servers) {
    if (s.disabled) continue;
    const fullName = s.pluginDir ? `${s.pluginDir}_${s.serverName}` : s.serverName;
    const key = fullName.toLowerCase();
    if (activeNames.has(key)) {
      s.status = STATUS.WARNING;
      s.reasons.push(`MCP 服务器名 "${fullName}" 与 ${activeNames.get(key).displayPath} 冲突`);
    } else {
      activeNames.set(key, s);
    }
  }

  const unmatchedCacheDirs = [];
  for (const [dirName, info] of cachedMap.entries()) {
    if (!matchedCacheKeys.has(dirName)) {
      unmatchedCacheDirs.push({
        cacheDirName: dirName,
        toolCount: info.tools.length
      });
    }
  }

  return { servers, configErrors, unmatchedCacheDirs };
}

function scanWorkflows(pathsInfo, context) {
  const workflows = [];
  const manifestWarnings = [];
  const seenFiles = new Set();

  const addWorkflowFile = (filePath, scope) => {
    const st = safeStat(filePath);
    if (!st || !st.isFile() || !/\.md$/i.test(filePath)) return;
    const key = normalizePathKey(filePath);
    if (seenFiles.has(key)) return;
    seenFiles.add(key);

    const readRes = safeReadFileBuffer(filePath);
    const baseName = path.basename(filePath, path.extname(filePath));
    if (!readRes.ok) {
      workflows.push({
        name: baseName,
        path: path.resolve(filePath),
        displayPath: formatDisplayPath(filePath, context),
        scope,
        description: '',
        estimatedTokens: 0,
        utf8Bytes: 0,
        legacyDeprecated: true,
        status: STATUS.UNVERIFIED,
        reasons: [`Workflow 文件读取失败: ${readRes.code || readRes.error}`]
      });
      return;
    }

    const rawText = readRes.buffer.toString('utf8');
    const fm = parseYamlFrontmatter(rawText);
    const name = typeof fm.fields.name === 'string' && fm.fields.name.trim() ? fm.fields.name.trim() : baseName;
    let desc = typeof fm.fields.description === 'string' ? fm.fields.description.trim() : '';
    if (!desc) {
      const firstLine = fm.body
        .split(/\r?\n/)
        .map(l => l.trim())
        .find(l => l.length > 0);
      desc = (firstLine || '').replace(/^#+\s*/, '').slice(0, 160);
    }
    const indexStats = measureTextStats(`- /${name}: ${desc}`);

    workflows.push({
      name,
      path: path.resolve(filePath),
      displayPath: formatDisplayPath(filePath, context),
      scope,
      description: desc,
      estimatedTokens: indexStats.estimatedTokens,
      utf8Bytes: readRes.buffer.length,
      legacyDeprecated: true,
      status: STATUS.WARNING,
      reasons: ['Legacy Workflows 已弃用，建议迁移为 skills/<name>/SKILL.md（继续占用 20K 自定义配置共享预算）']
    });
  };

  const scanWorkflowsDir = (dirPath, scope) => {
    for (const ent of safeReadDirEntries(dirPath)) {
      if (ent.isFile() && /\.md$/i.test(ent.name)) {
        addWorkflowFile(path.join(dirPath, ent.name), scope);
      }
    }
  };

  // 工作区 workflows
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (const dir of chain) {
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        const dotRoot = path.join(dir, dotName);
        scanWorkflowsDir(path.join(dotRoot, 'workflows'), 'workspace_workflow');
        const mf = readJsonConfigManifest(path.join(dotRoot, 'workflows.json'), context);
        manifestWarnings.push(...mf.warnings);
        for (const entry of mf.entries) {
          const st = safeStat(entry.targetPath);
          if (st?.isFile()) addWorkflowFile(entry.targetPath, 'workspace_workflow_declared');
          else if (st?.isDirectory()) scanWorkflowsDir(entry.targetPath, 'workspace_workflow_declared');
        }
      }
    }
  }

  // 全局 workflows
  scanWorkflowsDir(path.join(pathsInfo.globalConfigDir, 'global_workflows'), 'global_workflow');
  scanWorkflowsDir(path.join(pathsInfo.globalConfigDir, 'workflows'), 'global_workflow');
  const gmf = readJsonConfigManifest(path.join(pathsInfo.globalConfigDir, 'workflows.json'), context);
  manifestWarnings.push(...gmf.warnings);
  for (const entry of gmf.entries) {
    const st = safeStat(entry.targetPath);
    if (st?.isFile()) addWorkflowFile(entry.targetPath, 'global_workflow_declared');
    else if (st?.isDirectory()) scanWorkflowsDir(entry.targetPath, 'global_workflow_declared');
  }

  return { workflows, manifestWarnings };
}

function normalizeToolsField(rawTools) {
  if (rawTools === undefined || rawTools === null) return { present: false, tools: [], malformed: false };
  if (Array.isArray(rawTools)) {
    return {
      present: true,
      tools: rawTools.map(t => String(t ?? '').trim()).filter(Boolean),
      malformed: false
    };
  }
  if (typeof rawTools === 'string') {
    const trimmed = rawTools.trim();
    if (!trimmed) return { present: true, tools: [], malformed: false };
    return {
      present: true,
      tools: trimmed
        .split(/[,\s]+/)
        .map(s => s.trim())
        .filter(Boolean),
      malformed: false
    };
  }
  return { present: true, tools: [], malformed: true };
}

/**
 * G08 子代理工具名校验：识别拼写错误、大小写错误、外部 Agent 工具名、未声明 MCP 工具及未知工具
 */
function validateSubagentToolsG08(declaredTools, mcpServers) {
  const issues = [];
  const seen = new Set();

  // 索引活跃 MCP 服务器与缓存工具名
  const activeMcpByKey = new Map();
  const disabledMcpKeys = new Set();
  const activeMcpToolNames = new Set();

  for (const srv of mcpServers) {
    const keys = new Set([srv.serverName, srv.cacheKey]);
    if (srv.pluginDir) keys.add(`${srv.pluginDir}_${srv.serverName}`);
    if (srv.disabled) {
      for (const k of keys) disabledMcpKeys.add(k.toLowerCase());
      continue;
    }
    for (const k of keys) activeMcpByKey.set(k.toLowerCase(), srv);
    for (const tName of srv.cachedToolNames || []) {
      activeMcpToolNames.add(`mcp_${srv.cacheKey}_${tName}`.toLowerCase());
      activeMcpToolNames.add(`mcp_${srv.serverName}_${tName}`.toLowerCase());
      activeMcpToolNames.add(`${srv.cacheKey}:${tName}`.toLowerCase());
      activeMcpToolNames.add(`${srv.serverName}:${tName}`.toLowerCase());
      activeMcpToolNames.add(`mcp__${srv.serverName}__${tName}`.toLowerCase());
    }
  }

  for (const rawTool of declaredTools) {
    const tool = String(rawTool || '').trim();
    if (!tool) continue;

    if (seen.has(tool)) {
      issues.push({
        tool,
        code: 'G08_DUPLICATE_TOOL',
        status: STATUS.WARNING,
        hangRisk: false,
        suggestedTool: null,
        message: `工具名 "${tool}" 在 tools 列表中重复声明`
      });
      continue;
    }
    seen.add(tool);

    // 1. 精确命中 Antigravity 2.0 原生工具名
    if (KNOWN_NATIVE_TOOLS.has(tool)) {
      continue;
    }

    const lower = tool.toLowerCase();

    // 2. 原生工具大小写写错（如 Read_File / RUN_COMMAND）
    if (KNOWN_NATIVE_TOOLS.has(lower)) {
      issues.push({
        tool,
        code: 'G08_TOOL_CASE_MISMATCH',
        status: STATUS.WARNING,
        hangRisk: true,
        suggestedTool: lower,
        message: `工具名 "${tool}" 大小写不匹配，Antigravity 原生工具名为 "${lower}"，存在运行时工具绑定失败/挂起风险`
      });
      continue;
    }

    // 3. 外部 Agent 工具名（Claude Code / Cursor / Codex 等，例如 Read / Bash / Edit / WebFetch）
    if (Object.prototype.hasOwnProperty.call(FOREIGN_TOOL_ALIASES, lower)) {
      const mapped = FOREIGN_TOOL_ALIASES[lower];
      issues.push({
        tool,
        code: 'G08_FOREIGN_TOOL_NAME',
        status: STATUS.WARNING,
        hangRisk: true,
        suggestedTool: mapped,
        message: `工具名 "${tool}" 属于外部 Agent（如 Claude Code）命名，Antigravity 对应为 "${mapped}"，直接声明可能导致子代理运行时挂起`
      });
      continue;
    }

    // 4. 旧版 AGY IDE / Windsurf 工具名（无法静态确认当前宿主版本是否仍支持 -> unverified）
    if (Object.prototype.hasOwnProperty.call(LEGACY_IDE_TOOL_ALIASES, lower)) {
      const mapped = LEGACY_IDE_TOOL_ALIASES[lower];
      issues.push({
        tool,
        code: 'G08_LEGACY_IDE_TOOL',
        status: STATUS.UNVERIFIED,
        hangRisk: false,
        suggestedTool: mapped,
        message: `工具名 "${tool}" 为旧版/IDE 谱系命名（AGY 2.0 原生为 "${mapped}"），静态诊断无法确认当前宿主是否兼容绑定`
      });
      continue;
    }

    // 5. MCP 工具引用（mcp_<server>_<tool> / mcp__<server>__<tool> / <server>:<tool>）
    if (/^mcp[_:]/i.test(tool) || tool.includes(':')) {
      if (lower === 'mcp_*' || lower === 'mcp:*') {
        issues.push({
          tool,
          code: 'G08_MCP_WILDCARD_UNVERIFIED',
          status: STATUS.UNVERIFIED,
          hangRisk: false,
          suggestedTool: null,
          message: `通配符工具声明 "${tool}" 无法静态验证运行期绑定的具体 MCP 工具名`
        });
        continue;
      }
      if (activeMcpToolNames.has(lower)) {
        continue;
      }
      // 尝试匹配已知服务器前缀
      let matchedActiveSrv = null;
      let matchedDisabled = false;
      for (const [srvKey, srvObj] of activeMcpByKey.entries()) {
        if (
          lower === `mcp_${srvKey}_*` ||
          lower === `${srvKey}:*` ||
          lower.startsWith(`mcp_${srvKey}_`) ||
          lower.startsWith(`mcp__${srvKey}__`) ||
          lower.startsWith(`${srvKey}:`)
        ) {
          matchedActiveSrv = srvObj;
          break;
        }
      }
      if (!matchedActiveSrv) {
        for (const dKey of disabledMcpKeys) {
          if (
            lower.startsWith(`mcp_${dKey}_`) ||
            lower.startsWith(`mcp__${dKey}__`) ||
            lower.startsWith(`${dKey}:`)
          ) {
            matchedDisabled = true;
            break;
          }
        }
      }

      if (matchedActiveSrv) {
        if (matchedActiveSrv.schemaSource === 'cached_schema' && !tool.endsWith('*')) {
          issues.push({
            tool,
            code: 'G08_MCP_TOOL_NOT_IN_CACHE',
            status: STATUS.WARNING,
            hangRisk: true,
            suggestedTool: null,
            message: `MCP 工具 "${tool}" 未出现在服务器 "${matchedActiveSrv.cacheKey}" 的本地工具 Schema 缓存中，可能存在拼写错误或运行时挂起风险`
          });
        } else {
          issues.push({
            tool,
            code: 'G08_MCP_TOOL_UNVERIFIED',
            status: STATUS.UNVERIFIED,
            hangRisk: false,
            suggestedTool: null,
            message: `MCP 工具 "${tool}" 所属服务器 "${matchedActiveSrv.cacheKey}" 缺少本地完整工具缓存（或使用了通配符），无法静态确认工具存在`
          });
        }
        continue;
      }

      if (matchedDisabled) {
        issues.push({
          tool,
          code: 'G08_DISABLED_MCP_TOOL',
          status: STATUS.WARNING,
          hangRisk: true,
          suggestedTool: null,
          message: `MCP 工具 "${tool}" 指向已停用的 MCP 服务器，运行时无法绑定并可能导致子代理挂起`
        });
        continue;
      }

      issues.push({
        tool,
        code: 'G08_UNDECLARED_MCP_TOOL',
        status: STATUS.WARNING,
        hangRisk: true,
        suggestedTool: null,
        message: `MCP 工具 "${tool}" 未匹配到任何已声明的 MCP 服务器，存在运行时挂起风险`
      });
      continue;
    }

    // 6. 近似拼写错误（编辑距离匹配原生工具名）
    const closest = findClosestKnownTool(tool);
    if (closest) {
      issues.push({
        tool,
        code: 'G08_TOOL_TYPO',
        status: STATUS.WARNING,
        hangRisk: true,
        suggestedTool: closest.tool,
        message: `工具名 "${tool}" 疑似拼写错误（最接近 "${closest.tool}"），存在运行时工具解析失败或子代理挂起风险`
      });
      continue;
    }

    // 7. 完全未知的工具名
    issues.push({
      tool,
      code: 'G08_UNKNOWN_TOOL',
      status: STATUS.WARNING,
      hangRisk: true,
      suggestedTool: null,
      message: `未知工具名 "${tool}"（不在 Antigravity 已知原生工具与已声明 MCP 清单中），存在运行时挂起风险`
    });
  }

  return issues;
}

function scanSubagents(pathsInfo, plugins, mcpServers, context) {
  const subagents = [];
  const seenFiles = new Set();

  const scanSubagentFile = (filePath, meta) => {
    const st = safeStat(filePath);
    if (!st || !st.isFile() || !/\.md$/i.test(filePath)) return;
    const key = normalizePathKey(filePath);
    if (seenFiles.has(key)) return;
    seenFiles.add(key);

    const baseName = path.basename(filePath, path.extname(filePath));
    const readRes = safeReadFileBuffer(filePath);
    if (!readRes.ok) {
      subagents.push({
        name: baseName,
        path: path.resolve(filePath),
        displayPath: formatDisplayPath(filePath, context),
        scope: meta.scope,
        pluginDir: meta.pluginDir || null,
        description: '',
        descriptionUtf8Bytes: 0,
        estimatedTokens: 0,
        hasToolsField: false,
        declaredTools: [],
        g08Status: STATUS.UNVERIFIED,
        g08Issues: [],
        status: STATUS.UNVERIFIED,
        reasons: [`子代理配置文件读取失败: ${readRes.code || readRes.error}`]
      });
      return;
    }

    const rawText = readRes.buffer.toString('utf8');
    const fm = parseYamlFrontmatter(rawText);
    const rawName = typeof fm.fields.name === 'string' ? fm.fields.name.trim() : '';
    const name = rawName || baseName;
    const description = typeof fm.fields.description === 'string' ? fm.fields.description.trim() : '';

    const toolsInfo = normalizeToolsField(fm.fields.tools);
    const g08Issues = toolsInfo.present ? validateSubagentToolsG08(toolsInfo.tools, mcpServers) : [];
    if (toolsInfo.malformed) {
      g08Issues.push({
        tool: String(fm.fields.tools),
        code: 'G08_MALFORMED_TOOLS_FIELD',
        status: STATUS.WARNING,
        hangRisk: true,
        suggestedTool: null,
        message: 'YAML frontmatter 中的 tools 字段格式异常，应为字符串数组（如 [read_file, edit_file]）'
      });
    }

    const descStats = measureTextStats(description);
    const promptIndexStats = measureTextStats(`- ${name}: ${description}`);

    const reasons = [];
    let status = STATUS.OK;

    if (!fm.hasFrontmatter) {
      status = STATUS.WARNING;
      reasons.push('子代理文件缺少 YAML Frontmatter');
    } else if (!fm.valid) {
      status = STATUS.WARNING;
      reasons.push(`YAML Frontmatter 未闭合 (${fm.error})`);
    }
    if (!description) {
      status = STATUS.WARNING;
      reasons.push('子代理 Frontmatter 缺少 description 字段');
    }
    if (BUILTIN_SUBAGENT_NAMES.has(name.toLowerCase())) {
      status = STATUS.WARNING;
      reasons.push(`子代理名 "${name}" 与内置子代理（self/research/browser/image-generator）重名冲突`);
    }

    let g08Status = STATUS.OK;
    if (g08Issues.some(it => it.status === STATUS.WARNING)) {
      g08Status = STATUS.WARNING;
      status = STATUS.WARNING;
      reasons.push(
        `G08 校验发现 ${g08Issues.filter(it => it.status === STATUS.WARNING).length} 处异常工具名（存在运行时挂起风险）`
      );
    } else if (g08Issues.some(it => it.status === STATUS.UNVERIFIED)) {
      g08Status = STATUS.UNVERIFIED;
      if (status === STATUS.OK) status = STATUS.UNVERIFIED;
      reasons.push('G08 校验存在无法静态确认的工具名（旧版 IDE 工具名或未缓存 MCP 工具）');
    }

    if (meta.enablementVerified === false && status === STATUS.OK) {
      status = STATUS.UNVERIFIED;
      reasons.push('所属插件启用状态无法从 config.json 静态确认');
    }

    if (meta.pluginRef) meta.pluginRef.counts.subagents++;

    subagents.push({
      name,
      path: path.resolve(filePath),
      displayPath: formatDisplayPath(filePath, context),
      scope: meta.scope,
      pluginDir: meta.pluginDir || null,
      description,
      descriptionUtf8Bytes: descStats.utf8Bytes,
      estimatedTokens: promptIndexStats.estimatedTokens,
      hasToolsField: toolsInfo.present,
      declaredTools: toolsInfo.tools,
      g08Status,
      g08Issues,
      status,
      reasons
    });
  };

  const scanAgentDirs = (rootDir, meta) => {
    for (const folderName of ['agents', 'subagents']) {
      const target = path.join(rootDir, folderName);
      for (const ent of safeReadDirEntries(target)) {
        if (ent.isFile() && /\.md$/i.test(ent.name)) {
          scanSubagentFile(path.join(target, ent.name), meta);
        }
      }
    }
  };

  // 1. 工作区子代理
  if (pathsInfo.workspaceDir && pathsInfo.workspaceStatus === STATUS.OK) {
    const chain = getWorkspaceAncestorChain(pathsInfo.workspaceDir, pathsInfo.repoRoot);
    for (const dir of chain) {
      for (const dotName of AGENT_ROOT_DIR_NAMES) {
        scanAgentDirs(path.join(dir, dotName), { scope: 'workspace_subagent' });
      }
    }
  }
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('workspace')) continue;
    scanAgentDirs(p.path, {
      scope: 'workspace_plugin_subagent',
      pluginDir: p.dirName,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  // 2. 全局子代理 + 全局启用插件子代理
  scanAgentDirs(pathsInfo.globalConfigDir, { scope: 'global_subagent' });
  for (const p of plugins) {
    if (!p.enabled || !p.scope.startsWith('global')) continue;
    scanAgentDirs(p.path, {
      scope: 'global_plugin_subagent',
      pluginDir: p.dirName,
      pluginRef: p,
      enablementVerified: p.enablementVerified
    });
  }

  return subagents;
}

function rollupStatus(statuses) {
  const list = Array.isArray(statuses) ? statuses : [];
  if (list.includes(STATUS.RISK_EVICTED)) return STATUS.RISK_EVICTED;
  if (list.includes(STATUS.WARNING)) return STATUS.WARNING;
  if (list.includes(STATUS.UNVERIFIED)) return STATUS.UNVERIFIED;
  return STATUS.OK;
}

function buildCustomizationSection(pathsInfo, plugins, context) {
  const skillsRes = scanSkills(pathsInfo, plugins, context);
  const mcpRes = scanMcpDeclarations(pathsInfo, plugins, context);
  const wfRes = scanWorkflows(pathsInfo, context);
  const subagents = scanSubagents(pathsInfo, plugins, mcpRes.servers, context);

  const activeSkills = skillsRes.skills.filter(sk => !sk.shadowed);
  const shadowedSkills = skillsRes.skills.filter(sk => sk.shadowed);
  const invalidSkills = skillsRes.skills.filter(
    sk => !sk.hasFrontmatter || sk.missingFields.length > 0
  );

  const skillsTokens = activeSkills.reduce((sum, sk) => sum + sk.estimatedTokens, 0);
  const builtinSkillsTokens = skillsRes.builtinSkills.reduce((sum, sk) => sum + sk.estimatedTokens, 0);

  const activeMcpServers = mcpRes.servers.filter(s => !s.disabled);
  const disabledMcpServers = mcpRes.servers.filter(s => s.disabled);
  const cachedSchemaServers = activeMcpServers.filter(s => s.schemaSource === 'cached_schema');
  const unverifiedMcpServers = activeMcpServers.filter(
    s => s.schemaSource === 'config_only_unverified'
  );
  const totalCachedTools = cachedSchemaServers.reduce((sum, s) => sum + s.cachedToolCount, 0);
  const eagerToolCount = cachedSchemaServers.reduce((sum, s) => sum + s.eagerToolCount, 0);
  const lazyToolCount = cachedSchemaServers.reduce((sum, s) => sum + s.lazyToolCount, 0);
  const mcpTokens = activeMcpServers.reduce((sum, s) => sum + s.estimatedTokens, 0);
  const mcpFullSchemaTokens = cachedSchemaServers.reduce(
    (sum, s) => sum + s.fullSchemaEstimatedTokens,
    0
  );

  const workflowsTokens = wfRes.workflows.reduce((sum, wf) => sum + wf.estimatedTokens, 0);
  const subagentsTokens = subagents.reduce((sum, ag) => sum + ag.estimatedTokens, 0);

  const totalEstimatedTokens = skillsTokens + mcpTokens + workflowsTokens + subagentsTokens;
  const utilizationPct = Number(
    ((totalEstimatedTokens / THRESHOLDS.customizationBudgetMaxTokens) * 100).toFixed(1)
  );
  const overflowTokens = Math.max(0, totalEstimatedTokens - THRESHOLDS.customizationBudgetMaxTokens);
  const hasUnverifiedMcpOverhead = unverifiedMcpServers.length > 0;

  // 共享 20K 预算淘汰推演：按 AGY 优先级累加，超出 20K 的低优先级 Skills 标记 risk_evicted；
  // 若接近 20K (16K~20K)，标出描述最重的高风险候选 Skills (warning)
  const evictionRiskSkills = [];
  const fixedOtherTokens = mcpTokens + workflowsTokens + subagentsTokens;
  const prioritySortedSkills = [...activeSkills].sort(
    (a, b) => a.scopePriority - b.scopePriority || a.name.localeCompare(b.name)
  );

  if (totalEstimatedTokens > THRESHOLDS.customizationBudgetMaxTokens) {
    let cumulative = fixedOtherTokens;
    let rank = 1;
    for (const sk of prioritySortedSkills) {
      cumulative += sk.estimatedTokens;
      if (cumulative > THRESHOLDS.customizationBudgetMaxTokens) {
        sk.evictionCandidate = true;
        sk.evictionReason = 'overflow_past_20k';
        sk.status = STATUS.RISK_EVICTED;
        sk.reasons.push(
          `自定义配置共享预算估算合计 ${totalEstimatedTokens.toLocaleString('en-US')} Token，超出 20,000 Token 红线，该 Skill 描述极可能被宿主淘汰隐藏`
        );
        evictionRiskSkills.push({
          name: sk.name,
          dirName: sk.dirName,
          path: sk.path,
          displayPath: sk.displayPath,
          scope: sk.scope,
          scopePriority: sk.scopePriority,
          pluginDir: sk.pluginDir,
          descriptionUtf8Bytes: sk.descriptionUtf8Bytes,
          descriptionChars: sk.descriptionChars,
          estimatedTokens: sk.estimatedTokens,
          evictionRank: rank++,
          evictionReason: 'overflow_past_20k',
          heavyDescription: sk.heavyDescription,
          status: STATUS.RISK_EVICTED
        });
      }
    }
    // 补充排序：若所有超限项集中在高权重描述，按淘汰顺位优先、描述体积次之呈现
    evictionRiskSkills.sort(
      (a, b) =>
        b.scopePriority - a.scopePriority ||
        b.estimatedTokens - a.estimatedTokens ||
        a.evictionRank - b.evictionRank
    );
    evictionRiskSkills.forEach((it, idx) => {
      it.evictionRank = idx + 1;
    });
  } else if (totalEstimatedTokens >= THRESHOLDS.customizationBudgetWarnTokens) {
    // 接近 20K 预警区：挑出描述体积最重、最易在继续增长时触发淘汰的候选 Skills（最多前 8 个）
    const heavyCandidates = [...activeSkills]
      .sort((a, b) => b.estimatedTokens - a.estimatedTokens || b.scopePriority - a.scopePriority)
      .slice(0, 8);
    heavyCandidates.forEach((sk, idx) => {
      sk.evictionCandidate = true;
      sk.evictionReason = 'approaching_20k_heavy_description';
      if (sk.status === STATUS.OK) sk.status = STATUS.WARNING;
      sk.reasons.push(
        `自定义配置共享预算已达 ${utilizationPct}%（${totalEstimatedTokens.toLocaleString('en-US')}/20,000 Token），该 Skill 描述占用较高，建议优先精简 description`
      );
      evictionRiskSkills.push({
        name: sk.name,
        dirName: sk.dirName,
        path: sk.path,
        displayPath: sk.displayPath,
        scope: sk.scope,
        scopePriority: sk.scopePriority,
        pluginDir: sk.pluginDir,
        descriptionUtf8Bytes: sk.descriptionUtf8Bytes,
        descriptionChars: sk.descriptionChars,
        estimatedTokens: sk.estimatedTokens,
        evictionRank: idx + 1,
        evictionReason: 'approaching_20k_heavy_description',
        heavyDescription: sk.heavyDescription,
        status: STATUS.WARNING
      });
    });
  }

  let budgetStatus = STATUS.OK;
  if (totalEstimatedTokens > THRESHOLDS.customizationBudgetMaxTokens) {
    budgetStatus = STATUS.RISK_EVICTED;
  } else if (totalEstimatedTokens >= THRESHOLDS.customizationBudgetWarnTokens) {
    budgetStatus = STATUS.WARNING;
  } else if (hasUnverifiedMcpOverhead) {
    budgetStatus = STATUS.UNVERIFIED;
  }

  const g08IssueAgents = subagents.filter(ag => ag.g08Status === STATUS.WARNING);
  const g08IssueCount = subagents.reduce(
    (sum, ag) => sum + ag.g08Issues.filter(it => it.status === STATUS.WARNING).length,
    0
  );
  const g08UnverifiedCount = subagents.reduce(
    (sum, ag) => sum + ag.g08Issues.filter(it => it.status === STATUS.UNVERIFIED).length,
    0
  );

  const skillsStatus = rollupStatus(skillsRes.skills.map(sk => sk.status));
  const mcpStatus = rollupStatus([
    ...mcpRes.servers.map(s => s.status),
    ...mcpRes.configErrors.map(e => e.status)
  ]);
  const workflowsStatus = rollupStatus(wfRes.workflows.map(wf => wf.status));
  const subagentsStatus = rollupStatus(subagents.map(ag => ag.status));

  const customizationStatus = rollupStatus([
    budgetStatus,
    skillsStatus,
    mcpStatus,
    workflowsStatus,
    subagentsStatus,
    skillsRes.manifestWarnings.length > 0 || wfRes.manifestWarnings.length > 0 ? STATUS.WARNING : STATUS.OK
  ]);

  const topSkillsByTokens = [...activeSkills]
    .sort((a, b) => b.estimatedTokens - a.estimatedTokens || a.name.localeCompare(b.name))
    .slice(0, 5)
    .map(sk => ({
      name: sk.name,
      scope: sk.scope,
      pluginDir: sk.pluginDir,
      descriptionUtf8Bytes: sk.descriptionUtf8Bytes,
      estimatedTokens: sk.estimatedTokens,
      status: sk.status
    }));

  return {
    status: customizationStatus,
    budgetStatus,
    budgetLimitTokens: THRESHOLDS.customizationBudgetMaxTokens,
    budgetWarnTokens: THRESHOLDS.customizationBudgetWarnTokens,
    totalEstimatedTokens,
    utilizationPct,
    overflowTokens,
    withBuiltinEstimatedTokens: totalEstimatedTokens + builtinSkillsTokens,
    hasUnverifiedMcpOverhead,
    breakdown: {
      skills: {
        status: skillsStatus,
        count: skillsRes.skills.length,
        activeCount: activeSkills.length,
        shadowedCount: shadowedSkills.length,
        invalidCount: invalidSkills.length,
        evictionRiskCount: evictionRiskSkills.length,
        estimatedTokens: skillsTokens,
        builtinCount: skillsRes.builtinSkills.length,
        builtinEstimatedTokens: builtinSkillsTokens
      },
      mcp: {
        status: mcpStatus,
        serverCount: mcpRes.servers.length,
        activeServerCount: activeMcpServers.length,
        disabledServerCount: disabledMcpServers.length,
        cachedSchemaServerCount: cachedSchemaServers.length,
        unverifiedServerCount: unverifiedMcpServers.length,
        totalCachedTools,
        eagerToolCount,
        lazyToolCount,
        estimatedTokens: mcpTokens,
        fullSchemaEstimatedTokens: mcpFullSchemaTokens
      },
      workflows: {
        status: workflowsStatus,
        count: wfRes.workflows.length,
        legacyCount: wfRes.workflows.length,
        estimatedTokens: workflowsTokens
      },
      subagents: {
        status: subagentsStatus,
        count: subagents.length,
        activeCount: subagents.length,
        g08IssueAgentCount: g08IssueAgents.length,
        g08IssueCount,
        g08UnverifiedCount,
        estimatedTokens: subagentsTokens
      }
    },
    evictionRiskSkills,
    topSkillsByTokens,
    evictionOrderNote:
      'AGY 宿主内部 20K 共享预算淘汰顺序与精确分词器未对外公开（unverified）；此处按 AGY 加载优先级（工作区 > 全局 > 插件）与描述 Token 体积推演高风险候选。',
    skills: skillsRes.skills,
    builtinSkills: skillsRes.builtinSkills,
    mcpServers: mcpRes.servers,
    mcpConfigErrors: mcpRes.configErrors,
    mcpUnmatchedCacheDirs: mcpRes.unmatchedCacheDirs,
    workflows: wfRes.workflows,
    subagents,
    manifestWarnings: [...skillsRes.manifestWarnings, ...wfRes.manifestWarnings]
  };
}

function buildHostVerification(pathsInfo, pluginOverridesInfo, rules, customization) {
  const items = [
    {
      id: 'host_tokenizer',
      label: '宿主内部分词器精确 Token 数',
      status: STATUS.UNVERIFIED,
      reason:
        '本地只读诊断使用 CJK 感知估算公式（对齐 meter-core.js），未调用 Antigravity Language Server 内部分词器；24,000 B 字节数为精确磁盘实测值。'
    },
    {
      id: 'host_runtime_eviction_order',
      label: '宿主运行时实际裁剪/淘汰顺序',
      status: STATUS.UNVERIFIED,
      reason: '超限时的精确降级/淘汰裁决由宿主运行时执行，静态诊断仅按官方优先级规则模拟高风险候选。'
    },
    {
      id: 'host_enterprise_and_builtins',
      label: '企业策略注入与内置模块动态挂载列表',
      status: STATUS.UNVERIFIED,
      reason: '组织级策略规则、远程同步插件状态与内置技能按名挂载清单无法仅凭本地磁盘静态确认。'
    }
  ];

  if (!pluginOverridesInfo.readable) {
    items.push({
      id: 'config_json_plugin_overrides',
      label: 'config.json 插件启停覆盖状态',
      status: STATUS.UNVERIFIED,
      reason: pluginOverridesInfo.reason || '无法读取 ~/.gemini/config/config.json'
    });
  }

  if (pathsInfo.workspaceStatus === STATUS.UNVERIFIED) {
    items.push({
      id: 'workspace_scope',
      label: '工作区配置范围',
      status: STATUS.UNVERIFIED,
      reason: pathsInfo.workspaceUnverifiedReason
    });
  }

  if (rules.nestedScanTruncated) {
    items.push({
      id: 'nested_orphan_scan_completeness',
      label: '嵌套子目录孤立规则完整扫描',
      status: STATUS.UNVERIFIED,
      reason: `工作区目录超过深度上限 (${NESTED_SCAN_MAX_DEPTH}) 或目录数上限 (${NESTED_SCAN_MAX_DIRS})，更深层级未完全扫描。`
    });
  }

  if (customization.hasUnverifiedMcpOverhead) {
    const names = customization.mcpServers
      .filter(s => !s.disabled && s.schemaSource === 'config_only_unverified')
      .map(s => s.serverName);
    items.push({
      id: 'mcp_live_tool_schemas',
      label: '未缓存 MCP 服务器的运行时工具 Schema 占用',
      status: STATUS.UNVERIFIED,
      reason: `${names.length} 个已启用 MCP 服务器（${names.join(', ')}）无本地工具 Schema 缓存，实际注入的 20K 共享预算可能高于静态估算值。`
    });
  }

  if (customization.breakdown.subagents.g08UnverifiedCount > 0) {
    items.push({
      id: 'subagent_unverified_tools',
      label: '子代理中的旧版 IDE 工具名或未缓存 MCP 工具',
      status: STATUS.UNVERIFIED,
      reason: `发现 ${customization.breakdown.subagents.g08UnverifiedCount} 处无法静态确认绑定的工具名，需结合实际运行的宿主版本核实。`
    });
  }

  return {
    status: STATUS.UNVERIFIED,
    items
  };
}

function buildFindings(rules, customization, pluginsRes) {
  const findings = [];
  let seq = 1;
  const pushFinding = (category, status, code, title, detail, itemPath = null, suggestion = null) => {
    findings.push({
      id: `F${String(seq++).padStart(3, '0')}`,
      category,
      status,
      code,
      title,
      detail,
      path: itemPath,
      suggestion
    });
  };

  // 规则文件超 24KB / 预警
  for (const r of rules.items) {
    if (r.effectiveUtf8Bytes > THRESHOLDS.ruleFileMaxBytes) {
      pushFinding(
        'rules',
        STATUS.RISK_EVICTED,
        'RULE_FILE_OVER_24KB',
        `规则文件超出 24,000 B 截断红线: ${r.displayPath}`,
        `当前 ${r.effectiveUtf8Bytes.toLocaleString('en-US')} B（超限 ${(r.effectiveUtf8Bytes - THRESHOLDS.ruleFileMaxBytes).toLocaleString('en-US')} B），尾部规则会被按行静默截断。`,
        r.displayPath,
        '拆分规则到按需加载的 Skill（references/）或拆分为带 trigger: glob / model_decision 的独立规则文件。'
      );
    } else if (r.effectiveUtf8Bytes >= THRESHOLDS.ruleFileWarnBytes) {
      pushFinding(
        'rules',
        STATUS.WARNING,
        'RULE_FILE_NEAR_24KB',
        `规则文件接近 24,000 B 红线: ${r.displayPath}`,
        `当前 ${r.effectiveUtf8Bytes.toLocaleString('en-US')} B（占比 ${r.fileLimitPct}%）。`,
        r.displayPath,
        '精简冗余示例或把长参考文档迁移至按需读取路径，留出安全余量。'
      );
    }
    if (r.brokenIncludes.length > 0) {
      pushFinding(
        'rules',
        STATUS.WARNING,
        'RULE_BROKEN_INCLUDE',
        `规则文件包含失效引用: ${r.displayPath}`,
        `缺失引用: ${r.brokenIncludes.map(b => b.rawPath).join(', ')}`,
        r.displayPath,
        '修正或移除不存在的 @[label](path) 引用路径。'
      );
    }
  }

  // 常驻规则 20K 预算
  if (rules.budgetStatus === STATUS.RISK_EVICTED) {
    pushFinding(
      'rules',
      STATUS.RISK_EVICTED,
      'RULES_BUDGET_OVER_20K',
      `always_on 常驻规则估算超出 20,000 Token 降级红线`,
      `共 ${rules.alwaysOnCount} 个常驻规则，估算 ${rules.alwaysOnEstimatedTokens.toLocaleString('en-US')} Token（${rules.alwaysOnUtilizationPct}%），${rules.demotionCandidateCount} 个规则面临被降级为路径指针的风险。`,
      null,
      '将非全局必需的规则改为 trigger: glob / model_decision 或收敛至对应 Skill。'
    );
  } else if (rules.budgetStatus === STATUS.WARNING) {
    pushFinding(
      'rules',
      STATUS.WARNING,
      'RULES_BUDGET_NEAR_20K',
      `always_on 常驻规则接近 20,000 Token 红线`,
      `共 ${rules.alwaysOnCount} 个常驻规则，估算 ${rules.alwaysOnEstimatedTokens.toLocaleString('en-US')} Token（${rules.alwaysOnUtilizationPct}%）。`,
      null,
      '建议提前压缩常驻规则体积或改用按条件触发。'
    );
  }

  // 嵌套子目录孤立规则
  for (const orp of rules.nestedOrphanRules) {
    pushFinding(
      'rules',
      STATUS.WARNING,
      'NESTED_ORPHAN_RULE',
      `发现嵌套子目录孤立规则: ${orp.displayPath}`,
      orp.reasons[0],
      orp.displayPath,
      '如需在根目录会话生效，请合并至根目录 AGENTS.md 或 .agents/rules/（配合 trigger: glob 限定子目录）。'
    );
  }

  // 20K 自定义配置共享预算
  if (customization.budgetStatus === STATUS.RISK_EVICTED) {
    const topNames = customization.evictionRiskSkills.slice(0, 5).map(s => s.name).join(', ');
    pushFinding(
      'customization',
      STATUS.RISK_EVICTED,
      'CUSTOMIZATION_BUDGET_OVER_20K',
      '自定义配置 20K 共享预算超限（Skills 面临淘汰隐藏风险）',
      `合计估算 ${customization.totalEstimatedTokens.toLocaleString('en-US')} Token（超限 ${customization.overflowTokens.toLocaleString('en-US')} Token）；高淘汰风险 Skills: ${topNames || '见明细'}。`,
      null,
      '精简偏长的 SKILL.md description（控制在 1-2 句）、停用不常用插件、关闭非必要 MCP 工具的 eager 预加载。'
    );
  } else if (customization.budgetStatus === STATUS.WARNING) {
    pushFinding(
      'customization',
      STATUS.WARNING,
      'CUSTOMIZATION_BUDGET_NEAR_20K',
      '自定义配置 20K 共享预算接近红线',
      `合计估算 ${customization.totalEstimatedTokens.toLocaleString('en-US')} Token（占比 ${customization.utilizationPct}%）。`,
      null,
      '优先压缩排行靠前的长描述 SKILL.md description 字段，防止后续新增插件触发淘汰。'
    );
  } else if (customization.budgetStatus === STATUS.UNVERIFIED) {
    pushFinding(
      'customization',
      STATUS.UNVERIFIED,
      'CUSTOMIZATION_BUDGET_MCP_UNVERIFIED',
      '20K 共享预算静态估算未超限，但存在未缓存 MCP 服务器',
      `静态合计 ${customization.totalEstimatedTokens.toLocaleString('en-US')} Token，但 ${customization.breakdown.mcp.unverifiedServerCount} 个启用中的 MCP 缺少本地工具 Schema 缓存。`,
      null,
      '启动一次会话让宿主拉取 MCP 工具 Schema 缓存后重新体检，以获取更完整的估算。'
    );
  }

  // Skills 结构异常
  for (const sk of customization.skills) {
    if (!sk.hasFrontmatter || sk.missingFields.length > 0) {
      pushFinding(
        'skills',
        STATUS.WARNING,
        'SKILL_FRONTMATTER_INVALID',
        `SKILL.md Frontmatter 不完整: ${sk.displayPath}`,
        sk.reasons.join('；'),
        sk.displayPath,
        '补充规范的 YAML frontmatter，确保同时包含 name 与简洁的 description。'
      );
    } else if (sk.shadowed) {
      pushFinding(
        'skills',
        STATUS.WARNING,
        'SKILL_NAME_SHADOWED',
        `同名 Skill 被覆盖: ${sk.name}`,
        sk.reasons.join('；'),
        sk.displayPath,
        '如非刻意覆盖，请为其中一方重命名以消除静默遮蔽。'
      );
    }
  }

  // MCP 声明异常与未确认
  for (const err of customization.mcpConfigErrors) {
    pushFinding('mcp', err.status, err.code, `MCP 配置文件异常: ${err.displayPath}`, err.message, err.displayPath);
  }
  for (const srv of customization.mcpServers) {
    if (srv.disabled) continue;
    if (srv.status === STATUS.WARNING) {
      pushFinding(
        'mcp',
        STATUS.WARNING,
        'MCP_SERVER_CONFIG_WARNING',
        `MCP 服务器配置预警: ${srv.serverName}`,
        srv.reasons.join('；'),
        srv.displayPath,
        srv.transport === 'legacy_sse_unsupported'
          ? '改用 Streamable HTTP 端点或通过 stdio 桥接（如 mcp-remote）。'
          : '检查 mcp_config.json 中的 command/url 字段及同名冲突。'
      );
    }
  }

  // Legacy Workflows
  if (customization.workflows.length > 0) {
    pushFinding(
      'workflows',
      STATUS.WARNING,
      'LEGACY_WORKFLOWS_PRESENT',
      `检测到 ${customization.workflows.length} 个已弃用的 Legacy Workflows`,
      `共占用约 ${customization.breakdown.workflows.estimatedTokens} Token 共享预算。`,
      customization.workflows[0].displayPath,
      '建议迁移为 skills/<name>/SKILL.md 并归档旧 workflow 文件。'
    );
  }

  // G08 子代理工具名校验
  for (const ag of customization.subagents) {
    for (const iss of ag.g08Issues) {
      pushFinding(
        'subagents',
        iss.status,
        iss.code,
        `[G08] 子代理 "${ag.name}" 工具名校验异常: ${iss.tool}`,
        iss.message,
        ag.displayPath,
        iss.suggestedTool ? `建议修改为 "${iss.suggestedTool}"。` : '核实该工具名是否存在于当前宿主或已启用 MCP 中。'
      );
    }
    if (ag.status === STATUS.WARNING && ag.g08Issues.length === 0) {
      pushFinding(
        'subagents',
        STATUS.WARNING,
        'SUBAGENT_CONFIG_WARNING',
        `子代理配置预警: ${ag.name}`,
        ag.reasons.join('；'),
        ag.displayPath,
        '完善子代理 YAML frontmatter 并避免与内置子代理重名。'
      );
    }
  }

  // 插件清单与冲突预警
  for (const p of pluginsRes.plugins) {
    if (p.status === STATUS.WARNING) {
      pushFinding(
        'plugins',
        STATUS.WARNING,
        'PLUGIN_WARNING',
        `插件配置预警: ${p.dirName}`,
        p.reasons.join('；'),
        p.displayPath
      );
    }
  }
  for (const mw of [...pluginsRes.manifestWarnings, ...customization.manifestWarnings]) {
    pushFinding('manifests', STATUS.WARNING, mw.code, mw.message, mw.message, mw.path);
  }

  const order = { risk_evicted: 0, warning: 1, unverified: 2, ok: 3 };
  findings.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  return findings;
}

/**
 * 执行完整只读配置健康检查（同步版本）
 */
function runConfigHealthCheck(options = {}) {
  const pathsInfo = resolveConfigHealthPaths(options);
  const context = {
    homeDir: pathsInfo.homeDir,
    globalConfigDir: pathsInfo.globalConfigDir,
    appDataDir: pathsInfo.appDataDir,
    workspaceDir: pathsInfo.workspaceStatus === STATUS.OK ? pathsInfo.workspaceDir : null,
    repoRoot: pathsInfo.repoRoot
  };

  const pluginOverridesInfo = readPluginEnablementOverrides(pathsInfo.globalConfigDir);
  const pluginsRes = discoverPlugins(pathsInfo, pluginOverridesInfo, context);
  const rules = scanRulesSection(pathsInfo, pluginsRes.plugins, context);
  const customization = buildCustomizationSection(pathsInfo, pluginsRes.plugins, context);
  const hostVerification = buildHostVerification(pathsInfo, pluginOverridesInfo, rules, customization);
  const findings = buildFindings(rules, customization, pluginsRes);

  const pluginsSummary = {
    status: rollupStatus(pluginsRes.plugins.map(p => p.status)),
    totalCount: pluginsRes.plugins.length,
    enabledCount: pluginsRes.plugins.filter(p => p.enabled).length,
    disabledCount: pluginsRes.plugins.filter(p => !p.enabled).length,
    unverifiedEnablementCount: pluginsRes.plugins.filter(p => !p.enablementVerified).length,
    collisionCount: pluginsRes.collisionCount,
    items: pluginsRes.plugins
  };

  // 统计各主要检测项的四态计数
  const statusCounts = { ok: 0, warning: 0, risk_evicted: 0, unverified: 0 };
  const countedItems = [
    ...rules.items.map(it => it.status),
    ...rules.nestedOrphanRules.map(it => it.status),
    ...customization.skills.map(it => it.status),
    ...customization.mcpServers.filter(s => !s.disabled).map(it => it.status),
    ...customization.workflows.map(it => it.status),
    ...customization.subagents.map(it => it.status)
  ];
  for (const st of countedItems) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, st)) {
      statusCounts[st]++;
    }
  }

  const overallStatus = rollupStatus([
    rules.status,
    customization.status,
    pluginsSummary.status
  ]);

  const highlights = [
    `规则体检 [${STATUS_LABELS_ZH[rules.status]}]: 常驻规则 ${rules.alwaysOnCount} 个（估算 ${rules.alwaysOnEstimatedTokens.toLocaleString('en-US')}/20,000 Token, ${rules.alwaysOnUtilizationPct}%），超 24KB 文件 ${rules.overFileLimitCount} 个，嵌套孤立规则 ${rules.nestedOrphanCount} 个`,
    `20K 共享预算 [${STATUS_LABELS_ZH[customization.status]}]: 估算合计 ${customization.totalEstimatedTokens.toLocaleString('en-US')}/20,000 Token (${customization.utilizationPct}%) — Skills ${customization.breakdown.skills.activeCount} / MCP ${customization.breakdown.mcp.activeServerCount} / Workflows ${customization.breakdown.workflows.count} / Subagents ${customization.breakdown.subagents.count}`,
    `G08 子代理工具校验 [${STATUS_LABELS_ZH[customization.breakdown.subagents.status]}]: 扫描 ${customization.breakdown.subagents.count} 个自定义子代理，发现 ${customization.breakdown.subagents.g08IssueCount} 处挂起风险工具名、${customization.breakdown.subagents.g08UnverifiedCount} 处待核实工具名`,
    `宿主运行态边界 [${STATUS_LABELS_ZH[STATUS.UNVERIFIED]}]: ${hostVerification.items.length} 项宿主内部状态无法静态确认（已独立标注，不伪装为已确认）`
  ];

  return {
    schemaVersion: SCHEMA_VERSION,
    readOnly: true,
    generatedAt: new Date().toISOString(),
    status: overallStatus,
    statusCounts,
    thresholds: { ...THRESHOLDS },
    estimator: {
      method: 'cjk-aware-heuristic',
      formula: 'ceil((chars - cjk) / 4 + cjk * 1.2)',
      exactTokenizerVerified: false,
      note: 'UTF-8 字节数为精确磁盘实测值；Token 数为本地 CJK 感知估算值（与宿主内部真实分词器可能存在偏差）。'
    },
    paths: {
      globalConfigDir: pathsInfo.globalConfigDir,
      globalGeminiDir: pathsInfo.globalGeminiDir,
      appDataDir: pathsInfo.appDataDir,
      workspaceDir: pathsInfo.workspaceDir,
      repoRoot: pathsInfo.repoRoot,
      workspaceStatus: pathsInfo.workspaceStatus,
      configJsonReadable: pluginOverridesInfo.readable,
      configJsonStatus: pluginOverridesInfo.status
    },
    summary: {
      overallStatus,
      rulesStatus: rules.status,
      customizationStatus: customization.status,
      subagentToolsStatus: customization.breakdown.subagents.status,
      nestedOrphansStatus: rules.nestedOrphansStatus,
      hostVerificationStatus: STATUS.UNVERIFIED,
      highlights
    },
    rules,
    customization,
    plugins: pluginsSummary,
    hostVerification,
    findings
  };
}

/**
 * 异步只读封装（供 Electron IPC / live-host.js 调用）
 */
async function runConfigHealthCheckAsync(options = {}) {
  return runConfigHealthCheck(options);
}

/**
 * 渲染层入参白名单清洗：
 * 严禁渲染层覆盖 configDir / homeDir / appDataDir / stateDir / allowRealHomeInTest，
 * 仅允许传入合法的只读 workspaceDir 字符串。
 */
function sanitizeConfigHealthRendererOptions(rawOptions) {
  if (!rawOptions || typeof rawOptions !== 'object') return {};
  const clean = {};
  const rawWs =
    typeof rawOptions.workspaceDir === 'string'
      ? rawOptions.workspaceDir.trim()
      : typeof rawOptions.workspace === 'string'
        ? rawOptions.workspace.trim()
        : '';
  if (rawWs && rawWs.length <= 512 && !rawWs.includes('\0')) {
    const resolved = safeRealpath(path.resolve(rawWs));
    const st = safeStat(resolved);
    if (st && st.isDirectory()) {
      clean.workspaceDir = resolved;
    }
  }
  return clean;
}

/* ==================== 中文终端表格格式化输出 ==================== */

function getTerminalDisplayWidth(str) {
  let width = 0;
  for (const ch of String(str || '')) {
    const code = ch.codePointAt(0);
    if (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0x303e) ||
      (code >= 0x3040 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6) ||
      (code >= 0x1f300 && code <= 0x1faff)
    ) {
      width += 2;
    } else {
      width += 1;
    }
  }
  return width;
}

function truncateDisplay(str, maxWidth) {
  const text = String(str ?? '');
  if (getTerminalDisplayWidth(text) <= maxWidth) return text;
  if (maxWidth <= 2) return text.slice(0, maxWidth);
  let out = '';
  let w = 0;
  for (const ch of text) {
    const cw = getTerminalDisplayWidth(ch);
    if (w + cw > maxWidth - 1) break;
    out += ch;
    w += cw;
  }
  return out + '…';
}

function padDisplay(str, targetWidth, alignRight = false) {
  const truncated = truncateDisplay(str, targetWidth);
  const pad = Math.max(0, targetWidth - getTerminalDisplayWidth(truncated));
  return alignRight ? ' '.repeat(pad) + truncated : truncated + ' '.repeat(pad);
}

function formatStatusBadge(status) {
  switch (status) {
    case STATUS.OK:
      return '[正常 ok]';
    case STATUS.WARNING:
      return '[预警 warning]';
    case STATUS.RISK_EVICTED:
      return '[淘汰/截断 risk_evicted]';
    case STATUS.UNVERIFIED:
      return '[未确认 unverified]';
    default:
      return `[${status}]`;
  }
}

function renderTerminalTable(columns, rows) {
  const widths = columns.map((col, idx) => {
    const headerW = getTerminalDisplayWidth(col.label);
    const cellMax = rows.reduce((mx, row) => Math.max(mx, getTerminalDisplayWidth(row[idx] ?? '')), 0);
    const natural = Math.max(headerW, cellMax);
    return col.maxWidth ? Math.min(natural, col.maxWidth) : natural;
  });

  const sep = '+-' + widths.map(w => '-'.repeat(w)).join('-+-') + '-+';
  const headerLine =
    '| ' + columns.map((col, idx) => padDisplay(col.label, widths[idx], false)).join(' | ') + ' |';
  const bodyLines = rows.map(
    row =>
      '| ' +
      columns
        .map((col, idx) => padDisplay(row[idx] ?? '', widths[idx], Boolean(col.alignRight)))
        .join(' | ') +
      ' |'
  );
  return [sep, headerLine, sep, ...bodyLines, sep].join('\n');
}

function formatBytesWithPct(bytes, maxBytes = THRESHOLDS.ruleFileMaxBytes) {
  const pct = ((bytes / maxBytes) * 100).toFixed(1);
  return `${bytes.toLocaleString('en-US')} B (${pct}%)`;
}

/**
 * 将健康检查报告格式化为清晰的中文终端诊断报告（纯文本表格）
 */
function formatConfigHealthReport(report) {
  const lines = [];
  const r = report || {};
  const rules = r.rules || {};
  const cust = r.customization || {};
  const bd = cust.breakdown || {};

  lines.push('================================================================================');
  lines.push(`Antigravity 配置健康检查报告（100% 只读诊断）  总体状态: ${formatStatusBadge(r.status)}`);
  lines.push('================================================================================');
  lines.push(`全局配置目录 : ${r.paths?.globalConfigDir || '-'}`);
  const wsBadge =
    r.paths?.workspaceStatus === STATUS.UNVERIFIED ? ` ${formatStatusBadge(STATUS.UNVERIFIED)}` : '';
  lines.push(`工作区目录   : ${r.paths?.workspaceDir || '(未指定)'}${wsBadge}`);
  lines.push(
    `四态明细统计 : ok=${r.statusCounts?.ok ?? 0} | warning=${r.statusCounts?.warning ?? 0} | risk_evicted=${r.statusCounts?.risk_evicted ?? 0} | unverified=${r.statusCounts?.unverified ?? 0}`
  );
  lines.push('');

  // 1. 规则文件体检
  lines.push(`一、规则文件体检（单文件 24,000 B 红线 & 常驻规则 20,000 Token 预算） ${formatStatusBadge(rules.status)}`);
  lines.push(
    `   常驻 always_on: ${rules.alwaysOnCount ?? 0} 个 | 估算 ${(rules.alwaysOnEstimatedTokens ?? 0).toLocaleString('en-US')} / 20,000 Token (${rules.alwaysOnUtilizationPct ?? 0}%) ${formatStatusBadge(rules.budgetStatus)}`
  );
  lines.push(
    `   条件触发规则: ${rules.conditionalCount ?? 0} 个 | 内置豁免规则: ${rules.builtinExemptCount ?? 0} 个 | 嵌套孤立规则: ${rules.nestedOrphanCount ?? 0} 个 ${formatStatusBadge(rules.nestedOrphansStatus)}`
  );

  if (Array.isArray(rules.items) && rules.items.length > 0) {
    const ruleRows = rules.items.map(it => [
      formatStatusBadge(it.status),
      it.scope,
      it.triggerInferred ? `${it.trigger}*` : it.trigger,
      formatBytesWithPct(it.effectiveUtf8Bytes),
      `${it.estimatedTokens.toLocaleString('en-US')}`,
      it.displayPath
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '状态', maxWidth: 24 },
          { label: '作用域', maxWidth: 20 },
          { label: '触发方式', maxWidth: 15 },
          { label: 'UTF-8 字节 / 24KB', alignRight: true, maxWidth: 20 },
          { label: '估算 Tok', alignRight: true, maxWidth: 10 },
          { label: '规则路径', maxWidth: 52 }
        ],
        ruleRows
      )
    );
  } else {
    lines.push('   (未发现用户或工作区规则文件)');
  }

  if (Array.isArray(rules.nestedOrphanRules) && rules.nestedOrphanRules.length > 0) {
    lines.push('   [嵌套子目录孤立规则（默认根目录会话不会向下扫描）]');
    const orphanRows = rules.nestedOrphanRules.map(it => [
      formatStatusBadge(it.status),
      `${it.utf8Bytes.toLocaleString('en-US')} B`,
      `${it.estimatedTokens.toLocaleString('en-US')}`,
      it.displayPath
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '状态', maxWidth: 24 },
          { label: 'UTF-8 字节', alignRight: true, maxWidth: 14 },
          { label: '估算 Tok', alignRight: true, maxWidth: 10 },
          { label: '孤立规则路径', maxWidth: 58 }
        ],
        orphanRows
      )
    );
  }
  lines.push('');

  // 2. 自定义配置 20K 共享预算体检
  lines.push(`二、自定义配置 20K 共享预算体检（Skills + MCP + Workflows + Subagents） ${formatStatusBadge(cust.status)}`);
  lines.push(
    `   共享预算合计: ${(cust.totalEstimatedTokens ?? 0).toLocaleString('en-US')} / 20,000 Token (${cust.utilizationPct ?? 0}%) ${formatStatusBadge(cust.budgetStatus)}${cust.hasUnverifiedMcpOverhead ? ' [含未缓存 MCP]' : ''}`
  );
  if ((bd.skills?.builtinCount ?? 0) > 0) {
    lines.push(
      `   内置技能参考: ${bd.skills.builtinCount} 个（约 ${(bd.skills.builtinEstimatedTokens ?? 0).toLocaleString('en-US')} Token，宿主按名挂载，未计入用户主动预算）`
    );
  }

  const budgetRows = [
    [
      'Skills 描述索引',
      `${bd.skills?.activeCount ?? 0} 活跃 / ${bd.skills?.shadowedCount ?? 0} 覆盖`,
      (bd.skills?.estimatedTokens ?? 0).toLocaleString('en-US'),
      formatStatusBadge(bd.skills?.status),
      bd.skills?.evictionRiskCount > 0
        ? `${bd.skills.evictionRiskCount} 个高淘汰风险候选`
        : bd.skills?.invalidCount > 0
          ? `${bd.skills.invalidCount} 个 Frontmatter 缺失`
          : '仅按 description 渐进加载'
    ],
    [
      'MCP 工具声明',
      `${bd.mcp?.activeServerCount ?? 0} 启用 (${bd.mcp?.totalCachedTools ?? 0} 缓存工具)`,
      (bd.mcp?.estimatedTokens ?? 0).toLocaleString('en-US'),
      formatStatusBadge(bd.mcp?.status),
      bd.mcp?.unverifiedServerCount > 0
        ? `${bd.mcp.unverifiedServerCount} 个缺少本地 Schema 缓存`
        : `eager=${bd.mcp?.eagerToolCount ?? 0}, lazy=${bd.mcp?.lazyToolCount ?? 0}`
    ],
    [
      'Legacy Workflows',
      `${bd.workflows?.count ?? 0} 个`,
      (bd.workflows?.estimatedTokens ?? 0).toLocaleString('en-US'),
      formatStatusBadge(bd.workflows?.status),
      bd.workflows?.count > 0 ? '已弃用，建议迁移为 Skills' : '无遗留'
    ],
    [
      '自定义 Subagents',
      `${bd.subagents?.count ?? 0} 个`,
      (bd.subagents?.estimatedTokens ?? 0).toLocaleString('en-US'),
      formatStatusBadge(bd.subagents?.status),
      bd.subagents?.g08IssueCount > 0
        ? `G08 发现 ${bd.subagents.g08IssueCount} 处挂起风险工具名`
        : 'G08 工具名未见异常'
    ]
  ];
  lines.push(
    renderTerminalTable(
      [
        { label: '组件类别', maxWidth: 18 },
        { label: '数量统计', maxWidth: 24 },
        { label: '估算 Tok', alignRight: true, maxWidth: 10 },
        { label: '状态', maxWidth: 24 },
        { label: '说明', maxWidth: 40 }
      ],
      budgetRows
    )
  );

  // 高淘汰风险 Skills 或 Top 5 描述体积参考
  if (Array.isArray(cust.evictionRiskSkills) && cust.evictionRiskSkills.length > 0) {
    lines.push('   [最可能被淘汰/隐藏描述的 Skills 候选清单]');
    const evRows = cust.evictionRiskSkills.slice(0, 12).map(sk => [
      `#${sk.evictionRank}`,
      formatStatusBadge(sk.status),
      sk.name,
      sk.pluginDir || sk.scope,
      `${sk.descriptionUtf8Bytes} B`,
      `${sk.estimatedTokens}`
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '顺位', alignRight: true, maxWidth: 6 },
          { label: '状态', maxWidth: 24 },
          { label: 'Skill 名称', maxWidth: 26 },
          { label: '来源', maxWidth: 20 },
          { label: '描述字节', alignRight: true, maxWidth: 10 },
          { label: '估算 Tok', alignRight: true, maxWidth: 10 }
        ],
        evRows
      )
    );
  } else if (Array.isArray(cust.topSkillsByTokens) && cust.topSkillsByTokens.length > 0) {
    lines.push('   [描述体积 Top 5 Skills 参考]');
    const topRows = cust.topSkillsByTokens.map(sk => [
      formatStatusBadge(sk.status),
      sk.name,
      sk.pluginDir || sk.scope,
      `${sk.descriptionUtf8Bytes} B`,
      `${sk.estimatedTokens}`
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '状态', maxWidth: 24 },
          { label: 'Skill 名称', maxWidth: 28 },
          { label: '来源', maxWidth: 22 },
          { label: '描述字节', alignRight: true, maxWidth: 10 },
          { label: '估算 Tok', alignRight: true, maxWidth: 10 }
        ],
        topRows
      )
    );
  }

  // MCP 明细表
  if (Array.isArray(cust.mcpServers) && cust.mcpServers.length > 0) {
    lines.push('   [MCP 服务器声明与本地缓存状态]');
    const mcpRows = cust.mcpServers.map(s => [
      s.disabled ? '[已停用]' : formatStatusBadge(s.status),
      s.serverName,
      s.pluginDir || s.scope,
      s.transport,
      s.schemaSource === 'cached_schema'
        ? `${s.cachedToolCount} 工具 (e:${s.eagerToolCount}/l:${s.lazyToolCount})`
        : s.disabled
          ? '已停用'
          : '无本地缓存 (unverified)',
      s.disabled ? '-' : `${s.estimatedTokens}`
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '状态', maxWidth: 24 },
          { label: 'Server', maxWidth: 20 },
          { label: '来源', maxWidth: 20 },
          { label: '传输', maxWidth: 16 },
          { label: '工具缓存', maxWidth: 26 },
          { label: '估算 Tok', alignRight: true, maxWidth: 10 }
        ],
        mcpRows
      )
    );
  }
  lines.push('');

  // 3. G08 子代理工具名校验
  lines.push(`三、自定义子代理工具名校验（G08 运行时挂起风险） ${formatStatusBadge(bd.subagents?.status || STATUS.OK)}`);
  if (Array.isArray(cust.subagents) && cust.subagents.length > 0) {
    const agRows = cust.subagents.map(ag => [
      formatStatusBadge(ag.status),
      ag.name,
      ag.hasToolsField ? `${ag.declaredTools.length} 个` : '默认只读',
      ag.g08Issues.length > 0
        ? ag.g08Issues
            .map(i => (i.suggestedTool ? `${i.tool}->${i.suggestedTool}` : i.tool))
            .join(', ')
        : '全部通过',
      ag.displayPath
    ]);
    lines.push(
      renderTerminalTable(
        [
          { label: '状态', maxWidth: 24 },
          { label: '子代理名称', maxWidth: 20 },
          { label: '声明工具', maxWidth: 10 },
          { label: 'G08 异常工具', maxWidth: 34 },
          { label: '配置路径', maxWidth: 42 }
        ],
        agRows
      )
    );
  } else {
    lines.push('   未发现自定义子代理配置文件（agents/*.md）。');
  }
  lines.push('');

  // 4. 宿主未确认项（诚实声明）
  lines.push(`四、宿主内部未确认边界（诚实标注，绝不假装已确认） ${formatStatusBadge(STATUS.UNVERIFIED)}`);
  for (const hv of r.hostVerification?.items || []) {
    lines.push(`   - [${hv.label}] ${hv.reason}`);
  }

  // 5. 优先处理建议
  if (Array.isArray(r.findings) && r.findings.length > 0) {
    lines.push('');
    lines.push(`五、优先诊断条目（共 ${r.findings.length} 项）`);
    for (const f of r.findings.slice(0, 15)) {
      lines.push(`   ${f.id} ${formatStatusBadge(f.status)} ${f.title}`);
      lines.push(`        详情: ${f.detail}`);
      if (f.suggestion) lines.push(`        建议: ${f.suggestion}`);
    }
    if (r.findings.length > 15) {
      lines.push(`   ... 其余 ${r.findings.length - 15} 项请使用 --json 查看完整结构化报告`);
    }
  }

  return lines.join('\n');
}

module.exports = {
  SCHEMA_VERSION,
  STATUS,
  STATUS_LABELS_ZH,
  THRESHOLDS,
  KNOWN_NATIVE_TOOLS,
  LEGACY_IDE_TOOL_ALIASES,
  FOREIGN_TOOL_ALIASES,
  measureTextStats,
  parseJsonc,
  parseYamlFrontmatter,
  validateSubagentToolsG08,
  resolveConfigHealthPaths,
  sanitizeConfigHealthRendererOptions,
  runConfigHealthCheck,
  runConfigHealthCheckAsync,
  formatConfigHealthReport,
  getTerminalDisplayWidth
};
