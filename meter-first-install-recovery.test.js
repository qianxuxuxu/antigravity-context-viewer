'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const core = require('./meter-core');
const { builtinAsar } = require('./asar-engine');
const { install } = require('./install');
const {
  DEFAULT_CONFIG,
  loadModulesConfig,
  saveModulesConfig,
  inspectDiskModules,
  invalidateDiskModulesCache
} = require('./modules-config');
const {
  inspectHostRecoveryState,
  backupHostAsarByVersion,
  recoverHostInstallation
} = require('./host-recovery');
const { getPluginSettings, savePluginSettings } = require('./meter-collector');

const SAMPLE_V234_UTILS = `"use strict";
exports.loadHubWindowUrl = loadHubWindowUrl;
async function loadHubWindowUrl(win, targetUrl, options) {
    await win.loadURL(targetUrl);
}
function setupNodeWrapper(env) {
    return env;
}
function createWindow(url, storageManager, options) {
    const windowOptions = {
        titleBarStyle: 'hidden',
    };
    const skipBootstrapMint = Boolean(options?.partition || options?.navigationPolicy);
    void loadHubWindowUrl(win, url, { skipBootstrapMint });
    return win;
}
`;

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

async function createHostAsarFixture(dir, version, utilsSource = SAMPLE_V234_UTILS, filename = 'app.asar') {
  const src = path.join(dir, `src-${version}-${Math.random().toString(36).slice(2, 8)}`);
  fs.mkdirSync(path.join(src, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(src, 'package.json'), JSON.stringify({ name: 'antigravity', version }), 'utf8');
  fs.writeFileSync(path.join(src, 'dist', 'utils.js'), utilsSource, 'utf8');
  fs.writeFileSync(path.join(src, 'dist', 'preload.js'), '"use strict";\nconst electron_1 = require("electron");\n', 'utf8');
  const out = path.join(dir, filename);
  await builtinAsar.createPackage(src, out);
  fs.rmSync(src, { recursive: true, force: true });
  return out;
}

function createRendererLangHarness(opts = {}) {
  const source = fs.readFileSync(path.join(__dirname, 'meter-renderer.js'), 'utf8');
  const elements = new Map();
  const docElements = new Map();
  const listeners = new Map();
  const storageMap = new Map(Object.entries(opts.localStorageInit || {}));

  const element = () => {
    const attrs = new Map();
    const props = new Map();
    const el = {
      style: {
        display: '',
        opacity: '',
        setProperty(k, v) { props.set(k, v); },
        removeProperty(k) { props.delete(k); },
        getPropertyValue(k) { return props.get(k) || ''; }
      },
      children: [],
      hidden: false,
      textContent: '',
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); if (v) docElements.set(String(v), el); },
      get className() { return attrs.get('class') || ''; },
      set className(v) { attrs.set('class', String(v || '')); },
      classList: {
        add(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(Boolean);
          if (!cur.includes(c)) cur.push(c);
          attrs.set('class', cur.join(' '));
        },
        remove(c) {
          const cur = (attrs.get('class') || '').split(/\s+/).filter(x => x && x !== c);
          attrs.set('class', cur.join(' '));
        },
        contains(c) {
          return (attrs.get('class') || '').split(/\s+/).includes(c);
        }
      },
      addEventListener(type, fn) {
        if (!listeners.has(el)) listeners.set(el, new Map());
        listeners.get(el).set(type, fn);
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id' && v) docElements.set(String(v), el);
      },
      getAttribute(k) { return attrs.get(k) ?? null; },
      removeAttribute(k) { attrs.delete(k); },
      remove() {},
      appendChild(x) { if (x) this.children.push(x); },
      querySelectorAll() { return []; },
      replaceChildren() { this.children = []; },
      click() { listeners.get(el)?.get('click')?.(); },
      getBoundingClientRect() { return { left: 100, top: 100, width: 10, height: 10, right: 110, bottom: 110 }; },
      trigger(type, ev = {}) { listeners.get(el)?.get(type)?.(ev); }
    };
    return el;
  };

  const host = element();
  host.attachShadow = () => ({
    set innerHTML(_v) {},
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
    querySelectorAll() { return []; }
  });

  const localStorage = {
    getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
    setItem(k, v) { storageMap.set(k, String(v)); },
    removeItem(k) { storageMap.delete(k); }
  };

  let first = true;
  const scans = [];
  const winObj = {
    __APP_CONFIG__: { csrfToken: 'test' },
    ...(opts.chineseConfig !== undefined ? { __AGY_CHINESE_CONFIG__: opts.chineseConfig } : {}),
    ...(opts.i18nConfig !== undefined ? { __AGY_I18N_CONFIG__: opts.i18nConfig } : {}),
    ...(opts.settingsBoot !== undefined ? { __AGContextMeterSettings: opts.settingsBoot } : {}),
    contextMeterAPI: {
      scan: (id) => new Promise(resolve => scans.push({ id, resolve })),
      getSettings: async () => (opts.settingsRes || { ok: true, panelLanguage: 'zh-CN', panelLanguageExplicit: false, uiPreferences: {} }),
      saveSettings: async (payload) => {
        if (typeof opts.onSaveSettings === 'function') opts.onSaveSettings(payload);
        return { ok: true, ...payload };
      },
      modules: async () => (opts.modulesRes || {
        ok: true,
        data: { modules: { meter: { enabled: true }, chinese: { enabled: false, language: 'en' }, proxy: { enabled: false } } },
        disk: { meter: true, meterReady: true, chinese: true, chineseReady: true, proxy: true, proxyReady: true },
        runtime: { chineseActive: Boolean(opts.chineseConfig?.enabled) }
      })
    }
  };

  const sandbox = {
    location: { protocol: 'https:', hostname: '127.0.0.1', pathname: '/c/11111111-1111-1111-1111-111111111111' },
    localStorage,
    document: {
      createElement: () => { if (first) { first = false; return host; } return element(); },
      getElementById: id => docElements.get(id) || null,
      documentElement: {
        lang: opts.docLang || '',
        getAttribute(k) { return k === 'lang' ? (opts.docLang || '') : null; },
        appendChild() {}
      },
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
      hidden: false
    },
    window: winObj,
    __AGContextMeterCore: core,
    AbortController,
    Date,
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    fetch: () => new Promise(() => {})
  };
  if (opts.chineseConfig !== undefined) sandbox.__AGY_CHINESE_CONFIG__ = opts.chineseConfig;
  if (opts.i18nConfig !== undefined) sandbox.__AGY_I18N_CONFIG__ = opts.i18nConfig;
  if (opts.settingsBoot !== undefined) sandbox.__AGContextMeterSettings = opts.settingsBoot;

  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  const flush = () => new Promise(resolve => setImmediate(resolve));
  return { sandbox, elements, scans, storageMap, flush, api: sandbox.__AGContextMeter };
}

