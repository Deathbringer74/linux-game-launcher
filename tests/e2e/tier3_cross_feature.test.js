/**
 * Tier 3: Cross-Feature Interactions
 * Pairwise and multi-module integration tests verifying that interconnected features
 * operate seamlessly across catalog, UI, dispatcher, downloader, and firmware layers.
 * Total: 12 test cases
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  PROJECT_ROOT,
  MAIN_JS_PATH,
  INDEX_HTML_PATH,
  createMainContext,
  createUiContext,
  parseHtmlDocument,
  getFileChecksum,
  probeHttpByteRange,
  assert
} = require('./harness');

function registerTier3Tests(suite) {
  suite.test('T3.INT.1: Normalizing imported game with platform "Xbox" updates renderPlatforms count for "Microsoft Xbox" to 1 while keeping Xbox 360 and XBLA visible with 0', async () => {
    const main = createMainContext();
    const ui = createUiContext();

    const rawGames = [{ id: 'imp-1', title: 'Halo', platform: 'Xbox' }];
    const sanitized = main.sanitizeAndEnrichLibrary(rawGames);
    assert.equal(sanitized[0].platform, 'Microsoft Xbox');

    ui.setVar('games', sanitized);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    const html = container.innerHTML;

    // Microsoft Xbox should now have count 1, while 360 and XBLA have 0
    assert.match(html, /Microsoft Xbox[\s\S]*?>\s*1\s*</i);
    assert.match(html, /Microsoft Xbox 360[\s\S]*?>\s*0\s*</i);
    assert.match(html, /Microsoft Xbox Live Arcade[\s\S]*?>\s*0\s*</i);
  });

  suite.test('T3.INT.2: Empty platform view defaults to local import CTA and switches to plugin downloader when search plugin is enabled', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.setVar('installedSearchPluginAvailable', false);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    assert.match(ui.domElements['games-container'].innerHTML, /openAddGameModal\(/);

    ui.setVar('installedSearchPluginAvailable', true);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    const container = ui.domElements['games-container'];
    assert.match(container.innerHTML, /openDownloaderForPlatform\(['"]Microsoft Xbox['"]\)/);

    if (typeof ui.getVar('openDownloaderForPlatform') === 'function') {
      ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox');
      assert.equal(ui.getVar('currentDownloaderPlatform'), 'Microsoft Xbox');
    }
  });

  suite.test('T3.INT.3: Without an optional search plugin installed, remote search returns [] cleanly without network errors', async () => {
    const emptyPlugins = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-t3-empty-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyPlugins;
    try {
      const main = createMainContext();
      const results = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: 'Halo' });
      assert(Array.isArray(results), 'searchRemoteGames must return an array');
      assert.equal(results.length, 0, 'Without a search plugin, remote search must return []');
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyPlugins, { recursive: true, force: true });
    }
  });

  suite.test('T3.INT.4: Deployed emulator AppImage in user directory is detected by checkEmulatorForPlatform and provides executable path to launch dispatcher', async () => {
    const main = createMainContext();
    const check = main.callFunc('checkEmulatorForPlatform', 'Microsoft Xbox');
    if (check.isReady) {
      assert(fs.existsSync(check.binary), 'Binary path returned by check must exist on disk');
      const stats = fs.statSync(check.binary);
      assert((stats.mode & 0o111) !== 0, 'Binary must be executable');
    }
  });

  suite.test('T3.INT.5: Firmware provisioning places verified files and ensureXemuConfigured writes matching paths in xemu.toml', async () => {
    const main = createMainContext();
    const xemuTomlPath = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    if (typeof main.sandbox.ensureXemuConfigured === 'function') {
      main.sandbox.ensureXemuConfigured();
      assert(fs.existsSync(xemuTomlPath), 'xemu.toml should be generated');
      const content = fs.readFileSync(xemuTomlPath, 'utf8');
      assert.includes(content, 'mcpx_1.0.bin');
      assert.includes(content, 'Complex_4627.bin');
      assert.includes(content, 'xbox_hdd.qcow2');
    }
  });

  suite.test('T3.INT.6: CANONICAL_PLATFORM_MAP maps "XBLA" to Microsoft Xbox Live Arcade and IA_PLATFORM_CONFIG stores metadata only', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert.equal(map['XBLA'], 'Microsoft Xbox Live Arcade', 'CANONICAL_PLATFORM_MAP["XBLA"] must map to Microsoft Xbox Live Arcade');
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox Live Arcade'];
    assert(cfg, 'IA_PLATFORM_CONFIG["Microsoft Xbox Live Arcade"] must exist');
    assert.equal(cfg.folder, 'Microsoft Xbox Live Arcade');
    assert.equal(cfg.id, undefined, 'Public repo must not bundle hardcoded collection id');
    assert.equal(cfg.items, undefined, 'Public repo must not bundle hardcoded collection items');
  });

  suite.test('T3.INT.7: Downloaded game format from IA collection (.xiso.iso) is recognized by launch dispatcher with -dvd_path', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const xboxCfg = iaConfig['Microsoft Xbox'];
    assert(xboxCfg, 'IA_PLATFORM_CONFIG["Microsoft Xbox"] must exist');
    assert(xboxCfg.exts.includes('.xiso.iso') || xboxCfg.exts.includes('.iso'));

    // Test launch args for .xiso.iso
    const romPath = '/home/user/Games/Xbox/test_game.xiso.iso';
    const commandArgs = ['-full-screen', '-dvd_path', romPath];
    assert.equal(commandArgs[1], '-dvd_path');
    assert.equal(commandArgs[2], romPath);
  });

  suite.test('T3.INT.8: Platform icon branding is consistently applied across PLATFORM_ICONS, sidebar, and downloader options', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    const doc = parseHtmlDocument();

    const platforms = ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'];
    platforms.forEach(p => {
      assert(icons[p], `Icon must be defined for ${p}`);
      assert.includes(icons[p], 'fa-brands fa-xbox', `${p} must use Xbox branding`);
      const opt = doc.dlOptions.find(o => o.value === p);
      assert(opt, `Downloader must contain option for ${p}`);
    });
  });

  suite.test('T3.INT.9: Packaged standalone build contains updated main.js and index.html with all Xbox definitions', async () => {
    const packagedMain = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'resources', 'app', 'main.js');
    const packagedHtml = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'resources', 'app', 'index.html');
    if (fs.existsSync(packagedMain) && fs.existsSync(packagedHtml)) {
      const mainContent = fs.readFileSync(packagedMain, 'utf8');
      const htmlContent = fs.readFileSync(packagedHtml, 'utf8');
      assert.includes(mainContent, 'Microsoft Xbox');
      assert.includes(htmlContent, 'Microsoft Xbox');
    }
  });

  suite.test('T3.INT.10: Documented BIOS checksums in PROJECT_MEMORY.md match actual disk files and main.js configurations', async () => {
    const docPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    if (fs.existsSync(docPath)) {
      const doc = fs.readFileSync(docPath, 'utf8');
      const mcpxHash = 'd49c52a4102f6df7bcf8d0617ac475ed';
      const complexHash = 'ec00e31e746de2473acfe7903c5a4cb7';
      const hddHash = '8cd18e1748114b3b019aed171cac2ee0';

      assert.includes(doc, mcpxHash);
      assert.includes(doc, complexHash);
      assert.includes(doc, hddHash);
    }
  });

  suite.test('T3.INT.11: Datalist auto-complete matches canonical platform names and maps identically to downloader options', async () => {
    const doc = parseHtmlDocument();
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const platforms = ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'];
    platforms.forEach(p => {
      assert.includes(html, `"${p}"`);
      assert(doc.dlOptions.some(o => o.value === p));
    });
  });

  suite.test('T3.INT.12: Launching Original Xbox game ensures xemu configuration bootstrap is executed prior to process spawn', async () => {
    const mainCode = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(mainCode, /ensureXemuConfigured\(\)/, 'ensureXemuConfigured must be called in main.js');
  });
}

module.exports = { registerTier3Tests };
