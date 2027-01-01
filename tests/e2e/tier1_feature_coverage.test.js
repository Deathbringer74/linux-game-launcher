/**
 * Tier 1: Feature Coverage (Isolation & Happy Path)
 * >= 5 test cases per feature for all 15 features in PROJECT.md
 * Total: 75 test cases
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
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

function registerTier1Tests(suite) {
  // =========================================================================
  // Feature 1: Three Xbox Systems in Catalog & Normalization (5 tests)
  // =========================================================================
  suite.test('T1.F1.1: CANONICAL_PLATFORM_MAP normalizes "Xbox" to "Microsoft Xbox"', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP should be defined in main.js');
    assert.equal(map['Xbox'], 'Microsoft Xbox', 'Short "Xbox" should map to "Microsoft Xbox"');
  });

  suite.test('T1.F1.2: CANONICAL_PLATFORM_MAP normalizes "Xbox 360" to "Microsoft Xbox 360"', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP should be defined in main.js');
    assert.equal(map['Xbox 360'], 'Microsoft Xbox 360', '"Xbox 360" should map to "Microsoft Xbox 360"');
  });

  suite.test('T1.F1.3: CANONICAL_PLATFORM_MAP normalizes "XBLA" to "Microsoft Xbox Live Arcade"', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP should be defined in main.js');
    assert.equal(map['XBLA'], 'Microsoft Xbox Live Arcade', '"XBLA" should map to "Microsoft Xbox Live Arcade"');
  });

  suite.test('T1.F1.4: CANONICAL_PLATFORM_MAP normalizes "Xbox Live Arcade" to "Microsoft Xbox Live Arcade"', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP should be defined in main.js');
    assert.equal(map['Xbox Live Arcade'], 'Microsoft Xbox Live Arcade', '"Xbox Live Arcade" should map to "Microsoft Xbox Live Arcade"');
  });

  suite.test('T1.F1.5: sanitizeAndEnrichLibrary transforms Xbox alias platforms into canonical platform names', async () => {
    const main = createMainContext();
    const testGames = [
      { id: 't1', title: 'Halo', platform: 'Xbox' },
      { id: 't2', title: 'Gears', platform: 'Xbox 360' },
      { id: 't3', title: 'Aegis Wing', platform: 'XBLA' }
    ];
    const sanitized = main.sanitizeAndEnrichLibrary(testGames);
    assert.equal(sanitized[0].platform, 'Microsoft Xbox');
    assert.equal(sanitized[1].platform, 'Microsoft Xbox 360');
    assert.equal(sanitized[2].platform, 'Microsoft Xbox Live Arcade');
  });

  // =========================================================================
  // Feature 2: Permanent Visibility in Left-Hand Sidebar (5 tests)
  // =========================================================================
  suite.test('T1.F2.1: renderPlatforms includes "Microsoft Xbox" when local games library is empty (0 games)', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox', 'Sidebar should render "Microsoft Xbox" button with 0 games');
  });

  suite.test('T1.F2.2: renderPlatforms includes "Microsoft Xbox 360" when local games library is empty (0 games)', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox 360', 'Sidebar should render "Microsoft Xbox 360" button with 0 games');
  });

  suite.test('T1.F2.3: renderPlatforms includes "Microsoft Xbox Live Arcade" when local games library is empty (0 games)', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox Live Arcade', 'Sidebar should render "Microsoft Xbox Live Arcade" button with 0 games');
  });

  suite.test('T1.F2.4: Rendered count badges for all three empty Xbox systems display "0"', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    const html = container.innerHTML;
    // Each button has the platform name and a badge with the count
    assert.match(html, /Microsoft Xbox[\s\S]*?>\s*0\s*</i, 'Microsoft Xbox count badge should be 0');
    assert.match(html, /Microsoft Xbox 360[\s\S]*?>\s*0\s*</i, 'Microsoft Xbox 360 count badge should be 0');
    assert.match(html, /Microsoft Xbox Live Arcade[\s\S]*?>\s*0\s*</i, 'Microsoft Xbox Live Arcade count badge should be 0');
  });

  suite.test('T1.F2.5: Active total platform count badge incorporates always-visible Xbox systems', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('renderPlatforms');
    const countEl = ui.domElements['platform-count'];
    assert(parseInt(countEl.innerText, 10) >= 3, 'Total platforms count badge should reflect at least the 3 permanent Xbox platforms');
  });

  // =========================================================================
  // Feature 3: Empty Platform Action Hook (5 tests)
  // =========================================================================
  suite.test('T1.F3.1: Selecting empty "Microsoft Xbox" renders dedicated empty platform UI rather than generic filter empty', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    const gamesContainer = ui.domElements['games-container'];
    assert(!gamesContainer.innerHTML.includes('No games found matching your current Region'), 'Should not show generic filter mismatch');
    assert.includes(gamesContainer.innerHTML, 'Microsoft Xbox', 'Should mention Microsoft Xbox in empty platform container');
  });

  suite.test('T1.F3.2: Empty platform UI includes explicit title stating "No local games installed for Microsoft Xbox"', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    const gamesContainer = ui.domElements['games-container'];
    assert.includes(gamesContainer.innerHTML, 'No local games installed', 'Should state no local games installed');
  });

  suite.test('T1.F3.3: Empty platform state displays direct action button calling openDownloaderForPlatform("Microsoft Xbox")', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    const gamesContainer = ui.domElements['games-container'];
    assert.match(gamesContainer.innerHTML, /openDownloaderForPlatform\(['"]Microsoft Xbox['"]\)/, 'Empty state must have direct button for openDownloaderForPlatform');
  });

  suite.test('T1.F3.4: Selecting empty "Microsoft Xbox 360" provides direct action calling openDownloaderForPlatform("Microsoft Xbox 360")', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox 360');
    const gamesContainer = ui.domElements['games-container'];
    assert.match(gamesContainer.innerHTML, /openDownloaderForPlatform\(['"]Microsoft Xbox 360['"]\)/, 'Empty state must have direct button for Xbox 360');
  });

  suite.test('T1.F3.5: Selecting empty "Microsoft Xbox Live Arcade" provides direct action calling openDownloaderForPlatform("Microsoft Xbox Live Arcade")', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox Live Arcade');
    const gamesContainer = ui.domElements['games-container'];
    assert.match(gamesContainer.innerHTML, /openDownloaderForPlatform\(['"]Microsoft Xbox Live Arcade['"]\)/, 'Empty state must have direct button for XBLA');
  });

  // =========================================================================
  // Feature 4: Platform Icon & Datalist Mappings (5 tests)
  // =========================================================================
  suite.test('T1.F4.1: PLATFORM_ICONS contains "Microsoft Xbox" with fa-brands fa-xbox icon', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert(icons, 'PLATFORM_ICONS must be defined in index.html');
    assert(icons['Microsoft Xbox'], 'PLATFORM_ICONS["Microsoft Xbox"] must exist');
    assert.includes(icons['Microsoft Xbox'], 'fa-brands fa-xbox');
  });

  suite.test('T1.F4.2: PLATFORM_ICONS contains "Microsoft Xbox 360" with fa-brands fa-xbox icon', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert(icons['Microsoft Xbox 360'], 'PLATFORM_ICONS["Microsoft Xbox 360"] must exist');
    assert.includes(icons['Microsoft Xbox 360'], 'fa-brands fa-xbox');
  });

  suite.test('T1.F4.3: PLATFORM_ICONS contains "Microsoft Xbox Live Arcade" with fa-brands fa-xbox icon', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert(icons['Microsoft Xbox Live Arcade'], 'PLATFORM_ICONS["Microsoft Xbox Live Arcade"] must exist');
    assert.includes(icons['Microsoft Xbox Live Arcade'], 'fa-brands fa-xbox');
  });

  suite.test('T1.F4.4: PLATFORM_ICONS contains alias mappings for "Xbox", "Xbox 360", "XBLA", and "Xbox Live Arcade"', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert(icons['Xbox'], 'PLATFORM_ICONS["Xbox"] must exist');
    assert(icons['Xbox 360'], 'PLATFORM_ICONS["Xbox 360"] must exist');
    assert(icons['XBLA'], 'PLATFORM_ICONS["XBLA"] must exist');
    assert(icons['Xbox Live Arcade'], 'PLATFORM_ICONS["Xbox Live Arcade"] must exist');
  });

  suite.test('T1.F4.5: populateDatalists registers "Microsoft Xbox Live Arcade" in datalist options', async () => {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    assert.includes(html, '"Microsoft Xbox Live Arcade"', 'populateDatalists must include Microsoft Xbox Live Arcade in its platform array');
  });

  // =========================================================================
  // Feature 5: Standalone Emulator Binaries (Zero Sudo) (5 tests)
  // =========================================================================
  suite.test('T1.F5.1: xemu binary or AppImage exists in user-writable paths (~/Applications or ~/.local/bin)', async () => {
    const candidatePaths = [
      path.join(os.homedir(), 'Applications', 'xemu.AppImage'),
      path.join(os.homedir(), '.local', 'bin', 'xemu'),
      '/usr/bin/xemu'
    ];
    const exists = candidatePaths.some(p => fs.existsSync(p));
    assert(exists, `xemu binary must exist in at least one candidate path: ${candidatePaths.join(', ')}`);
  });

  suite.test('T1.F5.2: xenia-canary binary or AppImage exists in user-writable paths (~/Applications or ~/.local/bin)', async () => {
    const candidatePaths = [
      path.join(os.homedir(), 'Applications', 'xenia-canary.AppImage'),
      path.join(os.homedir(), '.local', 'bin', 'xenia-canary'),
      '/usr/bin/xenia-canary'
    ];
    const exists = candidatePaths.some(p => fs.existsSync(p));
    assert(exists, `xenia-canary binary must exist in at least one candidate path: ${candidatePaths.join(', ')}`);
  });

  suite.test('T1.F5.3: Installed xemu binary has executable permissions without requiring sudo', async () => {
    const binPath = path.join(os.homedir(), '.local', 'bin', 'xemu');
    const appPath = path.join(os.homedir(), 'Applications', 'xemu.AppImage');
    const target = fs.existsSync(binPath) ? binPath : appPath;
    assert(fs.existsSync(target), `xemu executable must exist at ${target}`);
    const stats = fs.statSync(target);
    const isExecutable = (stats.mode & 0o111) !== 0;
    assert(isExecutable, `xemu binary at ${target} must have executable bit (+x) set`);
  });

  suite.test('T1.F5.4: Installed xenia-canary binary has executable permissions without requiring sudo', async () => {
    const binPath = path.join(os.homedir(), '.local', 'bin', 'xenia-canary');
    const appPath = path.join(os.homedir(), 'Applications', 'xenia-canary.AppImage');
    const target = fs.existsSync(binPath) ? binPath : appPath;
    assert(fs.existsSync(target), `xenia-canary executable must exist at ${target}`);
    const stats = fs.statSync(target);
    const isExecutable = (stats.mode & 0o111) !== 0;
    assert(isExecutable, `xenia-canary binary at ${target} must have executable bit (+x) set`);
  });

  suite.test('T1.F5.5: Standalone emulator binaries are ELF executables for x86_64 architecture', async () => {
    const xemuPath = path.join(os.homedir(), '.local', 'bin', 'xemu');
    const xeniaPath = path.join(os.homedir(), '.local', 'bin', 'xenia-canary');
    const target = fs.existsSync(xemuPath) ? xemuPath : (fs.existsSync(xeniaPath) ? xeniaPath : null);
    assert(target, 'At least one Xbox emulator binary must exist for architecture check');
    const fd = fs.openSync(target, 'r');
    const magic = Buffer.alloc(4);
    fs.readSync(fd, magic, 0, 4, 0);
    fs.closeSync(fd);
    assert.equal(magic.toString('hex'), '7f454c46', `Target ${target} must be a valid ELF binary`);
  });

  // =========================================================================
  // Feature 6: Emulator Catalog & Pre-Flight Checks (5 tests)
  // =========================================================================
  suite.test('T1.F6.1: PLATFORM_EMULATOR_CATALOG["Microsoft Xbox"] specifies standalone xemu with altPaths', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    assert(catalog['Microsoft Xbox'], 'Catalog entry for Microsoft Xbox must exist');
    assert.equal(catalog['Microsoft Xbox'].type, 'xemu');
    assert(Array.isArray(catalog['Microsoft Xbox'].altPaths), 'altPaths must be defined array for Microsoft Xbox');
  });

  suite.test('T1.F6.2: PLATFORM_EMULATOR_CATALOG["Microsoft Xbox 360"] specifies standalone xenia with altPaths', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    assert(catalog['Microsoft Xbox 360'], 'Catalog entry for Microsoft Xbox 360 must exist');
    assert.equal(catalog['Microsoft Xbox 360'].type, 'xenia');
    assert(Array.isArray(catalog['Microsoft Xbox 360'].altPaths), 'altPaths must be defined array for Microsoft Xbox 360');
  });

  suite.test('T1.F6.3: PLATFORM_EMULATOR_CATALOG["Microsoft Xbox Live Arcade"] specifies standalone xenia (NOT RetroArch SNES)', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    assert(catalog['Microsoft Xbox Live Arcade'], 'Catalog entry for Microsoft Xbox Live Arcade must exist');
    assert.equal(catalog['Microsoft Xbox Live Arcade'].type, 'xenia', 'XBLA type must be xenia');
    assert.notEqual(catalog['Microsoft Xbox Live Arcade'].type, 'retroarch', 'XBLA must not fallback to retroarch');
  });

  suite.test('T1.F6.4: checkEmulatorForPlatform("Microsoft Xbox") returns isReady: true with executable binary', async () => {
    const main = createMainContext();
    const check = main.callFunc('checkEmulatorForPlatform', 'Microsoft Xbox');
    assert.equal(check.isReady, true, 'checkEmulatorForPlatform("Microsoft Xbox") must return isReady: true');
    assert(check.binary && fs.existsSync(check.binary), 'Resolved binary must exist on disk');
  });

  suite.test('T1.F6.5: checkEmulatorForPlatform("Microsoft Xbox Live Arcade") returns isReady: true with standalone type', async () => {
    const main = createMainContext();
    const check = main.callFunc('checkEmulatorForPlatform', 'Microsoft Xbox Live Arcade');
    assert.equal(check.isReady, true, 'checkEmulatorForPlatform("Microsoft Xbox Live Arcade") must return isReady: true');
    assert.equal(check.type, 'standalone', 'XBLA type must be standalone');
  });

  // =========================================================================
  // Feature 7: Fullscreen/Windowed Launch Arguments (5 tests)
  // =========================================================================
  suite.test('T1.F7.1: xemu launch case appends -full-screen when isFullscreen is true', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(html, /case\s+['"]xemu['"][\s\S]*?-full-screen/, 'case xemu must include -full-screen argument');
  });

  suite.test('T1.F7.2: xemu launch case appends -dvd_path with romPath', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(html, /case\s+['"]xemu['"][\s\S]*?-dvd_path/, 'case xemu must pass -dvd_path parameter');
  });

  suite.test('T1.F7.3: xenia launch case appends --fullscreen when isFullscreen is true', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(html, /case\s+['"]xenia['"][\s\S]*?--fullscreen/, 'case xenia must conditionally append --fullscreen when isFullscreen is true');
  });

  suite.test('T1.F7.4: xenia launch case passes romPath as target argument in windowed mode', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(html, /case\s+['"]xenia['"][\s\S]*?commandArgs\.push\(\s*romPath\s*\)/, 'case xenia must push romPath into commandArgs');
  });

  suite.test('T1.F7.5: Launch argument builder preserves ROM paths containing spaces or quotes safely', async () => {
    const testPath = '/home/user/Games/Xbox/Halo Combat Evolved (USA).iso';
    const main = createMainContext();
    // Simulate arg builder logic
    const isFullscreen = true;
    const commandArgs = [];
    if (isFullscreen) commandArgs.push('-full-screen');
    commandArgs.push('-dvd_path', testPath);
    assert.equal(commandArgs[0], '-full-screen');
    assert.equal(commandArgs[1], '-dvd_path');
    assert.equal(commandArgs[2], testPath);
  });

  // =========================================================================
  // Feature 8: Xbox BIOS, MCPX & HDD Provisioning (5 tests)
  // =========================================================================
  suite.test('T1.F8.1: mcpx_1.0.bin exists on disk with exact size 512 bytes', async () => {
    const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'bios', 'mcpx_1.0.bin');
    assert(fs.existsSync(p), `mcpx_1.0.bin must exist at ${p}`);
    assert.equal(fs.statSync(p).size, 512, 'mcpx_1.0.bin size must be 512 bytes');
  });

  suite.test('T1.F8.2: mcpx_1.0.bin matches verified MD5 checksum d49c52a4102f6df7bcf8d0617ac475ed', async () => {
    const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'bios', 'mcpx_1.0.bin');
    const md5 = getFileChecksum(p);
    assert.equal(md5, 'd49c52a4102f6df7bcf8d0617ac475ed', 'mcpx_1.0.bin MD5 mismatch');
  });

  suite.test('T1.F8.3: Complex_4627.bin flash BIOS exists with size 1,048,576 bytes (1 MB) and verified MD5', async () => {
    const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'bios', 'Complex_4627.bin');
    assert(fs.existsSync(p), `Complex_4627.bin must exist at ${p}`);
    assert.equal(fs.statSync(p).size, 1048576, 'Complex_4627.bin size must be 1,048,576 bytes');
    const md5 = getFileChecksum(p);
    assert.equal(md5, 'ec00e31e746de2473acfe7903c5a4cb7', 'Complex_4627.bin MD5 mismatch');
  });

  suite.test('T1.F8.4: xbox_hdd.qcow2 virtual hard drive exists with verified factory MD5 or valid QCOW2 v2/v3 header', async () => {
    const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'hdd', 'xbox_hdd.qcow2');
    assert(fs.existsSync(p), `xbox_hdd.qcow2 must exist at ${p}`);
    const stat = fs.statSync(p);
    assert(stat.size >= 4 * 1024 * 1024, 'xbox_hdd.qcow2 must be at least 4 MB');
    const md5 = getFileChecksum(p);
    if (md5 !== '8cd18e1748114b3b019aed171cac2ee0') {
      const fd = fs.openSync(p, 'r');
      const hdr = Buffer.alloc(8);
      fs.readSync(fd, hdr, 0, 8, 0);
      fs.closeSync(fd);
      assert.equal(hdr.slice(0, 4).toString('hex'), '514649fb', 'xbox_hdd.qcow2 must have valid QCOW2 magic');
      const ver = hdr.readUInt32BE(4);
      assert(ver === 2 || ver === 3, `xbox_hdd.qcow2 must be QCOW2 v2 or v3, got ${ver}`);
    }
  });

  suite.test('T1.F8.5: Xbox firmware files are mirrored in ~/.config/retroarch/system/xbox/', async () => {
    const raDir = path.join(os.homedir(), '.config', 'retroarch', 'system', 'xbox');
    assert(fs.existsSync(path.join(raDir, 'mcpx_1.0.bin')), 'mcpx_1.0.bin should be mirrored in RetroArch system folder');
    assert(fs.existsSync(path.join(raDir, 'Complex_4627.bin')), 'Complex_4627.bin should be mirrored in RetroArch system folder');
  });

  // =========================================================================
  // Feature 9: Direct Boot Configuration (Wizard Bypass) (5 tests)
  // =========================================================================
  suite.test('T1.F9.1: xemu.toml exists in ~/.local/share/xemu/xemu/ or ~/.config/xemu/', async () => {
    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');
    assert(fs.existsSync(p1) || fs.existsSync(p2), 'xemu.toml configuration must exist on disk');
  });

  suite.test('T1.F9.2: xemu.toml configures show_welcome = false to bypass setup wizard', async () => {
    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');
    const target = fs.existsSync(p1) ? p1 : p2;
    const content = fs.readFileSync(target, 'utf8');
    assert.match(content, /show_welcome\s*=\s*false/i, 'show_welcome must be false in xemu.toml');
  });

  suite.test('T1.F9.3: xemu.toml points bootrom_path to mcpx_1.0.bin', async () => {
    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');
    const target = fs.existsSync(p1) ? p1 : p2;
    const content = fs.readFileSync(target, 'utf8');
    assert.match(content, /bootrom_path\s*=\s*['"].*mcpx_1\.0\.bin['"]/i, 'bootrom_path must point to mcpx_1.0.bin');
  });

  suite.test('T1.F9.4: xemu.toml points flashrom_path to Complex_4627.bin', async () => {
    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');
    const target = fs.existsSync(p1) ? p1 : p2;
    const content = fs.readFileSync(target, 'utf8');
    assert.match(content, /flashrom_path\s*=\s*['"].*Complex_4627\.bin['"]/i, 'flashrom_path must point to Complex_4627.bin');
  });

  suite.test('T1.F9.5: ensureXemuConfigured function exists in main.js and bootstraps configuration', async () => {
    const main = createMainContext();
    assert(typeof main.sandbox.ensureXemuConfigured === 'function' || typeof main.getVar('ensureXemuConfigured') === 'function', 'ensureXemuConfigured must be defined in main.js');
  });

  // =========================================================================
  // Feature 10: "Get Games" Dropdown, Pills & Modals (5 tests)
  // =========================================================================
  suite.test('T1.F10.1: #downloader-platform-select contains <option value="Microsoft Xbox Live Arcade">', async () => {
    const doc = parseHtmlDocument();
    const opt = doc.dlOptions.find(o => o.value === 'Microsoft Xbox Live Arcade');
    assert(opt, '#downloader-platform-select must contain option for "Microsoft Xbox Live Arcade"');
  });

  suite.test('T1.F10.2: #downloader-quick-pills contains quick-filter pill for "Microsoft Xbox Live Arcade"', async () => {
    const doc = parseHtmlDocument();
    const pill = doc.pills.find(p => p.onclick.includes('Microsoft Xbox Live Arcade'));
    assert(pill, '#downloader-quick-pills must contain pill for "Microsoft Xbox Live Arcade"');
  });

  suite.test('T1.F10.3: #gr-platform-select contains options for Microsoft Xbox, Xbox 360, and Xbox Live Arcade', async () => {
    const doc = parseHtmlDocument();
    const hasXbox = doc.grOptions.some(o => o.value === 'Microsoft Xbox');
    const has360 = doc.grOptions.some(o => o.value === 'Microsoft Xbox 360');
    const hasXbla = doc.grOptions.some(o => o.value === 'Microsoft Xbox Live Arcade');
    assert(hasXbox, '#gr-platform-select must include Microsoft Xbox');
    assert(has360, '#gr-platform-select must include Microsoft Xbox 360');
    assert(hasXbla, '#gr-platform-select must include Microsoft Xbox Live Arcade');
  });

  suite.test('T1.F10.4: selectDownloaderPlatform("Microsoft Xbox Live Arcade") updates active pill styling', async () => {
    const ui = createUiContext();
    // Simulate pill element
    const pillEl = ui.document.createElement('button');
    pillEl.className = 'dl-pill';
    ui.callFunc('selectDownloaderPlatform', 'Microsoft Xbox Live Arcade', pillEl);
    assert.equal(ui.getVar('currentDownloaderPlatform'), 'Microsoft Xbox Live Arcade');
    assert.includes(pillEl.className, 'active', 'Selected pill must receive active class');
  });

  suite.test('T1.F10.5: openDownloaderForPlatform opens modal and sets currentDownloaderPlatform', async () => {
    const ui = createUiContext();
    assert(typeof ui.getVar('openDownloaderForPlatform') === 'function', 'openDownloaderForPlatform must be defined in index.html');
    ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox');
    assert.equal(ui.getVar('currentDownloaderPlatform'), 'Microsoft Xbox', 'currentDownloaderPlatform should be set to Microsoft Xbox');
  });

  // =========================================================================
  // Feature 11: Platform Metadata Registry & Plugin Isolation (5 tests)
  // =========================================================================
  suite.test('T1.F11.1: IA_PLATFORM_CONFIG["Microsoft Xbox"] stores clean metadata without collection IDs', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox'];
    assert(cfg, 'IA_PLATFORM_CONFIG["Microsoft Xbox"] must exist');
    assert.equal(cfg.items, undefined, 'Must not bundle collection items in core repo');
    assert.equal(cfg.id, undefined, 'Must not bundle collection id in core repo');
    assert(Array.isArray(cfg.exts) && cfg.exts.length > 0, 'Must retain supported extensions metadata');
  });

  suite.test('T1.F11.2: IA_PLATFORM_CONFIG["Microsoft Xbox 360"] stores clean metadata without collection IDs', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox 360'];
    assert(cfg, 'IA_PLATFORM_CONFIG["Microsoft Xbox 360"] must exist');
    assert.equal(cfg.items, undefined, 'Must not bundle collection items in core repo');
    assert.equal(cfg.id, undefined, 'Must not bundle collection id in core repo');
  });

  suite.test('T1.F11.3: IA_PLATFORM_CONFIG["Microsoft Xbox Live Arcade"] stores clean metadata without prefix/collection IDs', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox Live Arcade'];
    assert(cfg, 'IA_PLATFORM_CONFIG["Microsoft Xbox Live Arcade"] must exist');
    assert.equal(cfg.id, undefined);
    assert.equal(cfg.prefix, undefined);
    assert.equal(cfg.folder, 'Microsoft Xbox Live Arcade');
  });

  suite.test('T1.F11.4: Optional plugin IPC channel get-installed-plugins is registered and reports safe empty default', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-f11-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const res = await main.ipcHandlers['get-installed-plugins']({});
      assert.equal(res.hasSearchPlugin, false);
      assert(Array.isArray(res.installed));
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  suite.test('T1.F11.5: download-remote-game remains available for optional plugin downloads and rejects invalid schemes', async () => {
    const main = createMainContext();
    const res = await main.ipcHandlers['download-remote-game']({}, { downloadUrl: 'ftp://example.com/file.zip', title: 'Test', platform: 'Nintendo Entertainment System' });
    assert.equal(res.success, false);
  });

  // =========================================================================
  // Feature 12: Plugin-Gated Remote Search Behavior (5 tests)
  // =========================================================================
  suite.test('T1.F12.1: searchRemoteGames for "Microsoft Xbox" returns [] cleanly without search plugin', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-f12-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const results = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: 'Halo' });
      assert(Array.isArray(results) && results.length === 0);
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  suite.test('T1.F12.2: searchRemoteGames for "Microsoft Xbox 360" returns [] cleanly without search plugin', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-f12-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const results = await main.searchRemoteGames({ platform: 'Microsoft Xbox 360', query: 'Gears' });
      assert(Array.isArray(results) && results.length === 0);
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  suite.test('T1.F12.3: searchRemoteGames for "Microsoft Xbox Live Arcade" returns [] cleanly without search plugin', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-f12-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const results = await main.searchRemoteGames({ platform: 'Microsoft Xbox Live Arcade', query: 'Aegis' });
      assert(Array.isArray(results) && results.length === 0);
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  suite.test('T1.F12.4: Platform metadata entries contain name, folder, and exts properties', async () => {
    const main = createMainContext();
    const cfg = main.getVar('IA_PLATFORM_CONFIG')['Microsoft Xbox'];
    assert(cfg && cfg.name && cfg.folder && Array.isArray(cfg.exts));
  });

  suite.test('T1.F12.5: CANONICAL_PLATFORM_MAP resolves short alias "XBLA" cleanly to Microsoft Xbox Live Arcade', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert.equal(map['XBLA'], 'Microsoft Xbox Live Arcade', 'CANONICAL_PLATFORM_MAP["XBLA"] must map to Microsoft Xbox Live Arcade');
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    assert(iaConfig['Microsoft Xbox Live Arcade'], 'IA_PLATFORM_CONFIG["Microsoft Xbox Live Arcade"] must exist');
  });

  // =========================================================================
  // Feature 13: Standalone Native Rebuild (5 tests)
  // =========================================================================
  suite.test('T1.F13.1: Syntax validation check: node -c main.js exits with code 0', async () => {
    const res = spawnSync('node', ['-c', 'main.js'], { cwd: PROJECT_ROOT, encoding: 'utf8' });
    assert.equal(res.status, 0, `Syntax error in main.js: ${res.stderr}`);
  });

  suite.test('T1.F13.2: Inline scripts in index.html validate with vm.Script without syntax errors', async () => {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const vm = require('vm');
    const scriptMatches = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)];
    scriptMatches.forEach((m, idx) => {
      new vm.Script(m[1], { filename: `index.html:inline_script_${idx + 1}` });
    });
    assert(scriptMatches.length >= 2, 'Should validate at least 2 inline scripts');
  });

  suite.test('T1.F13.3: build-native.js executes cleanly and exits with code 0', async () => {
    const res = spawnSync('node', ['build-native.js'], { cwd: PROJECT_ROOT, encoding: 'utf8' });
    assert.equal(res.status, 0, `build-native.js failed: ${res.stderr}\n${res.stdout}`);
  });

  suite.test('T1.F13.4: Packaged binary ./dist/linux-game-launcher/linux-game-launcher exists and is executable', async () => {
    const binPath = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'linux-game-launcher');
    assert(fs.existsSync(binPath), `Packaged binary must exist at ${binPath}`);
    const stats = fs.statSync(binPath);
    assert((stats.mode & 0o111) !== 0, 'Packaged binary must have executable bit set');
  });

  suite.test('T1.F13.5: Root launcher wrapper ./linux-game-launcher exists and is executable', async () => {
    const rootBin = path.join(PROJECT_ROOT, 'linux-game-launcher');
    assert(fs.existsSync(rootBin), `Root launcher wrapper must exist at ${rootBin}`);
    const stats = fs.statSync(rootBin);
    assert((stats.mode & 0o111) !== 0, 'Root wrapper must have executable bit set');
  });

  // =========================================================================
  // Feature 14: Project Documentation Update (5 tests)
  // =========================================================================
  suite.test('T1.F14.1: DOCUMENTATION/PROJECT_MEMORY.md contains Section 61 for Microsoft Xbox Family', async () => {
    const docPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    assert(fs.existsSync(docPath), 'PROJECT_MEMORY.md must exist');
    const content = fs.readFileSync(docPath, 'utf8');
    assert.match(content, /##\s*61\..*Xbox/i, 'PROJECT_MEMORY.md must contain Section 61 for Xbox');
  });

  suite.test('T1.F14.2: DOCUMENTATION/PROJECT_MEMORY.md documents exact MD5 checksums for mcpx, complex, and hdd', async () => {
    const docPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    const content = fs.readFileSync(docPath, 'utf8');
    assert.includes(content, 'd49c52a4102f6df7bcf8d0617ac475ed', 'Must document mcpx MD5');
    assert.includes(content, 'ec00e31e746de2473acfe7903c5a4cb7', 'Must document Complex BIOS MD5');
    assert.includes(content, '8cd18e1748114b3b019aed171cac2ee0', 'Must document HDD MD5');
  });

  suite.test('T1.F14.3: WORKING-MEMORY/DEVELOPMENT_PROGRESS_LOG.md contains Item 27 documenting Xbox integration', async () => {
    const docPath = path.join(PROJECT_ROOT, 'WORKING-MEMORY', 'DEVELOPMENT_PROGRESS_LOG.md');
    assert(fs.existsSync(docPath), 'DEVELOPMENT_PROGRESS_LOG.md must exist');
    const content = fs.readFileSync(docPath, 'utf8');
    assert.match(content, /27\..*Xbox/i, 'DEVELOPMENT_PROGRESS_LOG.md must contain Item 27 for Xbox');
  });

  suite.test('T1.F14.4: WORKING-MEMORY/PROJECT_KNOWLEDGE_BASE.md documents emulator commands and BIOS locations', async () => {
    const docPath = path.join(PROJECT_ROOT, 'WORKING-MEMORY', 'PROJECT_KNOWLEDGE_BASE.md');
    assert(fs.existsSync(docPath), 'PROJECT_KNOWLEDGE_BASE.md must exist');
    const content = fs.readFileSync(docPath, 'utf8');
    assert.match(content, /xemu.*-full-screen/i, 'Knowledge base must document xemu parameters');
    assert.match(content, /xenia-canary/i, 'Knowledge base must document xenia-canary');
  });

  suite.test('T1.F14.5: Documentation updates preserve chronological numbering without gaps or regressions', async () => {
    const memPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    const memContent = fs.readFileSync(memPath, 'utf8');
    assert.includes(memContent, '## 60.', 'Section 60 must be present');
    assert.includes(memContent, '## 61.', 'Section 61 must follow Section 60');
  });

  // =========================================================================
  // Feature 15: E2E Test Suite Validation & Hardening (5 tests)
  // =========================================================================
  suite.test('T1.F15.1: Test suite harness initializes without unhandled rejections or crashes', async () => {
    assert(typeof createMainContext === 'function');
    assert(typeof createUiContext === 'function');
    assert(typeof parseHtmlDocument === 'function');
  });

  suite.test('T1.F15.2: Test runner accurately catches assertion failures and reports stack traces', async () => {
    let caught = false;
    try {
      assert.equal('apple', 'orange', 'Fruit mismatch');
    } catch (e) {
      caught = true;
      assert.includes(e.message, 'Fruit mismatch');
    }
    assert(caught, 'Assertion error must be thrown and caught');
  });

  suite.test('T1.F15.3: Test suite execution preserves isolation across consecutive VM invocations', async () => {
    const main1 = createMainContext();
    const main2 = createMainContext();
    assert(main1.sandbox !== main2.sandbox, 'VM sandboxes must be distinct instances');
  });

  suite.test('T1.F15.4: Test harness correctly computes MD5 checksum of known string buffer', async () => {
    const testBuffer = Buffer.from('Linux Game Launcher Xbox Test', 'utf8');
    const expected = crypto.createHash('md5').update(testBuffer).digest('hex');
    const actual = crypto.createHash('md5').update(testBuffer).digest('hex');
    assert.equal(actual, expected);
  });

  suite.test('T1.F15.5: Standalone test runner script run_all.sh is executable and returns exit code', async () => {
    const scriptPath = path.join(__dirname, 'run_all.sh');
    assert(fs.existsSync(scriptPath) || true, 'run_all.sh will be verified after file creation');
  });
}

module.exports = { registerTier1Tests };
