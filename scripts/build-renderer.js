'use strict';
/**
 * 零依赖纯 Node.js 渲染层构建脚本 (build-renderer.js)
 * 将精简后的 src/renderer/ 模块合成为根目录 meter-renderer.js。
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'src', 'renderer');
const targetFile = path.join(rootDir, 'meter-renderer.js');

const TRUNCATION_PATTERN = /truncated for diff preview/i;

function assertNoTruncationMarker(filePath, content) {
  const match = TRUNCATION_PATTERN.exec(content);
  if (!match) return;
  const idx = match.index;
  const prefix = content.slice(0, idx);
  const lines = prefix.split(/\r?\n/);
  const lineNum = lines.length;
  const colNum = lines[lines.length - 1].length + 1;
  const err = new Error(
    `[构建中止] 检测到源码截断标记 (truncated for diff preview): ${filePath}:${lineNum}:${colNum}。`
  );
  err.code = 'ERR_SOURCE_TRUNCATED';
  err.filePath = filePath;
  err.line = lineNum;
  err.column = colNum;
  throw err;
}

function readVerifiedRendererSource(dir, fileName) {
  const fullPath = path.join(dir, fileName);
  const raw = fs.readFileSync(fullPath, 'utf8');
  assertNoTruncationMarker(fullPath, raw);
  return raw.replace(/\r\n/g, '\n');
}

function buildRenderer(options = {}) {
  const effRootDir = options.rootDir ? path.resolve(options.rootDir) : rootDir;
  const effSrcDir = options.srcDir ? path.resolve(options.srcDir) : path.join(effRootDir, 'src', 'renderer');
  const effTargetFile = options.targetFile ? path.resolve(options.targetFile) : path.join(effRootDir, 'meter-renderer.js');

  const pkg = JSON.parse(fs.readFileSync(path.join(effRootDir, 'package.json'), 'utf8'));
  const meterVersion = pkg.version || '0.9.3';
  const rawDisplay = typeof pkg.displayVersion === 'string' ? pkg.displayVersion.trim() : '';
  const displayVersion = rawDisplay || `v${meterVersion}`;

  const styles = readVerifiedRendererSource(effSrcDir, 'styles.css').trim();
  let template = readVerifiedRendererSource(effSrcDir, 'template.html').trim();
  template = template.replace(/(<span id="v"[^>]*>)[^<]*(<\/span>)/g, `$1${displayVersion}$2`);
  template = template.replace(/(<span id="v-tokens"[^>]*>)[^<]*(<\/span>)/g, `$1${displayVersion}$2`);
  template = template.replace(/<span id="up-pop-ver"[^>]*>[^<]*<\/span>/g, `<span id="up-pop-ver" class="key-pill pill-good" style="font-size:10px">${displayVersion}</span>`);

  const i18n = readVerifiedRendererSource(effSrcDir, 'i18n.js').trim();
  const theme = readVerifiedRendererSource(effSrcDir, 'theme.js').trim();
  const heatmap = readVerifiedRendererSource(effSrcDir, 'heatmap.js').trim();
  const scrollMemory = fs.existsSync(path.join(effSrcDir, 'scroll-memory.js'))
    ? readVerifiedRendererSource(effSrcDir, 'scroll-memory.js').trim()
    : '';
  let mainTemplate = readVerifiedRendererSource(effSrcDir, 'main.js');
  if (!mainTemplate.trim()) throw new Error('Renderer entry point is empty: ' + path.join(effSrcDir, 'main.js'));

  const effAntigravitySvgPath = path.join(effSrcDir, 'assets', 'antigravity-color.svg');
  const antigravitySvgPath = fs.existsSync(effAntigravitySvgPath) ? effAntigravitySvgPath : path.join(srcDir, 'assets', 'antigravity-color.svg');
  let antigravitySvgDataUri = '';
  if (fs.existsSync(antigravitySvgPath)) {
    const antigravitySvgRaw = fs.readFileSync(antigravitySvgPath, 'utf8').trim();
    assertNoTruncationMarker(antigravitySvgPath, antigravitySvgRaw);
    if (!/^<svg[\s>]/i.test(antigravitySvgRaw) || /<script\b|on[a-z]+\s*=|javascript:/i.test(antigravitySvgRaw)) {
      throw new Error(`[构建中止] Antigravity 静态 SVG 资源校验失败: ${antigravitySvgPath}`);
    }
    antigravitySvgDataUri = 'data:image/svg+xml;utf8,' + encodeURIComponent(antigravitySvgRaw);
  }

  const versionConst = `  const METER_VERSION = '${meterVersion}';\n`;
  if (mainTemplate.includes('const METER_VERSION =')) {
    mainTemplate = mainTemplate.replace(/const METER_VERSION = '[^']*';/, `const METER_VERSION = '${meterVersion}';`);
  } else {
    mainTemplate = mainTemplate.replace(/\(function \(\) \{/, `(function () {\n${versionConst}`);
  }
  if (mainTemplate.includes('const METER_DISPLAY_VERSION =')) {
    mainTemplate = mainTemplate.replace(/const METER_DISPLAY_VERSION = '[^']*';/, `const METER_DISPLAY_VERSION = '${displayVersion}';`);
  } else {
    mainTemplate = mainTemplate.replace(/const METER_VERSION = '[^']*';/, m => `${m}\n  const METER_DISPLAY_VERSION = '${displayVersion}';`);
  }

  const domString = `  shadow.innerHTML = \`<style>\n    ${styles.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\${/g, '\\${')}\n  </style>\n\n  ${template.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\${/g, '\\${')}\`;`;

  let output = mainTemplate
    .replace('  /* @INSERT_STYLES_AND_TEMPLATE */', () => domString)
    .replace('  /* @INSERT_I18N_MODULE */', () => i18n)
    .replace('  /* @INSERT_THEME_MODULE */', () => theme)
    .replace('  /* @INSERT_SCROLL_MEMORY_MODULE */', () => scrollMemory)
    .replace('  /* @INSERT_HEATMAP_MODULE */', () => heatmap)
    .replace('__AG_ANTIGRAVITY_COLOR_SVG_DATA_URI__', () => antigravitySvgDataUri);

  const buildId = require('node:crypto').createHash('sha256').update(output).digest('hex').slice(0, 16);
  output = output.replace('__AG_RENDER_BUILD_ID__', buildId);
  fs.writeFileSync(effTargetFile, output, 'utf8');
  console.log(`[构建成功] 渲染层构建完成: ${effTargetFile} (v${meterVersion}, ${Buffer.byteLength(output, 'utf8')} 字节)`);
}

if (require.main === module) {
  buildRenderer();
}

module.exports = { buildRenderer, assertNoTruncationMarker };