test('需求三-1: 首次全新安装仅开启核心监控，可选压缩恢复默认关闭', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-first-install-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const stateDir1 = path.join(root, 'state-isolated');
  const firstCfg = loadModulesConfig({ stateDir: stateDir1 });
  assert.equal(firstCfg.modules.meter.enabled, true, '核心上下文监控应默认开启');
  assert.equal(firstCfg.modules.rehydrate.enabled, false, '首次安装防有损压缩必须默认关闭');
  assert.equal(firstCfg.modules.chinese, undefined, '已永久移除客户端汉化模块配置');
  assert.equal(firstCfg.modules.proxy, undefined, '已移除免 TUN 代理模块配置');
});

test('需求三-2: template 复选框默认未勾选，面板语言自动跟随英文/中文宿主并优先用户显式选择', async () => {
  const html = fs.readFileSync(path.join(__dirname, 'src', 'renderer', 'template.html'), 'utf8');
  for (const id of ['chk-show-turn-footer-stats', 'chk-scroll-position-memory', 'check-auto-update', 'check-allow-beta-updates']) {
    const tagMatch = html.match(new RegExp(`<input[^>]*id=["']${id}["'][^>]*>`, 'i'));
    assert.ok(tagMatch, `template.html 缺少元素 #${id}`);
    assert.equal(/\bchecked\b/i.test(tagMatch[0]), false, `首次安装可选开关 #${id} 不得带默认 checked 属性`);
  }

  // 场景 A: 英文宿主 + 用户从未手动选择面板语言 -> 首帧与 restoreSettings 后均保持英文
  const hEn = createRendererLangHarness({
    docLang: 'en',
    settingsRes: { ok: true, panelLanguage: 'zh-CN', panelLanguageExplicit: false, uiPreferences: {} }
  });
  assert.equal(hEn.api.getPanelLanguage(), 'en', '英文宿主冷启动首帧必须跟随为 English');
  await hEn.api.restoreSettingsForTest();
  await hEn.flush();
  assert.equal(hEn.api.getPanelLanguage(), 'en', '未显式保存 panelLanguage 时不得被后端默认兼容值拉回 zh-CN');
  hEn.api.dispose();

  // 场景 B: 中文原生宿主 -> 面板自动跟随为简体中文
  const hZh = createRendererLangHarness({
    docLang: 'zh-CN',
    settingsRes: { ok: true, panelLanguage: 'zh-CN', panelLanguageExplicit: false, uiPreferences: {} }
  });
  assert.equal(hZh.api.getPanelLanguage(), 'zh-CN', '中文宿主面板应自动跟随为 zh-CN');
  await hZh.api.restoreSettingsForTest();
  await hZh.flush();
  assert.equal(hZh.api.getPanelLanguage(), 'zh-CN');
  hZh.api.dispose();

  // 场景 C: 用户在英文宿主手动切换为 zh-CN 并持久化 -> 重启即使宿主仍为英文，始终优先用户个人设定
  const savedPayloads = [];
  const hUser = createRendererLangHarness({
    docLang: 'en',
    onSaveSettings: (p) => savedPayloads.push(p)
  });
  assert.equal(hUser.api.getPanelLanguage(), 'en');
  await hUser.api.setPanelLanguage('zh-CN', { persist: true });
  await hUser.flush();
  assert.equal(hUser.api.getPanelLanguage(), 'zh-CN');
  assert.equal(hUser.storageMap.get('ag_panel_language'), 'zh-CN');
  assert.equal(savedPayloads.at(-1)?.panelLanguage, 'zh-CN');
  hUser.api.dispose();

  const hUserRestart = createRendererLangHarness({
    docLang: 'en',
    settingsRes: {
      ok: true,
      panelLanguage: 'zh-CN',
      panelLanguageExplicit: true,
      uiPreferences: { panelLanguage: 'zh-CN' }
    }
  });
  await hUserRestart.api.restoreSettingsForTest();
  await hUserRestart.flush();
  assert.equal(hUserRestart.api.getPanelLanguage(), 'zh-CN', '显式保存的个人面板语言必须优先于英文宿主信号');
  hUserRestart.api.dispose();
});

