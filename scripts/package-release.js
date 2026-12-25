'use strict';
require('./check-release-manifest');
/**
 * Cross-Platform Release Packager for Antigravity Context & Token Viewer (Pure Node.js Engine)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { crc32, deflateRawSync } = require('zlib');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const outDirArgIdx = process.argv.indexOf('--out-dir');
const DIST_DIR = outDirArgIdx !== -1 && process.argv[outDirArgIdx + 1]
  ? path.resolve(process.argv[outDirArgIdx + 1])
  : (process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT_DIR, 'dist', 'release'));

const COMMON_FILES = [
  'cli.js',
  'install.js',
  'restore.js',
  'live-host.js',
  'host-recovery.js',
  'local-api.js',
  'meter-main.js',
  'meter-core.js',
  'meter-renderer.js',
  'meter-collector.js',
  'meter-storage.js',
  'meter-rehydrate.js',
  'meter-config-health.js',
  'meter-pdf-guard.js',
  'autostart.js',
  'macos-binary-utils.js',
  'asar-engine.js',
  'modules-config.js',
  'modular-installer.js',
  'rehydrate/README.md',
  'rehydrate/rehydrate_after_compact.py',
  'scripts/pdf_slice_guard.py',
  'setup-windows.ps1',
  'setup-mac.sh',
  'package.json',
  'README.md',
  'AGENTS.md',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE'
];

const PLATFORMS = [
  { name: 'windows_amd64', scripts: ['install.bat', 'uninstall.bat'] },
  { name: 'windows_arm64', scripts: ['install.bat', 'uninstall.bat'] },
  { name: 'darwin_amd64', scripts: ['install.sh', 'uninstall.sh'] },
  { name: 'darwin_arm64', scripts: ['install.sh', 'uninstall.sh'] },
  { name: 'linux_amd64', scripts: ['install.sh', 'uninstall.sh'] },
  { name: 'linux_arm64', scripts: ['install.sh', 'uninstall.sh'] }
];

function getVersion() {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  return pkg.version || '0.9.3';
}

function createReleaseZip(fileList) {
  const localChunks = [];
  const centralChunks = [];
  let localOffset = 0;
  const dosDate = ((2020 - 1980) << 9) | (1 << 5) | 1;

  for (const relative of fileList) {
    const file = path.join(ROOT_DIR, relative);
    if (!fs.existsSync(file)) throw new Error(`缺少必需的发布文件: ${relative}`);
    let raw = fs.readFileSync(file);
    const lf = raw.toString('utf8').replace(/\r\n/g, '\n');
    raw = Buffer.from(relative.endsWith('.bat') ? lf.replace(/\n/g, '\r\n') : lf);
    const name = Buffer.from(relative, 'utf8');
    const packed = deflateRawSync(raw, { level: 6 });
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0);
    fields.writeUInt16LE(0x0800, 2);
    fields.writeUInt16LE(8, 4);
    fields.writeUInt16LE(dosDate, 8);
    fields.writeUInt32LE(crc32(raw), 10);
    fields.writeUInt32LE(packed.length, 14);
    fields.writeUInt32LE(raw.length, 18);
    fields.writeUInt16LE(name.length, 22);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    fields.copy(local, 4);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(0x0314, 4);
    fields.copy(central, 6);
    const mode = relative.endsWith('.sh') ? 0o100755 : 0o100644;
    central.writeUInt32LE(mode * 65536, 38);
    central.writeUInt32LE(localOffset, 42);
    localChunks.push(local, name, packed);
    centralChunks.push(central, name);
    localOffset += local.length + name.length + packed.length;
  }

  const centralSize = centralChunks.reduce((size, chunk) => size + chunk.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(fileList.length, 8);
  end.writeUInt16LE(fileList.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localChunks, ...centralChunks, end]);
}

function packagePlatform(plat, version, options = {}) {
  const platName = plat.name;
  const targetDistDir = options.distDir ? path.resolve(options.distDir) : DIST_DIR;
  const zipFilename = `antigravity-context-viewer_${version}_${platName}.zip`;
  const zipPath = path.join(targetDistDir, zipFilename);

  fs.mkdirSync(targetDistDir, { recursive: true });
  const archive = createReleaseZip([...COMMON_FILES, ...plat.scripts].sort());
  fs.writeFileSync(zipPath, archive);
  const sz = archive.length;
  const sha = crypto.createHash('sha256').update(archive).digest('hex');
  console.log(`[Packaging] Packaged ${zipFilename} (${sz} bytes) - SHA-256: ${sha.slice(0, 16)}...`);
  return { name: zipFilename, path: zipPath, sha256: sha, size: sz };
}

function main(options = {}) {
  const targetDistDir = options.distDir ? path.resolve(options.distDir) : DIST_DIR;

  if (!options.skipBuild) {
    console.log('[Packaging] Building latest meter-renderer.js from src/renderer/...');
    execFileSync('node', [path.join(ROOT_DIR, 'scripts', 'build-renderer.js')], { stdio: 'inherit' });
  }

  const version = getVersion();
  fs.mkdirSync(targetDistDir, { recursive: true });

  const results = [];
  const builtBySignature = new Map();
  for (const plat of PLATFORMS) {
    const signature = JSON.stringify({
      version,
      files: [...COMMON_FILES, ...plat.scripts].slice().sort()
    });
    const cached = builtBySignature.get(signature);
    if (cached) {
      const zipFilename = `antigravity-context-viewer_${version}_${plat.name}.zip`;
      const zipPath = path.join(targetDistDir, zipFilename);
      fs.copyFileSync(cached.path, zipPath);
      const reused = {
        name: zipFilename,
        path: zipPath,
        sha256: cached.sha256,
        size: cached.size,
        reusedFrom: cached.name
      };
      console.log(`[Packaging] 复用同载荷资产 ${zipFilename} (${reused.size} 字节) - SHA-256: ${reused.sha256.slice(0, 16)}...`);
      results.push(reused);
      continue;
    }
    const r = packagePlatform(plat, version, { distDir: targetDistDir });
    builtBySignature.set(signature, r);
    results.push(r);
  }

  const checksumLines = results.map(r => `${r.sha256}  ${r.name}`).join('\n') + '\n';
  const checksumFile = path.join(targetDistDir, 'checksums.txt');
  fs.writeFileSync(checksumFile, checksumLines, 'utf8');
  console.log(`[Packaging] 已生成 checksums.txt (共 ${results.length} 个资产包)`);
  return results;
}

if (require.main === module) {
  main();
}

module.exports = { main, packagePlatform };
