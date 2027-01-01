#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const systemDoctor = require(path.join(PROJECT_ROOT, 'src', 'system-doctor.js'));
const { createMainContext } = require(path.join(PROJECT_ROOT, 'tests', 'e2e', 'harness.js'));

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ PASS ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ FAIL ${name}\n    ${err.message}`);
  }
}

async function run() {
  console.log('=== System & BIOS Doctor + Multi-Format Packaging Verification ===\n');

  await test('1. auditSystemDependencies covers all 7 categories and >= 40 checks', () => {
    const rep = systemDoctor.auditSystemDependencies({ homeDir: os.homedir() });
    const cats = new Set(rep.checks.map(c => c.category));
    for (const req of ['core', 'graphics', 'proton', 'controllers', 'emulators', 'tools', 'bios']) {
      assert(cats.has(req), `Missing category: ${req}`);
    }
    assert(rep.checks.length >= 40, `Expected >= 40 checks, got ${rep.checks.length}`);
    assert(rep.summary.biosTotal >= 18, `Expected >= 18 BIOS targets, got ${rep.summary.biosTotal}`);
    assert(rep.distro && rep.distro.family, 'Distro detection must return family');
  });

  await test('2. Cross-distro installCommands & buildBootstrapScript generate valid scripts', () => {
    const fakeRep = {
      distro: { family: 'debian' },
      checks: [
        { status: 'missing', packages: { arch: 'fuse2', aur: 'proton-ge-custom-bin', debian: 'libfuse2', fedora: 'fuse-libs', opensuse: 'libfuse2', flatpak: 'com.valvesoftware.Steam' } }
      ]
    };
    const cmds = systemDoctor.generateInstallCommands(fakeRep);
    assert(cmds.arch.includes('sudo pacman -S --needed fuse2'), 'Arch pacman cmd missing');
    assert(cmds.arch.includes('yay -S --needed proton-ge-custom-bin'), 'AUR yay cmd missing');
    assert(cmds.debian.includes('sudo apt install -y libfuse2'), 'Debian apt cmd missing');
    assert(cmds.fedora.includes('sudo dnf install -y fuse-libs'), 'Fedora dnf cmd missing');
    assert(cmds.opensuse.includes('sudo zypper install -y libfuse2'), 'openSUSE zypper cmd missing');
    assert(cmds.flatpak.includes('flatpak install -y flathub com.valvesoftware.Steam'), 'Flatpak cmd missing');
    const sh = systemDoctor.buildBootstrapScript({ ...fakeRep, installCommands: cmds }, 'debian');
    assert(sh.startsWith('#!/usr/bin/env bash'), 'Bootstrap script must have bash shebang');
    assert(sh.includes('libfuse2'), 'Bootstrap script must include debian package');
  });

  await test('3. isSafeExternalHttpUrl blocks file://, localhost, 127.0.0.1, and metadata IP 169.254.169.254', async () => {
    assert.strictEqual(systemDoctor.isSafeExternalHttpUrl('file:///etc/passwd').ok, false);
    assert.strictEqual(systemDoctor.isSafeExternalHttpUrl('http://127.0.0.1/bios.zip').ok, false);
    assert.strictEqual(systemDoctor.isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data/').ok, false);
    assert.strictEqual(systemDoctor.isSafeExternalHttpUrl('http://localhost:8080/a.zip').ok, false);
    assert.strictEqual(systemDoctor.isSafeExternalHttpUrl('https://example.org/bios.zip').ok, true);
    const rejected = await systemDoctor.downloadBiosBundleFromUrl('http://127.0.0.1/bios.zip');
    assert.strictEqual(rejected.success, false);
  });

  await test('4. MD5 BIOS scan/import, case-healing, cross-sync, and .tar.gz bundle export round-trip', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-bios-rt-'));
    try {
      const homeA = path.join(tmp, 'homeA');
      const homeB = path.join(tmp, 'homeB');
      const srcDir = path.join(tmp, 'incoming');
      fs.mkdirSync(srcDir, { recursive: true });
      // Create a mock 512 KB scph5501.bin (wrong uppercase name to test case-healing)
      const buf = Buffer.alloc(524288, 0x42);
      fs.writeFileSync(path.join(srcDir, 'SCPH5501.BIN'), buf);
      // Create a mock mcpx_1.0.bin (512 bytes)
      fs.writeFileSync(path.join(srcDir, 'mcpx_1.0.bin'), Buffer.alloc(512, 0x11));

      const optsA = {
        homeDir: homeA,
        retroarchSystemDir: path.join(homeA, '.config', 'retroarch', 'system'),
        retroarchCoresDir: path.join(homeA, '.config', 'retroarch', 'cores')
      };
      const scanA = systemDoctor.scanAndImportBiosFromPaths([srcDir], optsA);
      assert(scanA.imported.some(x => x.name === 'scph5501.bin'), 'Expected case-healed scph5501.bin import');
      assert(fs.existsSync(path.join(homeA, '.local', 'share', 'duckstation', 'bios', 'scph5501.bin')), 'Expected DuckStation cross-sync');

      const bundlePath = path.join(tmp, 'bios_backup.tar.gz');
      const exp = systemDoctor.exportVerifiedBiosBundle(bundlePath, optsA);
      assert.strictEqual(exp.success, true, 'Bundle export should succeed');
      assert(fs.existsSync(bundlePath), 'Bundle tarball must exist');

      const optsB = {
        homeDir: homeB,
        retroarchSystemDir: path.join(homeB, '.config', 'retroarch', 'system'),
        retroarchCoresDir: path.join(homeB, '.config', 'retroarch', 'cores')
      };
      const scanB = systemDoctor.scanAndImportBiosFromPaths([bundlePath], optsB);
      assert(scanB.imported.some(x => x.name === 'scph5501.bin'), 'Expected bundle import to restore scph5501.bin');
      assert(fs.existsSync(path.join(homeB, '.config', 'retroarch', 'system', 'scph5501.bin')), 'Expected restored PS1 BIOS in system/');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await test('5. IPC handlers audit-system-dependencies and export-dependency-script work inside main.js harness', async () => {
    const main = createMainContext();
    for (const ch of ['audit-system-dependencies', 'install-bluemsx-assets', 'provision-official-bios', 'scan-local-bios', 'download-bios-from-url', 'export-bios-bundle', 'export-dependency-script', 'show-open-bios-dialog']) {
      assert(typeof main.ipcHandlers[ch] === 'function', `Missing IPC handler: ${ch}`);
    }
    const rep = await main.ipcHandlers['audit-system-dependencies']({});
    assert(rep && Array.isArray(rep.checks) && rep.checks.length >= 40, 'audit-system-dependencies must return full report');
    const exp = await main.ipcHandlers['export-dependency-script']({}, { family: 'arch' });
    assert.strictEqual(exp.success, true);
    assert(fs.existsSync(exp.scriptPath), 'Exported script must exist');
    if (exp.scriptPath.includes(os.tmpdir())) fs.unlinkSync(exp.scriptPath);
  });

  await test('6. preload.js allowlists all 8 new System & BIOS Doctor IPC channels', () => {
    const preload = fs.readFileSync(path.join(PROJECT_ROOT, 'preload.js'), 'utf8');
    for (const ch of ['audit-system-dependencies', 'install-bluemsx-assets', 'provision-official-bios', 'scan-local-bios', 'download-bios-from-url', 'export-bios-bundle', 'export-dependency-script', 'show-open-bios-dialog']) {
      assert(preload.includes(`'${ch}'`), `preload.js missing allowlist entry: ${ch}`);
    }
  });

  await test('7. launch-linux-game-launcher.sh replaces run.sh and packaging manifests + SVG icon are valid', () => {
    const launcher = path.join(PROJECT_ROOT, 'launch-linux-game-launcher.sh');
    const oldRun = path.join(PROJECT_ROOT, 'run.sh');
    assert(fs.existsSync(launcher), 'launch-linux-game-launcher.sh must exist');
    assert((fs.statSync(launcher).mode & 0o111) !== 0, 'launch-linux-game-launcher.sh must be executable');
    assert(!fs.existsSync(oldRun), 'Legacy run.sh must be removed');
    const helpOut = execFileSync(launcher, ['--help'], { encoding: 'utf8' });
    assert(helpOut.includes('--doctor'), '--help output must document --doctor');

    for (const rel of [
      'assets/linux-game-launcher.svg',
      'scripts/package-linux.js',
      'packaging/arch/PKGBUILD',
      'packaging/rpm/linux-game-launcher.spec',
      'packaging/flatpak/io.github.Deathbringer74.LinuxGameLauncher.yml'
    ]) {
      assert(fs.existsSync(path.join(PROJECT_ROOT, rel)), `Missing required file: ${rel}`);
    }
    const svg = fs.readFileSync(path.join(PROJECT_ROOT, 'assets', 'linux-game-launcher.svg'), 'utf8');
    assert(svg.includes('<svg') && svg.includes('</svg>'), 'Invalid SVG icon');
  });

  console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
