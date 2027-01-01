#!/usr/bin/env node
'use strict';

/**
 * Multi-format Native Linux Packager for Linux Game Launcher v1.0
 * Targets: tarball (.tar.gz), deb (.deb), appimage (.AppImage)
 * Zero `{ shell: true }` / `execSync` calls.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const { URL } = require('url');
const { execFileSync, spawnSync } = require('child_process');

const PROJECT_DIR = path.resolve(__dirname, '..');
const PKG_JSON = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, 'package.json'), 'utf8'));
const APP_NAME = 'linux-game-launcher';
const APP_VERSION = PKG_JSON.version || '1.0.0';
const DIST_APP_DIR = path.join(PROJECT_DIR, 'dist', 'linux-game-launcher');
const PACKAGES_DIR = path.join(PROJECT_DIR, 'dist', 'packages');
const APPIMAGE_RUNTIME_URL = 'https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-x86_64';

function parseTargets(argv) {
  const rebuild = argv.includes('--rebuild');
  const tArg = argv.find(a => a.startsWith('--target='));
  const raw = tArg ? tArg.slice('--target='.length) : 'all';
  const targets = raw === 'all'
    ? ['tarball', 'deb', 'appimage']
    : raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return { targets, rebuild };
}

function getDirSizeKb(dirPath) {
  let bytes = 0;
  const walk = (p) => {
    const st = fs.lstatSync(p);
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(p)) walk(path.join(p, e));
    } else if (st.isFile()) {
      bytes += st.size;
    }
  };
  walk(dirPath);
  return Math.max(1, Math.ceil(bytes / 1024));
}

function downloadFile(rawUrl, destPath, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many redirects'));
    const parsed = new URL(rawUrl);
    const req = https.get(parsed, { headers: { 'User-Agent': 'LinuxGameLauncherPackager/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return downloadFile(new URL(res.headers.location, parsed).toString(), destPath, redirects + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} fetching ${rawUrl}`));
      }
      const out = fs.createWriteStream(destPath);
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve(destPath)));
      out.on('error', reject);
    });
    req.setTimeout(60000, () => req.destroy(new Error('Runtime download timed out')));
    req.on('error', reject);
  });
}

async function ensureAppImageRuntime() {
  const cacheDir = path.join(os.homedir(), '.cache', 'linux-game-launcher-build');
  fs.mkdirSync(cacheDir, { recursive: true });
  const rtPath = path.join(cacheDir, 'runtime-x86_64');
  if (fs.existsSync(rtPath) && fs.statSync(rtPath).size > 100000) {
    const hdr = Buffer.alloc(4);
    const fd = fs.openSync(rtPath, 'r');
    fs.readSync(fd, hdr, 0, 4, 0);
    fs.closeSync(fd);
    if (hdr.toString('hex') === '7f454c46') return rtPath;
  }
  console.log('Downloading official AppImage Type-2 x86_64 runtime...');
  await downloadFile(APPIMAGE_RUNTIME_URL, rtPath);
  const hdr = Buffer.alloc(4);
  const fd = fs.openSync(rtPath, 'r');
  fs.readSync(fd, hdr, 0, 4, 0);
  fs.closeSync(fd);
  if (hdr.toString('hex') !== '7f454c46') {
    fs.unlinkSync(rtPath);
    throw new Error('Downloaded AppImage runtime did not have valid ELF header');
  }
  fs.chmodSync(rtPath, 0o755);
  return rtPath;
}

function buildTarball() {
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-tarball-'));
  const bundleDir = path.join(stageRoot, `${APP_NAME}-${APP_VERSION}-linux-x64`);
  const outPath = path.join(PACKAGES_DIR, `${APP_NAME}-${APP_VERSION}-linux-x64.tar.gz`);
  try {
    fs.mkdirSync(path.join(bundleDir, 'dist'), { recursive: true });
    fs.cpSync(DIST_APP_DIR, path.join(bundleDir, 'dist', APP_NAME), { recursive: true });
    for (const rel of ['launch-linux-game-launcher.sh', 'install-desktop-entry.sh', 'LinuxGameLauncher.desktop.in', 'README.md', 'LICENSE']) {
      const src = path.join(PROJECT_DIR, rel);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(bundleDir, rel));
    }
    for (const dirRel of ['assets', 'src']) {
      const src = path.join(PROJECT_DIR, dirRel);
      if (fs.existsSync(src)) fs.cpSync(src, path.join(bundleDir, dirRel), { recursive: true });
    }
    fs.chmodSync(path.join(bundleDir, 'launch-linux-game-launcher.sh'), 0o755);
    fs.chmodSync(path.join(bundleDir, 'install-desktop-entry.sh'), 0o755);
    fs.mkdirSync(PACKAGES_DIR, { recursive: true });
    execFileSync('tar', ['--owner=0', '--group=0', '-czf', outPath, '-C', stageRoot, path.basename(bundleDir)], { stdio: 'inherit' });
    console.log(`✓ Built portable tarball: ${outPath}`);
    return outPath;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

function buildDeb() {
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-deb-'));
  const pkgRoot = path.join(stageRoot, 'root');
  const outPath = path.join(PACKAGES_DIR, `${APP_NAME}_${APP_VERSION}_amd64.deb`);
  try {
    const optDir = path.join(pkgRoot, 'opt', APP_NAME);
    const binDir = path.join(pkgRoot, 'usr', 'bin');
    const appsDir = path.join(pkgRoot, 'usr', 'share', 'applications');
    const iconDir = path.join(pkgRoot, 'usr', 'share', 'icons', 'hicolor', 'scalable', 'apps');
    const ctrlDir = path.join(stageRoot, 'DEBIAN');
    fs.mkdirSync(optDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
    fs.mkdirSync(appsDir, { recursive: true });
    fs.mkdirSync(iconDir, { recursive: true });
    fs.mkdirSync(ctrlDir, { recursive: true });

    fs.cpSync(DIST_APP_DIR, optDir, { recursive: true });
    const iconSrc = path.join(PROJECT_DIR, 'assets', 'linux-game-launcher.svg');
    if (fs.existsSync(iconSrc)) fs.copyFileSync(iconSrc, path.join(iconDir, `${APP_NAME}.svg`));

    const wrapper = `#!/usr/bin/env bash
set -euo pipefail
APP_DIR="/opt/${APP_NAME}"
EXTRA=()
if [[ -r /proc/sys/kernel/apparmor_restrict_unprivileged_userns ]] && [[ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null)" == "1" ]] && [[ ! -u "$APP_DIR/chrome-sandbox" ]]; then
  EXTRA+=(--no-sandbox)
fi
exec "$APP_DIR/${APP_NAME}" "\${EXTRA[@]}" "$@"
`;
    const binPath = path.join(binDir, APP_NAME);
    fs.writeFileSync(binPath, wrapper, { mode: 0o755 });

    const desktopContent = `[Desktop Entry]
Name=Linux Game Launcher
Comment=Native Linux Game Launcher with 10-foot Couch Mode & Multi-Mirror Finder
Exec=/usr/bin/${APP_NAME} %u
Icon=${APP_NAME}
Terminal=false
Type=Application
Categories=Game;Emulator;
StartupWMClass=${APP_NAME}
Actions=CouchMode;Doctor;

[Desktop Action CouchMode]
Name=Launch in Couch Mode
Exec=/usr/bin/${APP_NAME} --couch-mode

[Desktop Action Doctor]
Name=System & BIOS Readiness Doctor
Exec=/usr/bin/${APP_NAME} --doctor
`;
    fs.writeFileSync(path.join(appsDir, `${APP_NAME}.desktop`), desktopContent, 'utf8');

    const installedSize = getDirSizeKb(pkgRoot);
    const control = `Package: ${APP_NAME}
Version: ${APP_VERSION}
Section: games
Priority: optional
Architecture: amd64
Installed-Size: ${installedSize}
Maintainer: Linux Game Launcher Contributors <maintainer@users.noreply.github.com>
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libasound2 | libasound2t64, unzip, p7zip-full, curl, xdg-utils
Recommends: retroarch, libfuse2 | libfuse2t64, mesa-vulkan-drivers, steam-devices, poppler-utils, mame-tools, gamemode, mangohud
Description: Native Linux Game Launcher v1.0 with 10-foot Couch Mode
 Standalone native Linux game frontend supporting 105+ retro and modern
 systems, 10-foot Couch Mode controller UI, Multi-Mirror preservation search,
 and built-in Vanilla-System Dependency & Console BIOS Readiness Doctor.
`;
    fs.writeFileSync(path.join(ctrlDir, 'control'), control, 'utf8');
    fs.writeFileSync(path.join(stageRoot, 'debian-binary'), '2.0\n', 'utf8');

    const controlTar = path.join(stageRoot, 'control.tar.gz');
    const dataTar = path.join(stageRoot, 'data.tar.gz');
    execFileSync('tar', ['--owner=0', '--group=0', '-czf', controlTar, '-C', ctrlDir, '.'], { stdio: 'inherit' });
    execFileSync('tar', ['--owner=0', '--group=0', '-czf', dataTar, '-C', pkgRoot, '.'], { stdio: 'inherit' });

    fs.mkdirSync(PACKAGES_DIR, { recursive: true });
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    execFileSync('ar', ['rcs', outPath, path.join(stageRoot, 'debian-binary'), controlTar, dataTar], { stdio: 'inherit' });
    console.log(`✓ Built Debian/Ubuntu package: ${outPath}`);
    return outPath;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

async function buildAppImage() {
  const mksquashfs = spawnSync('mksquashfs', ['-version'], { stdio: 'ignore' });
  if (mksquashfs.error) throw new Error('mksquashfs (squashfs-tools) is required to build .AppImage');

  const runtimePath = await ensureAppImageRuntime();
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-appimage-'));
  const appDir = path.join(stageRoot, 'AppDir');
  const squashPath = path.join(stageRoot, 'payload.squashfs');
  const outPath = path.join(PACKAGES_DIR, `Linux-Game-Launcher-${APP_VERSION}-x86_64.AppImage`);
  try {
    const libDir = path.join(appDir, 'usr', 'lib', APP_NAME);
    fs.mkdirSync(libDir, { recursive: true });
    fs.cpSync(DIST_APP_DIR, libDir, { recursive: true });

    const iconSrc = path.join(PROJECT_DIR, 'assets', 'linux-game-launcher.svg');
    if (fs.existsSync(iconSrc)) {
      fs.copyFileSync(iconSrc, path.join(appDir, `${APP_NAME}.svg`));
      fs.symlinkSync(`${APP_NAME}.svg`, path.join(appDir, '.DirIcon'));
    }

    const desktopContent = `[Desktop Entry]
Name=Linux Game Launcher
Comment=Native Linux Game Launcher with 10-foot Couch Mode & Multi-Mirror Finder
Exec=${APP_NAME} %u
Icon=${APP_NAME}
Terminal=false
Type=Application
Categories=Game;Emulator;
X-AppImage-Version=${APP_VERSION}
`;
    fs.writeFileSync(path.join(appDir, `${APP_NAME}.desktop`), desktopContent, 'utf8');

    const appRun = `#!/usr/bin/env bash
set -euo pipefail
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/lib/${APP_NAME}/${APP_NAME}" --no-sandbox "$@"
`;
    fs.writeFileSync(path.join(appDir, 'AppRun'), appRun, { mode: 0o755 });

    execFileSync('mksquashfs', [appDir, squashPath, '-root-owned', '-noappend', '-comp', 'zstd'], { stdio: 'inherit' });
    fs.mkdirSync(PACKAGES_DIR, { recursive: true });
    const rtBuf = fs.readFileSync(runtimePath);
    const outFd = fs.openSync(outPath, 'w');
    fs.writeSync(outFd, rtBuf);
    const sqFd = fs.openSync(squashPath, 'r');
    const chunk = Buffer.alloc(1024 * 1024);
    let readBytes = 0;
    while ((readBytes = fs.readSync(sqFd, chunk, 0, chunk.length, null)) > 0) {
      fs.writeSync(outFd, chunk, 0, readBytes);
    }
    fs.closeSync(sqFd);
    fs.closeSync(outFd);
    fs.chmodSync(outPath, 0o755);
    console.log(`✓ Built universal AppImage: ${outPath}`);
    return outPath;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

async function main() {
  const { targets, rebuild } = parseTargets(process.argv.slice(2));
  if (rebuild || !fs.existsSync(path.join(DIST_APP_DIR, APP_NAME))) {
    console.log('Running build-native.js first...');
    execFileSync(process.execPath, [path.join(PROJECT_DIR, 'build-native.js')], { stdio: 'inherit' });
  }
  const built = [];
  for (const t of targets) {
    if (t === 'tarball') built.push(buildTarball());
    else if (t === 'deb') built.push(buildDeb());
    else if (t === 'appimage') built.push(await buildAppImage());
    else console.warn(`Unknown target "${t}" (supported: tarball, deb, appimage)`);
  }
  console.log(`\nDone! Built ${built.length} package(s) in ${PACKAGES_DIR}`);
}

main().catch((err) => {
  console.error('Packaging failed:', err.message);
  process.exit(1);
});
