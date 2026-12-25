'use strict';
/**
 * Antigravity 模块配置中心 (modules-config.js)
 * 仅保留核心 ContextMeter 与暂缓评估的 Rehydrate 配置、文件锁与磁盘 ASAR 核验。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getStateDir } = require('./asar-engine');
const { safeWriteJsonSync } = require('./meter-storage');

const SCHEMA_VERSION = '0.9.3';
const FALLBACK_PROJECT_VERSION = '0.9.3';
const FALLBACK_DISPLAY_VERSION = '0.9.3';

function resolveProjectVersion() {
  for (const pkgPath of [
    path.join(__dirname, 'package.json'),
    path.join(__dirname, '..', 'package.json')
  ]) {
    try {
      if (fs.existsSync(pkgPath)) {
        const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        if (
          parsed &&
          parsed.name === 'antigravity-context-viewer' &&
          typeof parsed.version === 'string' &&
          parsed.version.trim()
        ) {
          return parsed.version.trim();
        }
      }
    } catch { }
  }
  return FALLBACK_PROJECT_VERSION;
}

function resolveDisplayVersion() {
  for (const pkgPath of [
    path.join(__dirname, 'package.json'),
    path.join(__dirname, '..', 'package.json')
  ]) {
    try {
      if (fs.existsSync(pkgPath)) {
        const parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        if (
          parsed &&
          parsed.name === 'antigravity-context-viewer' &&
          typeof parsed.displayVersion === 'string' &&
          parsed.displayVersion.trim()
        ) {
          return parsed.displayVersion.trim();
        }
      }
    } catch { }
  }
  return FALLBACK_DISPLAY_VERSION;
}

const PROJECT_VERSION = resolveProjectVersion();
const DISPLAY_VERSION = resolveDisplayVersion();

const DEFAULT_CONFIG = {
  schemaVersion: SCHEMA_VERSION,
  modules: {
    meter: {
      enabled: true
    },
    rehydrate: {
      enabled: false,
      mode: 'structured',
      managed: false,
      baselineCaptured: false,
      hadPreexistingHook: false,
      preexistingHook: null,
      hadPreexistingScript: false,
      preexistingScriptBackupPath: null,
      lastUpdated: null
    }
  }
};

function resolveModulesStateDir(options = {}) {
  if (options && typeof options.stateDir === 'string' && options.stateDir.trim()) {
    return path.resolve(options.stateDir.trim());
  }
  return getStateDir();
}

function getModulesConfigPath(options = {}) {
  return path.join(resolveModulesStateDir(options), 'modules.json');
}

function isPlainObject(val) {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

function validateModulesSchema(parsed) {
  if (!isPlainObject(parsed)) return { ok: false, error: '配置文件根节点必须是 JSON 对象' };
  if (!isPlainObject(parsed.modules)) return { ok: false, error: '配置文件缺少有效的 modules 对象' };
  const mods = parsed.modules;
  for (const key of ['meter', 'rehydrate']) {
    if (mods[key] !== undefined && !isPlainObject(mods[key])) {
      return { ok: false, error: `配置文件中 modules.${key} 字段格式非法` };
    }
  }
  if (mods.rehydrate && mods.rehydrate.enabled !== undefined && typeof mods.rehydrate.enabled !== 'boolean') {
    return { ok: false, error: '配置文件中 modules.rehydrate.enabled 必须为布尔值' };
  }
  if (mods.rehydrate && mods.rehydrate.mode !== undefined && !['structured', 'legacy'].includes(mods.rehydrate.mode)) {
    return { ok: false, error: '配置文件中 modules.rehydrate.mode 必须为 structured 或 legacy' };
  }
  return { ok: true };
}

function attachConfigCorruptionMeta(target, cfgPath, errorMsg) {
  Object.defineProperties(target, {
    __configCorrupted: { value: true, enumerable: false, configurable: true },
    __configError: { value: errorMsg, enumerable: false, configurable: true },
    __corruptedConfigPath: { value: cfgPath, enumerable: false, configurable: true }
  });
  return target;
}

function loadModulesConfig(options = {}) {
  const cfgPath = getModulesConfigPath(options);
  const current = JSON.parse(JSON.stringify(DEFAULT_CONFIG));

  if (fs.existsSync(cfgPath)) {
    try {
      const rawText = fs.readFileSync(cfgPath, 'utf8');
      if (!rawText || !rawText.trim()) {
        return attachConfigCorruptionMeta(current, cfgPath, '配置文件为空，已保持模块默认状态并保留原文件');
      }
      const parsed = JSON.parse(rawText);
      const schemaCheck = validateModulesSchema(parsed);
      if (!schemaCheck.ok) {
        return attachConfigCorruptionMeta(current, cfgPath, `${schemaCheck.error}，已保持默认状态并保留原文件`);
      }
      current.modules.meter = Object.assign({}, DEFAULT_CONFIG.modules.meter, parsed.modules.meter || {});
      current.modules.rehydrate = Object.assign({}, DEFAULT_CONFIG.modules.rehydrate, parsed.modules.rehydrate || {});
      return current;
    } catch (e) {
      return attachConfigCorruptionMeta(
        current,
        cfgPath,
        `配置文件解析失败 (${e?.message || 'JSON 语法错误'})，已保持默认状态并保留原文件`
      );
    }
  }

  saveModulesConfig(current, options);
  return current;
}

function saveModulesConfig(cfg, options = {}) {
  const cfgPath = getModulesConfigPath(options);
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  if (fs.existsSync(cfgPath)) {
    try {
      const existingRaw = fs.readFileSync(cfgPath, 'utf8');
      const parsed = existingRaw && existingRaw.trim() ? JSON.parse(existingRaw) : null;
      if (!parsed || !validateModulesSchema(parsed).ok) {
        fs.copyFileSync(cfgPath, `${cfgPath}.corrupt.${Date.now()}.bak`);
      }
    } catch {
      try { fs.copyFileSync(cfgPath, `${cfgPath}.corrupt.${Date.now()}.bak`); } catch { }
    }
  }
  const res = safeWriteJsonSync(cfgPath, cfg, {
    validate: (data) => isPlainObject(data) && validateModulesSchema(data).ok
  });
  if (!res.ok) {
    throw new Error(`保存模块配置失败 (${res.phase || 'write'}): ${res.error || '未知错误'}`);
  }
}

function acquireFileLock(targetPath, timeoutMs = 6000) {
  const lockFile = targetPath + '.lock';
  const start = Date.now();
  while (true) {
    try {
      const fd = fs.openSync(lockFile, 'wx');
      fs.writeSync(fd, String(process.pid));
      fs.closeSync(fd);
      return {
        lockFile,
        release: () => {
          try { fs.unlinkSync(lockFile); } catch { }
        }
      };
    } catch (e) {
      if (Date.now() - start >= timeoutMs) {
        throw new Error(`获取目标文件互斥锁超时 (${lockFile})：当前有其他安装或卸载任务正在操作该目标。`);
      }
      try {
        const pid = parseInt(fs.readFileSync(lockFile, 'utf8'), 10);
        if (pid && !isNaN(pid)) {
          let running = true;
          try { process.kill(pid, 0); } catch { running = false; }
          if (!running) {
            fs.unlinkSync(lockFile);
            continue;
          }
        }
      } catch { }
      const endWait = Date.now() + 50;
      while (Date.now() < endWait) { }
    }
  }
}

const diskModulesCache = new Map();

function invalidateDiskModulesCache(customPath = null) {
  if (!customPath) {
    diskModulesCache.clear();
    return;
  }
  diskModulesCache.delete(path.resolve(String(customPath)));
}

function inspectDiskModules(customPath = null, options = {}) {
  const { findAsarPath, builtinAsar, loadAsarEngine, getRawFs } = require('./asar-engine');
  const { TAGS } = require('./modular-installer');
  const rawFs = typeof getRawFs === 'function' ? getRawFs() : fs;
  let asarPath = null;
  try { asarPath = findAsarPath(customPath); } catch { }
  if ((!asarPath || !rawFs.existsSync(asarPath)) && !customPath) {
    try {
      const manifestPath = path.join(resolveModulesStateDir(options), 'installation.json');
      if (rawFs.existsSync(manifestPath)) {
        const m = JSON.parse(rawFs.readFileSync(manifestPath, 'utf8'));
        const recPath = m && (m.installed || m.targetPath);
        if (typeof recPath === 'string' && recPath.trim() && rawFs.existsSync(recPath.trim())) {
          asarPath = recPath.trim();
        }
      }
    } catch { }
  }
  if (!asarPath || !rawFs.existsSync(asarPath)) {
    return {
      found: false,
      asarPath: null,
      meter: false,
      meterReady: false
    };
  }

  const useCache = !options._asar && !options._builtinAsar && options.forceRefresh !== true;
  const cacheKey = path.resolve(asarPath);
  let statSig = null;
  if (useCache) {
    try {
      const st = rawFs.statSync(asarPath);
      statSig = `${st.size}:${st.mtimeMs}`;
      const hit = diskModulesCache.get(cacheKey);
      if (hit && hit.statSig === statSig) {
        return { ...hit.result };
      }
    } catch { }
  }

  let utilsStr = '';
  let preloadStr = '';
  let entries = [];
  try {
    const asar = options._asar || loadAsarEngine();
    const primaryAsar = options._builtinAsar || builtinAsar;
    try { utilsStr = primaryAsar.extractFile(asarPath, 'dist/utils.js').toString('utf8'); }
    catch { utilsStr = asar.extractFile(asarPath, 'dist/utils.js').toString('utf8'); }
    try { preloadStr = primaryAsar.extractFile(asarPath, 'dist/preload.js').toString('utf8'); }
    catch { preloadStr = asar.extractFile(asarPath, 'dist/preload.js').toString('utf8'); }
    try { entries = primaryAsar.listPackage(asarPath); }
    catch { entries = asar.listPackage(asarPath); }
  } catch (e) {
    return {
      found: false,
      asarPath,
      meter: false,
      meterReady: false,
      meterReason: '读取或解构 ASAR 归档异常: ' + e.message
    };
  }

  const normalizedEntries = new Set(
    (Array.isArray(entries) ? entries : []).map(item => {
      const clean = String(item || '').replace(/\\/g, '/').replace(/^\/+/, '');
      return clean ? '/' + clean : '';
    }).filter(Boolean)
  );

  const meterInjected = utilsStr.includes(TAGS.METER_UTILS_START) || utilsStr.includes('installContextMeter');
  const meterPreload = preloadStr.includes(TAGS.METER_PRELOAD_START) || preloadStr.includes('contextMeterAPI');
  const meterFilesOk = normalizedEntries.has('/dist/meter-main.js') && normalizedEntries.has('/dist/meter-core.js');
  const meterReady = meterInjected && meterPreload && meterFilesOk;

  const result = {
    found: true,
    asarPath,
    meter: meterInjected,
    meterReady
  };
  if (useCache && statSig) {
    diskModulesCache.set(cacheKey, { statSig, result });
  }
  return result;
}

function getHostCoreBuildId(baseDir = null) {
  try {
    const root = baseDir || __dirname;
    const h = crypto.createHash('sha256');
    for (const f of [
      'cli.js', 'install.js', 'restore.js', 'live-host.js', 'host-recovery.js',
      'local-api.js', 'meter-collector.js', 'meter-storage.js', 'meter-rehydrate.js',
      'macos-binary-utils.js', 'modules-config.js', 'asar-engine.js', 'package.json'
    ]) {
      const p = path.join(root, f);
      if (fs.existsSync(p)) h.update(f + ':').update(fs.readFileSync(p));
    }
    return h.digest('hex').slice(0, 12);
  } catch {
    return null;
  }
}

module.exports = {
  SCHEMA_VERSION,
  PROJECT_VERSION,
  DISPLAY_VERSION,
  DEFAULT_CONFIG,
  getModulesConfigPath,
  loadModulesConfig,
  saveModulesConfig,
  acquireFileLock,
  inspectDiskModules,
  invalidateDiskModulesCache,
  getHostCoreBuildId
};