test('需求五 (ELV-105): 宿主更新覆盖自动检测、按版本备份隔离、无损恢复、写前预检拦截与 CLI recover', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-elv105-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const hostDir = path.join(root, 'host');
  const stateDir = path.join(root, 'state');
  fs.mkdirSync(hostDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });

  const clean233 = await createHostAsarFixture(root, '2.33.1', SAMPLE_V234_UTILS, 'clean-2.33.1.asar');
  const clean234 = await createHostAsarFixture(root, '2.34.0', SAMPLE_V234_UTILS, 'clean-2.34.0.asar');
  const activeAsar = path.join(hostDir, 'app.asar');
  fs.copyFileSync(clean233, activeAsar);

  // 1. 在 2.33.1 上安装
  await install({
    path: activeAsar,
    stateDir,
    noHotInject: true
  });

  // 同版本健康态 -> inspect 为 healthy，recover 返回 noop 且零改写 ASAR
  const healthyInspect = inspectHostRecoveryState({ asarPath: activeAsar, stateDir });
  assert.equal(healthyInspect.state, 'healthy');
  assert.equal(healthyInspect.needsRecovery, false);
  const noopRes = await recoverHostInstallation({ asarPath: activeAsar, stateDir, noHotInject: true });
  assert.equal(noopRes.ok, true);
  assert.equal(noopRes.action, 'noop');
  assert.equal(noopRes.changed, false);

  // 2. 模拟官方宿主自动更新：用干净 2.34.0 ASAR 覆写原文件
  fs.copyFileSync(clean234, activeAsar);
  invalidateDiskModulesCache();

  // 只读诊断必须精确报出 overwritten_by_host_update
  const overCheck = await recoverHostInstallation({ asarPath: activeAsar, stateDir, checkOnly: true });
  assert.equal(overCheck.action, 'check_only');
  assert.equal(overCheck.inspected.state, 'overwritten_by_host_update');
  assert.equal(overCheck.inspected.needsRecovery, true);
  assert.equal(overCheck.inspected.hostVersion, '2.34.0');

  // CLI --check-only --json 验证不改盘只读
  const cliCheckOut = execFileSync(process.execPath, [
    path.join(__dirname, 'cli.js'),
    'recover',
    '--path', activeAsar,
    '--state-dir', stateDir,
    '--check-only',
    '--json'
  ], { encoding: 'utf8', env: { ...process.env, AG_METER_TEST_MODE: '1' } });
  const parsedCheck = JSON.parse(cliCheckOut);
  assert.equal(parsedCheck.inspected.state, 'overwritten_by_host_update');
  assert.equal(sha256(activeAsar), sha256(clean234), 'check-only 模式不得修改 ASAR');

  // 3. 执行完整恢复 -> 备份 2.34.0 且保留 2.33.1 备份，恢复核心插件
  const recRes = await recoverHostInstallation({
    asarPath: activeAsar,
    stateDir,
    noHotInject: true
  });
  assert.equal(recRes.ok, true);
  assert.equal(recRes.action, 'recovered');
  assert.equal(recRes.changed, true);
  assert.equal(recRes.hostVersion, '2.34.0');
  assert.equal(recRes.diskAfter.meterReady, true);
  assert.ok(recRes.backupsByVersion['2.33.1']?.backup, '必须保留 2.33.1 原版备份');
  assert.ok(recRes.backupsByVersion['2.34.0']?.backup, '必须新建 2.34.0 版本隔离备份');
  assert.notEqual(recRes.backupsByVersion['2.33.1'].backup, recRes.backupsByVersion['2.34.0'].backup);
  assert.equal(sha256(recRes.backupsByVersion['2.34.0'].backup), sha256(clean234));

  // 再次 recover 必须幂等 noop
  const recAgain = await recoverHostInstallation({ asarPath: activeAsar, stateDir, noHotInject: true });
  assert.equal(recAgain.action, 'noop');
  assert.equal(recAgain.changed, false);

  // 4. 写前预检拦截：不兼容宿主入口结构 (verifyCleanStructure 失败) 绝不强写
  const badStructAsar = await createHostAsarFixture(root, '2.99.0', '"use strict"; exports.broken = () => 1;\n', 'bad-struct.asar');
  const badShaBefore = sha256(badStructAsar);
  const badStateDir = path.join(root, 'state-bad');
  fs.mkdirSync(badStateDir, { recursive: true });
  fs.writeFileSync(path.join(badStateDir, 'installation.json'), JSON.stringify({ installed: badStructAsar, version: '2.34.0' }));
  const badRec = await recoverHostInstallation({ asarPath: badStructAsar, stateDir: badStateDir, noHotInject: true });
  assert.equal(badRec.ok, false);
  assert.equal(badRec.action, 'blocked');
  assert.equal(badRec.reason, 'host_structure_unsupported');
  assert.equal(sha256(badStructAsar), badShaBefore, '结构不兼容时不得写入目标 ASAR');

  // 5. 写前预检拦截：macOS ElectronAsarIntegrity 启用时必须写前阻止并给 watch/live 指引
  const macAppResDir = path.join(root, 'Antigravity.app', 'Contents', 'Resources');
  fs.mkdirSync(macAppResDir, { recursive: true });
  fs.writeFileSync(
    path.join(root, 'Antigravity.app', 'Contents', 'Info.plist'),
    '<plist><dict><key>ElectronAsarIntegrity</key><dict><key>Resources/app.asar</key><dict><key>algorithm</key><string>SHA256</string></dict></dict></dict></plist>',
    'utf8'
  );
  const macAsar = path.join(macAppResDir, 'app.asar');
  fs.copyFileSync(clean234, macAsar);
  const macShaBefore = sha256(macAsar);
  const macStateDir = path.join(root, 'state-mac');
  fs.mkdirSync(macStateDir, { recursive: true });
  fs.writeFileSync(path.join(macStateDir, 'installation.json'), JSON.stringify({ installed: macAsar, version: '2.33.1' }));
  const macRec = await recoverHostInstallation({
    asarPath: macAsar,
    stateDir: macStateDir,
    enforceMacIntegrityCheck: true,
    _platform: 'darwin',
    noHotInject: true
  });
  assert.equal(macRec.ok, false);
  assert.equal(macRec.action, 'blocked');
  assert.equal(macRec.reason, 'macos_asar_integrity_blocked');
  assert.match(macRec.guidance, /watch|live/);
  assert.equal(sha256(macAsar), macShaBefore, 'macOS 受完整性保护时绝不强写 ASAR');
});
