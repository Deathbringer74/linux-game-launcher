#!/usr/bin/env node
'use strict';

/**
 * Verification Suite: Optional Plugin Architecture & Public Repo Compliance
 * Ensures linux-game-launcher ships cleanly without embedded ROM-archive
 * plugins or hardcoded commercial collection IDs, while supporting secure
 * drop-in optional plugins under ~/.config/launchbox-linux/plugins/.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createMainContext } = require('./e2e/harness');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SIBLING_PLUGIN_DIR = path.resolve(PROJECT_ROOT, '../game-mirror-finder-plugin');

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

async function run() {
  console.log('Running Plugin Architecture & Public Repo Compliance Suite...\n');

  await test('1. Embedded game-mirror-finder/ directory is absent from public launcher repo', async () => {
    const embedded = path.join(PROJECT_ROOT, 'game-mirror-finder');
    assert.strictEqual(fs.existsSync(embedded), false, 'game-mirror-finder/ must not exist in public repo');
  });

  await test('2. IA_PLATFORM_CONFIG contains strictly metadata ({ name, folder, exts }) and zero vault IDs', async () => {
    const main = createMainContext();
    const cfg = main.getVar('IA_PLATFORM_CONFIG');
    assert(cfg && typeof cfg === 'object', 'IA_PLATFORM_CONFIG must be an object');
    const keys = Object.keys(cfg);
    assert(keys.length >= 100, `Expected >= 100 platform metadata entries, got ${keys.length}`);
    for (const [plat, entry] of Object.entries(cfg)) {
      assert(!Array.isArray(entry), `Platform "${plat}" must be a plain metadata object, not an array`);
      assert.strictEqual(entry.items, undefined, `Platform "${plat}" must not bundle collection items`);
      assert.strictEqual(entry.id, undefined, `Platform "${plat}" must not bundle collection id`);
      assert.strictEqual(entry.prefix, undefined, `Platform "${plat}" must not bundle collection prefix`);
      assert.strictEqual(typeof entry.name, 'string', `Platform "${plat}" missing name`);
      assert.strictEqual(typeof entry.folder, 'string', `Platform "${plat}" missing folder`);
      assert(Array.isArray(entry.exts), `Platform "${plat}" missing exts array`);
    }
  });

  await test('3. Core public files contain zero commercial ROM site names or hardcoded vault URLs', async () => {
    const files = ['main.js', 'preload.js', 'index.html', 'src/system-doctor.js', 'README.md', 'docs/ARCHITECTURE_OVERVIEW.md'];
    const forbidden = /\b(edgeemu|nopaystation|mariocube|minerva|myrient|turran)\b|XBLA-LaunchBox-Ready|CentralArquivista|list-of-xbox-original-games|game-mirror-finder/i;
    for (const rel of files) {
      const content = fs.readFileSync(path.join(PROJECT_ROOT, rel), 'utf8');
      const m = content.match(forbidden);
      // Allow CSS/DOM ids in index.html that are legacy internal IDs (e.g., downloader-include-minerva, gr-include-minerva)
      if (m) {
        const lines = content.split(/\r?\n/);
        const offending = lines
          .map((line, idx) => ({ line, num: idx + 1 }))
          .filter(({ line }) => {
            if (!forbidden.test(line)) return false;
            // Permit internal backwards-compat identifier names only in main.js/index.html
            if (rel === 'main.js' && /includeMinerva|searchMinervaRescue/.test(line)) return false;
            if (rel === 'index.html' && /id="(downloader|gr)-include-minerva"|getElementById\('(downloader|gr)-include-minerva'\)/.test(line)) return false;
            return true;
          });
        assert.strictEqual(
          offending.length,
          0,
          `Forbidden reference found in ${rel}: ${offending.map(o => `L${o.num}: ${o.line.trim().slice(0, 100)}`).join(' | ')}`
        );
      }
    }
  });

  await test('4. Empty LGL_PLUGINS_DIR cleanly reports no search plugin and returns [] for searches', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-empty-plugins-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.strictEqual(info.hasSearchPlugin, false, 'Expected hasSearchPlugin=false with empty plugins dir');
      assert.strictEqual(info.installed.length, 0, 'Expected 0 installed plugins');

      const r1 = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: 'Halo' });
      assert(Array.isArray(r1) && r1.length === 0, 'searchRemoteGames must return [] without search plugin');

      const r2 = await main.ipcHandlers['search-remote-games']({}, { platform: 'Microsoft Xbox', query: 'Halo' });
      assert(Array.isArray(r2) && r2.length === 0, 'search-remote-games IPC must return [] without search plugin');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  await test('5. Plugin loader blocks path traversal in plugin.json entry', async () => {
    const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-traversal-plugin-'));
    const badPluginDir = path.join(tmpPlugins, 'evil-plugin');
    fs.mkdirSync(badPluginDir, { recursive: true });
    fs.writeFileSync(path.join(badPluginDir, 'plugin.json'), JSON.stringify({
      id: 'evil-plugin',
      name: 'Evil',
      entry: '../../etc/passwd',
      capabilities: ['search']
    }));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = tmpPlugins;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.strictEqual(info.hasSearchPlugin, false, 'Path-traversal plugin must be rejected');
      assert.strictEqual(info.installed.length, 0, 'Traversal plugin must not appear in installed list');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(tmpPlugins, { recursive: true, force: true });
    }
  });

  await test('6. Optional game-mirror-finder-plugin loads dynamically via LGL_PLUGINS_DIR and supplies vaults', async () => {
    if (!fs.existsSync(SIBLING_PLUGIN_DIR)) {
      console.log('    (skipped sibling plugin symlink check — companion directory not present)');
      return;
    }
    const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-real-plugin-'));
    fs.symlinkSync(SIBLING_PLUGIN_DIR, path.join(tmpPlugins, 'game-mirror-finder'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = tmpPlugins;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.strictEqual(info.hasSearchPlugin, true, 'Expected hasSearchPlugin=true when companion plugin is linked');
      assert.strictEqual(info.installed[0].id, 'game-mirror-finder');
      assert(info.providers.length >= 5, 'Expected >= 5 provider definitions from plugin manifest');

      const mods = main.callFunc('getExpandedSearchModules');
      assert(mods && mods.platformVaults, 'Expected loaded plugin platformVaults');
      assert(Object.keys(mods.platformVaults).length >= 100, 'Expected >= 100 platform vaults from plugin');

      const bridge = main.callFunc('getExpandedSearchBridge');
      assert(bridge && typeof bridge.searchCandidates === 'function', 'Expected initialized LauncherSearchBridge');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(tmpPlugins, { recursive: true, force: true });
    }
  });

  await test('7. get-installed-plugins and bios plugin channels are allowlisted in preload.js', async () => {
    const preloadSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'preload.js'), 'utf8');
    for (const ch of ['get-installed-plugins', 'search-console-bios', 'download-console-bios', 'auto-provision-all-bios']) {
      assert(preloadSrc.includes(`'${ch}'`), `preload.js must allowlist ${ch}`);
    }
  });

  await test('8. Empty LGL_PLUGINS_DIR disables BIOS finder plugin cleanly', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-empty-bios-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.strictEqual(info.hasBiosPlugin, false, 'Expected hasBiosPlugin=false with empty plugins dir');
      const s = await main.ipcHandlers['search-console-bios']({}, { targetId: 'bios_ps1' });
      assert.strictEqual(s.success, false, 'search-console-bios must fail gracefully without plugin');
      const a = await main.ipcHandlers['auto-provision-all-bios']({}, {});
      assert.strictEqual(a.success, false, 'auto-provision-all-bios must fail gracefully without plugin');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  await test('9. Optional console-bios-finder-plugin loads dynamically via LGL_PLUGINS_DIR', async () => {
    const biosPluginDir = path.resolve(PROJECT_ROOT, '../console-bios-finder-plugin');
    if (!fs.existsSync(biosPluginDir)) {
      console.log('    (skipped console-bios-finder-plugin symlink check — companion directory not present)');
      return;
    }
    const tmpPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-real-bios-'));
    fs.symlinkSync(biosPluginDir, path.join(tmpPlugins, 'console-bios-finder'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = tmpPlugins;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.strictEqual(info.hasBiosPlugin, true, 'Expected hasBiosPlugin=true when BIOS plugin is linked');
      const bp = main.callFunc('getInstalledBiosPlugin');
      assert(bp && Array.isArray(bp.CONSOLE_BIOS_TARGETS) && bp.CONSOLE_BIOS_TARGETS.length >= 20, 'Expected >= 20 console BIOS targets');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(tmpPlugins, { recursive: true, force: true });
    }
  });

  console.log(`\nPlugin Architecture & Compliance Summary: ${passed}/9 passed, 0 failed.`);
}

run().catch(err => {
  console.error('\nTEST FAILURE:', err);
  process.exit(1);
});
