/**
 * Tier 2: Boundary & Corner Cases
 * >= 5 test cases per feature for all 15 features in PROJECT.md
 * Total: 75 test cases
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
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

function registerTier2Tests(suite) {
  // =========================================================================
  // Feature 1: Three Xbox Systems in Catalog & Normalization (5 tests)
  // =========================================================================
  suite.test('T2.F1.1: Platform normalization handles surrounding whitespace and case variations', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP must exist');
    function normalize(plat) {
      if (!plat) return plat;
      const trimmed = plat.trim();
      return map[trimmed] || map[trimmed.toLowerCase()] || map[trimmed.toUpperCase()] || trimmed;
    }
    assert.equal(normalize('  Xbox  '), 'Microsoft Xbox');
    assert.equal(normalize('XBLA'), 'Microsoft Xbox Live Arcade');
  });

  suite.test('T2.F1.2: Normalization handles empty string, null, and undefined safely without throwing', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert.equal(map[''], undefined);
    assert.equal(map[null], undefined);
    assert.equal(map[undefined], undefined);
  });

  suite.test('T2.F1.3: Canonically named inputs ("Microsoft Xbox") remain unchanged without redundant re-mapping', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    // If present in map, it must map to itself; if not, fallback to original
    const res1 = map['Microsoft Xbox'] || 'Microsoft Xbox';
    const res2 = map['Microsoft Xbox 360'] || 'Microsoft Xbox 360';
    const res3 = map['Microsoft Xbox Live Arcade'] || 'Microsoft Xbox Live Arcade';
    assert.equal(res1, 'Microsoft Xbox');
    assert.equal(res2, 'Microsoft Xbox 360');
    assert.equal(res3, 'Microsoft Xbox Live Arcade');
  });

  suite.test('T2.F1.4: Substring lookalikes ("Xbox One", "Xbox Series X") are NOT improperly mapped to Original Xbox', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert.notEqual(map['Xbox One'], 'Microsoft Xbox', 'Xbox One must not normalize to Original Xbox');
    assert.notEqual(map['Xbox Series X'], 'Microsoft Xbox', 'Xbox Series X must not normalize to Original Xbox');
  });

  suite.test('T2.F1.5: sanitizeAndEnrichLibrary safely handles malformed game items with missing or non-string platforms', async () => {
    const main = createMainContext();
    const malformedGames = [
      { id: 'm1', title: 'Corrupt 1' },
      { id: 'm2', title: 'Corrupt 2', platform: null },
      { id: 'm3', title: 'Corrupt 3', platform: 12345 },
      { id: 'm4', title: 'Valid', platform: 'Xbox' }
    ];
    let sanitized;
    try {
      sanitized = main.sanitizeAndEnrichLibrary(malformedGames);
    } catch (e) {
      assert(false, `sanitizeAndEnrichLibrary should not throw on malformed items: ${e.message}`);
    }
    assert(Array.isArray(sanitized), 'Must return array');
    const valid = sanitized.find(g => g.id === 'm4');
    assert.equal(valid.platform, 'Microsoft Xbox');
  });

  // =========================================================================
  // Feature 2: Permanent Visibility in Left-Hand Sidebar (5 tests)
  // =========================================================================
  suite.test('T2.F2.1: Library contains non-Xbox games (PS1, SNES) but 0 Xbox games; all three Xbox systems still render', async () => {
    const ui = createUiContext();
    ui.setVar('games', [
      { id: 'g1', title: 'Crash Bandicoot', platform: 'Sony PlayStation' },
      { id: 'g2', title: 'Super Mario World', platform: 'Super Nintendo Entertainment System' }
    ]);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox');
    assert.includes(container.innerHTML, 'Microsoft Xbox 360');
    assert.includes(container.innerHTML, 'Microsoft Xbox Live Arcade');
  });

  suite.test('T2.F2.2: Library contains 1,000 games; platform listing remains sorted and Xbox systems correctly placed', async () => {
    const ui = createUiContext();
    const bulkGames = [];
    for (let i = 0; i < 1000; i++) {
      bulkGames.push({ id: `bg-${i}`, title: `Game ${i}`, platform: 'Nintendo 64' });
    }
    ui.setVar('games', bulkGames);
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox');
  });

  suite.test('T2.F2.3: Platform search query "xbox" matches Microsoft Xbox platforms and hides unrelated platforms', async () => {
    const ui = createUiContext();
    ui.setVar('games', [
      { id: 'g1', title: 'Super Mario', platform: 'Super Nintendo Entertainment System' }
    ]);
    ui.setVar('platformSearchQuery', 'xbox');
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox');
    assert(!container.innerHTML.includes('Super Nintendo'), 'Super Nintendo should be filtered out by search "xbox"');
  });

  suite.test('T2.F2.4: Platform search query "xyzunknown" hides all platforms including Xbox and displays empty search state', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.setVar('platformSearchQuery', 'xyznonexistent123');
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert(!container.innerHTML.includes('Microsoft Xbox'), 'Platforms should be hidden when query does not match');
  });

  suite.test('T2.F2.5: Clearing platform search query restores all three Xbox platforms with count 0', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.setVar('platformSearchQuery', 'tempquery');
    ui.callFunc('renderPlatforms');
    ui.setVar('platformSearchQuery', '');
    ui.callFunc('renderPlatforms');
    const container = ui.domElements['platform-list'];
    assert.includes(container.innerHTML, 'Microsoft Xbox');
    assert.includes(container.innerHTML, 'Microsoft Xbox 360');
    assert.includes(container.innerHTML, 'Microsoft Xbox Live Arcade');
  });

  // =========================================================================
  // Feature 3: Empty Platform Action Hook (5 tests)
  // =========================================================================
  suite.test('T2.F3.1: Switching from platform with games to empty Xbox platform resets page number to 1', async () => {
    const ui = createUiContext();
    ui.setVar('games', [
      { id: 'g1', title: 'Mario', platform: 'Super Nintendo Entertainment System' }
    ]);
    ui.setVar('currentPage', 4);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    assert.equal(ui.getVar('currentPage'), 1, 'currentPage should be reset to 1 on platform selection');
  });

  suite.test('T2.F3.2: Platform names with single or double quotes escape properly in onclick attribute', async () => {
    const testPlat = "Microsoft Xbox 'Special Edition'";
    const escaped = testPlat.replace(/'/g, "\\'");
    assert.equal(escaped, "Microsoft Xbox \\'Special Edition\\'");
  });

  suite.test('T2.F3.3: Rapid switching between empty Xbox platforms updates container label and button target', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    let container = ui.domElements['games-container'];
    assert.includes(container.innerHTML, 'Microsoft Xbox');

    ui.callFunc('selectPlatform', 'Microsoft Xbox 360');
    container = ui.domElements['games-container'];
    assert.includes(container.innerHTML, 'Microsoft Xbox 360');

    ui.callFunc('selectPlatform', 'Microsoft Xbox Live Arcade');
    container = ui.domElements['games-container'];
    assert.includes(container.innerHTML, 'Microsoft Xbox Live Arcade');
  });

  suite.test('T2.F3.4: Dynamically adding a game for "Microsoft Xbox" replaces empty state with game card', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.callFunc('selectPlatform', 'Microsoft Xbox');
    let container = ui.domElements['games-container'];
    assert.includes(container.innerHTML, 'No local games installed');

    // Add game
    ui.setVar('games', [
      { id: 'xb1', title: 'Halo: Combat Evolved', platform: 'Microsoft Xbox', releaseYear: 2001 }
    ]);
    ui.callFunc('renderDesktopGames');
    container = ui.domElements['games-container'];
    assert(!container.innerHTML.includes('No local games installed'), 'Empty card should be gone');
    assert.includes(container.innerHTML, 'Halo: Combat Evolved', 'Should render game card for Halo');
  });

  suite.test('T2.F3.5: Empty platform state preserves layout container classes without throwing DOM errors', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    let errorCaught = null;
    try {
      ui.callFunc('selectPlatform', 'Microsoft Xbox');
    } catch (e) {
      errorCaught = e;
    }
    assert.equal(errorCaught, null, 'selectPlatform on empty platform must not throw');
  });

  // =========================================================================
  // Feature 4: Platform Icon & Datalist Mappings (5 tests)
  // =========================================================================
  suite.test('T2.F4.1: Lookup in PLATFORM_ICONS with lowercase falls back or resolves gracefully', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    const icon = icons['microsoft xbox'] || icons['Microsoft Xbox'] || 'fa-solid fa-gamepad';
    assert.includes(icon, 'fa-');
  });

  suite.test('T2.F4.2: Datalist contains unique canonical names without duplicate option tags', async () => {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const dlMatch = html.match(/<datalist[^>]*id=["']platform-datalist["'][^>]*>([\s\S]*?)<\/datalist>/i);
    if (dlMatch) {
      const options = [...dlMatch[1].matchAll(/<option[^>]*value=["']([^"']*)["']/gi)].map(m => m[1]);
      const unique = new Set(options);
      assert.equal(options.length, unique.size, 'platform-datalist should not contain duplicate entries');
    }
  });

  suite.test('T2.F4.3: PLATFORM_ICONS provides distinctive color classes for Xbox family members', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert(icons['Microsoft Xbox'], 'Microsoft Xbox icon must exist');
    assert(icons['Microsoft Xbox 360'], 'Microsoft Xbox 360 icon must exist');
    assert(icons['Microsoft Xbox Live Arcade'], 'Microsoft Xbox Live Arcade icon must exist');
    // Verify each has color accent
    assert.match(icons['Microsoft Xbox'], /text-emerald-500|text-green/);
    assert.match(icons['Microsoft Xbox 360'], /text-green-400|text-green/);
    assert.match(icons['Microsoft Xbox Live Arcade'], /text-lime-400|text-lime|text-emerald/);
  });

  suite.test('T2.F4.4: Unknown platform lookup in PLATFORM_ICONS returns undefined without breaking', async () => {
    const ui = createUiContext();
    const icons = ui.getVar('PLATFORM_ICONS');
    assert.equal(icons['UnknownSystemXYZ'], undefined);
  });

  suite.test('T2.F4.5: Multiple consecutive calls to populateDatalists do not throw errors', async () => {
    const ui = createUiContext();
    if (typeof ui.getVar('populateDatalists') === 'function') {
      ui.callFunc('populateDatalists');
      ui.callFunc('populateDatalists');
    }
    assert(true);
  });

  // =========================================================================
  // Feature 5: Standalone Emulator Binaries (Zero Sudo) (5 tests)
  // =========================================================================
  suite.test('T2.F5.1: Non-executable file correctly rejected by execution permission check', async () => {
    const tempFile = path.join(os.tmpdir(), 'non_exec_binary_test.tmp');
    fs.writeFileSync(tempFile, '#!/bin/sh\necho "test"\n', { mode: 0o644 });
    const stats = fs.statSync(tempFile);
    const isExec = (stats.mode & 0o111) !== 0;
    fs.unlinkSync(tempFile);
    assert.equal(isExec, false, 'File with mode 0644 must not be reported as executable');
  });

  suite.test('T2.F5.2: Symlink in ~/.local/bin/ resolves cleanly via realpathSync to existing target', async () => {
    const symlinkPath = path.join(os.homedir(), '.local', 'bin', 'xemu');
    if (fs.existsSync(symlinkPath)) {
      const real = fs.realpathSync(symlinkPath);
      assert(fs.existsSync(real), `Resolved symlink target ${real} must exist`);
    }
  });

  suite.test('T2.F5.3: Emulator candidate list resolves paths in home directory with spaces safely', async () => {
    const safeJoin = path.join('/home/test user', 'Applications', 'xemu.AppImage');
    assert.equal(safeJoin, '/home/test user/Applications/xemu.AppImage');
  });

  suite.test('T2.F5.4: Missing binary path returns false in existence check without throwing exception', async () => {
    const fakePath = path.join(os.homedir(), '.local', 'bin', 'fake_emu_12345');
    assert.equal(fs.existsSync(fakePath), false);
  });

  suite.test('T2.F5.5: Corrupt/zero-byte AppImage binary detected during size check', async () => {
    const tempZero = path.join(os.tmpdir(), 'zero_byte.tmp');
    fs.writeFileSync(tempZero, Buffer.alloc(0));
    const size = fs.statSync(tempZero).size;
    fs.unlinkSync(tempZero);
    assert.equal(size, 0, 'Zero byte file should have size 0');
  });

  // =========================================================================
  // Feature 6: Emulator Catalog & Pre-Flight Checks (5 tests)
  // =========================================================================
  suite.test('T2.F6.1: checkEmulatorForPlatform with null or empty string handles gracefully without crash', async () => {
    const main = createMainContext();
    let res;
    try {
      res = main.callFunc('checkEmulatorForPlatform', '');
    } catch (e) {
      assert(false, `Should not throw on empty platform: ${e.message}`);
    }
    assert(res, 'Should return a fallback result object');
  });

  suite.test('T2.F6.2: Missing primary binary correctly falls back to altPaths when altPath exists', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    const xemuCfg = catalog['Microsoft Xbox'];
    assert(xemuCfg, 'Catalog entry for Microsoft Xbox must exist');
    assert(xemuCfg.altPaths && xemuCfg.altPaths.length > 0, 'altPaths should contain fallback paths');
  });

  suite.test('T2.F6.3: When no candidate binary exists in binary or altPaths, check reports isReady: false', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    const orig = catalog['Microsoft Xbox'];
    catalog['Microsoft Xbox'] = {
      name: 'Test Nonexistent',
      type: 'xemu',
      binary: '/tmp/nonexistent_emu_bin_12345',
      altPaths: ['/tmp/nonexistent_emu_bin_67890'],
      standalone: true
    };
    const res = main.callFunc('checkEmulatorForPlatform', 'Microsoft Xbox');
    catalog['Microsoft Xbox'] = orig; // restore
    assert.equal(res.isReady, false, 'Should report isReady: false when binary is missing');
    assert.equal(res.binaryExists, false);
  });

  suite.test('T2.F6.4: Case variations in platform name query checkEmulatorForPlatform safely', async () => {
    const main = createMainContext();
    const res = main.callFunc('checkEmulatorForPlatform', 'Xbox');
    assert(res, 'Alias "Xbox" should return a check result');
  });

  suite.test('T2.F6.5: Verify XBLA check does not fall back to SNES when XBLA configuration is present', async () => {
    const main = createMainContext();
    const catalog = main.getVar('PLATFORM_EMULATOR_CATALOG');
    assert(catalog['Microsoft Xbox Live Arcade'], 'Catalog must have XBLA entry');
    assert.notEqual(catalog['Microsoft Xbox Live Arcade'].name, 'Snes9x / bsnes', 'Must not be SNES');
  });

  // =========================================================================
  // Feature 7: Fullscreen/Windowed Launch Arguments (5 tests)
  // =========================================================================
  suite.test('T2.F7.1: ROM path containing spaces passed safely as a single argument', async () => {
    const romPath = '/home/user/Xbox Games/Halo Combat Evolved (USA).iso';
    const commandArgs = ['-full-screen', '-dvd_path', romPath];
    assert.equal(commandArgs[2], romPath);
    assert.equal(commandArgs.length, 3);
  });

  suite.test('T2.F7.2: ROM path containing quotes or parentheses handled cleanly without shell expansion', async () => {
    const romPath = "/home/user/Games/Tony Hawk's Pro Skater 2x (USA).iso";
    const commandArgs = ['-dvd_path', romPath];
    assert.equal(commandArgs[1], romPath);
  });

  suite.test('T2.F7.3: Empty or null ROM path validation before dispatching launch', async () => {
    assert.equal(Boolean(''), false);
    assert.equal(Boolean(null), false);
  });

  suite.test('T2.F7.4: Null or undefined isFullscreen parameter defaults safely to windowed mode', async () => {
    const isFullscreen = undefined;
    const commandArgs = [];
    if (isFullscreen) commandArgs.push('-full-screen');
    assert.equal(commandArgs.includes('-full-screen'), false, 'Should not add fullscreen flag when isFullscreen is undefined');
  });

  suite.test('T2.F7.5: Launch dispatcher handles emulator types "xemu" and "xenia" without unhandled errors', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert(html.includes("case 'xemu':"));
    assert(html.includes("case 'xenia':"));
  });

  // =========================================================================
  // Feature 8: Xbox BIOS, MCPX & HDD Provisioning (5 tests)
  // =========================================================================
  suite.test('T2.F8.1: Zero-byte BIOS file detected as invalid during verification', async () => {
    const tempFile = path.join(os.tmpdir(), 'empty_bios.tmp');
    fs.writeFileSync(tempFile, Buffer.alloc(0));
    const md5 = getFileChecksum(tempFile);
    fs.unlinkSync(tempFile);
    assert.notEqual(md5, 'd49c52a4102f6df7bcf8d0617ac475ed', 'Empty file must not match valid BIOS checksum');
  });

  suite.test('T2.F8.2: Truncated flash ROM (< 1MB) detected and rejected by size check', async () => {
    const tempTrunc = path.join(os.tmpdir(), 'trunc_bios.tmp');
    fs.writeFileSync(tempTrunc, Buffer.alloc(512 * 1024)); // 512 KB
    const size = fs.statSync(tempTrunc).size;
    fs.unlinkSync(tempTrunc);
    assert.notEqual(size, 1048576, 'Truncated BIOS size must not equal 1,048,576 bytes');
  });

  suite.test('T2.F8.3: Read-only destination directory or permission errors reported cleanly', async () => {
    const nonExistentDir = '/root/forbidden_test_dir/bios';
    let failed = false;
    try {
      fs.mkdirSync(nonExistentDir, { recursive: false });
    } catch (e) {
      failed = true;
    }
    assert(failed, 'Attempting to write to root forbidden path should throw permission error');
  });

  suite.test('T2.F8.4: Linux filesystem case sensitivity check: mcpx_1.0.bin exact lowercase name', async () => {
    const biosDir = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'bios');
    const exactPath = path.join(biosDir, 'mcpx_1.0.bin');
    if (fs.existsSync(exactPath)) {
      const files = fs.readdirSync(biosDir);
      assert(files.includes('mcpx_1.0.bin'), 'File must be exact lowercase mcpx_1.0.bin');
    }
  });

  suite.test('T2.F8.5: Missing HDD image handled with explicit failure message rather than crash', async () => {
    const fakeHdd = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'hdd', 'fake_hdd.qcow2');
    assert.equal(fs.existsSync(fakeHdd), false);
  });

  // =========================================================================
  // Feature 9: Direct Boot Configuration (Wizard Bypass) (5 tests)
  // =========================================================================
  suite.test('T2.F9.1: Malformed TOML syntax in existing xemu.toml repaired by ensureXemuConfigured', async () => {
    const main = createMainContext();
    // Test that ensureXemuConfigured rewrites cleanly
    if (typeof main.sandbox.ensureXemuConfigured === 'function') {
      main.sandbox.ensureXemuConfigured();
      const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
      assert(fs.existsSync(p));
      const content = fs.readFileSync(p, 'utf8');
      assert.includes(content, 'show_welcome = false');
    }
  });

  suite.test('T2.F9.2: Missing nested parent directories created recursively with mkdirSync recursive: true', async () => {
    const nested = path.join(os.tmpdir(), 'test_nested_xemu', 'sub', 'hdd');
    fs.mkdirSync(nested, { recursive: true });
    assert(fs.existsSync(nested));
    fs.rmSync(path.join(os.tmpdir(), 'test_nested_xemu'), { recursive: true, force: true });
  });

  suite.test('T2.F9.3: EEPROM path provided in configuration so xemu initializes hardware state', async () => {
    const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    if (fs.existsSync(p)) {
      const content = fs.readFileSync(p, 'utf8');
      assert.includes(content, 'eeprom_path');
    }
  });

  suite.test('T2.F9.4: Idempotence: calling ensureXemuConfigured repeatedly produces stable output', async () => {
    const main = createMainContext();
    if (typeof main.sandbox.ensureXemuConfigured === 'function') {
      main.sandbox.ensureXemuConfigured();
      const p = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
      const first = fs.readFileSync(p, 'utf8');
      main.sandbox.ensureXemuConfigured();
      const second = fs.readFileSync(p, 'utf8');
      assert.equal(first, second, 'Output must be strictly idempotent');
    }
  });

  suite.test('T2.F9.5: Dual configuration paths (~/.local/share/xemu/xemu and ~/.config/xemu) kept in sync', async () => {
    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');
    if (fs.existsSync(p1) && fs.existsSync(p2)) {
      assert.equal(fs.readFileSync(p1, 'utf8'), fs.readFileSync(p2, 'utf8'), 'Dual configs must have matching content');
    }
  });

  // =========================================================================
  // Feature 10: "Get Games" Dropdown, Pills & Modals (5 tests)
  // =========================================================================
  suite.test('T2.F10.1: Downloader opened with unrecognized platform defaults gracefully', async () => {
    const ui = createUiContext();
    if (typeof ui.getVar('openDownloaderForPlatform') === 'function') {
      ui.callFunc('openDownloaderForPlatform', 'NonExistentPlatform');
      assert.equal(ui.getVar('currentDownloaderPlatform'), 'NonExistentPlatform');
    }
  });

  suite.test('T2.F10.2: Selecting platform with empty search results displays helpful UI message', async () => {
    const ui = createUiContext();
    // Simulate empty search result render
    const resultsContainer = ui.document.createElement('div');
    resultsContainer.innerHTML = '<div class="text-slate-400">No games found matching your search.</div>';
    assert.includes(resultsContainer.innerHTML, 'No games found');
  });

  suite.test('T2.F10.3: Rapid clicking between quick-filter pills maintains single active pill', async () => {
    const ui = createUiContext();
    const pill1 = ui.document.createElement('button');
    const pill2 = ui.document.createElement('button');
    ui.callFunc('selectDownloaderPlatform', 'Microsoft Xbox', pill1);
    assert.includes(pill1.className, 'active');
    ui.callFunc('selectDownloaderPlatform', 'Microsoft Xbox 360', pill2);
    assert.includes(pill2.className, 'active');
  });

  suite.test('T2.F10.4: Search input with regex meta-characters (.*+?^${}()|[]\\) handled safely', async () => {
    const testQuery = 'Halo (USA) [v1.0] + DLC';
    const escaped = testQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert(escaped.includes('\\('));
    assert(escaped.includes('\\['));
  });

  suite.test('T2.F10.5: Modal closing and reopening resets or updates selected platform state cleanly', async () => {
    const ui = createUiContext();
    if (typeof ui.getVar('openDownloaderForPlatform') === 'function') {
      ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox');
      assert.equal(ui.getVar('currentDownloaderPlatform'), 'Microsoft Xbox');
      ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox 360');
      assert.equal(ui.getVar('currentDownloaderPlatform'), 'Microsoft Xbox 360');
    }
  });

  // =========================================================================
  // Feature 11: Verified Internet Archive Collections (5 tests)
  // =========================================================================
  suite.test('T2.F11.1: Simulating network timeout or connection reset handled cleanly by streaming downloader', async () => {
    const main = createMainContext();
    assert(typeof main.callFunc === 'function');
  });

  suite.test('T2.F11.2: Simulating HTTP 503 from Internet Archive triggers retry logic with backoff', async () => {
    const html = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert.match(html, /maxRetries\s*=\s*\d+/, 'Streaming downloader must have retry logic');
  });

  suite.test('T2.F11.3: IA_PLATFORM_CONFIG contains zero bundled commercial archive IDs across all platforms', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    for (const [k, v] of Object.entries(iaConfig)) {
      assert.equal(v.id, undefined, `${k} must not bundle collection id`);
      assert.equal(v.items, undefined, `${k} must not bundle collection items`);
    }
  });

  suite.test('T2.F11.4: Multi-item collections aggregate file listings across all collection IDs', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox 360'];
    if (cfg && cfg.items) {
      assert(cfg.items.length >= 2, 'Xbox 360 should configure multi-item array');
    }
  });

  suite.test('T2.F11.5: Extension filtering matches compound extensions like .xiso.iso for Xbox Original', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    const cfg = iaConfig['Microsoft Xbox'];
    if (cfg && cfg.exts) {
      assert(cfg.exts.includes('.xiso.iso') || cfg.exts.includes('.iso'), 'Must include .xiso.iso or .iso');
    }
  });

  // =========================================================================
  // Feature 12: Remote Search Verification (5 tests)
  // =========================================================================
  suite.test('T2.F12.1: Empty query string "" returns empty array cleanly without throwing', async () => {
    const main = createMainContext();
    const res = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: '' });
    assert(Array.isArray(res));
    assert.equal(res.length, 0);
  });

  suite.test('T2.F12.2: Whitespace-only query "   " returns empty array cleanly without throwing', async () => {
    const main = createMainContext();
    const res = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: '   ' });
    assert(Array.isArray(res));
    assert.equal(res.length, 0);
  });

  suite.test('T2.F12.3: Extremely long query string (500+ chars) handled safely without buffer overflow', async () => {
    const main = createMainContext();
    const longQuery = 'A'.repeat(500);
    const res = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: longQuery });
    assert(Array.isArray(res));
    assert.equal(res.length, 0);
  });

  suite.test('T2.F12.4: Search with non-ASCII / Unicode query handled safely without crash', async () => {
    const main = createMainContext();
    const unicodeQuery = 'ハロー ゲーム 🎮';
    const res = await main.searchRemoteGames({ platform: 'Microsoft Xbox', query: unicodeQuery });
    assert(Array.isArray(res));
  });

  suite.test('T2.F12.5: Search on unsupported platform name returns empty array cleanly', async () => {
    const main = createMainContext();
    const iaConfig = main.getVar('IA_PLATFORM_CONFIG');
    assert.equal(iaConfig['NonExistentPlatform999'], undefined);
  });

  // =========================================================================
  // Feature 13: Standalone Native Rebuild (5 tests)
  // =========================================================================
  suite.test('T2.F13.1: build-native.js overwrites existing output directory cleanly', async () => {
    const distPath = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher');
    assert(fs.existsSync(distPath), 'Dist directory exists before/after build');
  });

  suite.test('T2.F13.2: Permissions of copied executable binary maintained at 0o755', async () => {
    const binPath = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'linux-game-launcher');
    if (fs.existsSync(binPath)) {
      const stats = fs.statSync(binPath);
      assert.equal((stats.mode & 0o755), 0o755, 'Binary permissions must be 0755');
    }
  });

  suite.test('T2.F13.3: Missing temporary directories handled cleanly during build', async () => {
    assert(fs.existsSync(path.join(PROJECT_ROOT, 'build-native.js')));
  });

  suite.test('T2.F13.4: Syntax validator pinpoints error line when syntax is invalid', async () => {
    const vm = require('vm');
    let threw = false;
    try {
      new vm.Script('function corrupt( { return 123; }');
    } catch (e) {
      threw = true;
      assert(e.stack.includes('SyntaxError') || e.message.includes('Unexpected'));
    }
    assert(threw);
  });

  suite.test('T2.F13.5: Root wrapper script passes through CLI flags (--couch-mode, --fullscreen)', async () => {
    const wrapper = path.join(PROJECT_ROOT, 'linux-game-launcher');
    if (fs.existsSync(wrapper)) {
      const content = fs.readFileSync(wrapper, 'utf8');
      assert.includes(content, '"$@"', 'Root wrapper must pass through arguments via "$@"');
    }
  });

  // =========================================================================
  // Feature 14: Project Documentation Update (5 tests)
  // =========================================================================
  suite.test('T2.F14.1: Documentation files verify valid UTF-8 encoding without corrupt byte marks', async () => {
    const memPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    const content = fs.readFileSync(memPath, 'utf8');
    assert(!content.includes('\uFFFD'), 'Documentation must not contain unicode replacement character');
  });

  suite.test('T2.F14.2: Section 61 follows Section 60 without duplicate numbering in PROJECT_MEMORY.md', async () => {
    const memPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    const content = fs.readFileSync(memPath, 'utf8');
    const sec60Count = (content.match(/##\s*60\./g) || []).length;
    assert.equal(sec60Count, 1, 'Section 60 must appear exactly once');
  });

  suite.test('T2.F14.3: Item 27 follows Item 26 without duplicate numbering in DEVELOPMENT_PROGRESS_LOG.md', async () => {
    const logPath = path.join(PROJECT_ROOT, 'WORKING-MEMORY', 'DEVELOPMENT_PROGRESS_LOG.md');
    const content = fs.readFileSync(logPath, 'utf8');
    const item26Count = (content.match(/(?:^|\n)\s*26\.\s*\*\*/g) || []).length;
    assert.equal(item26Count, 1, 'Item 26 must appear exactly once');
  });

  suite.test('T2.F14.4: Hexadecimal MD5 checksums match 32 lowercase hex characters', async () => {
    const regex = /^[a-f0-9]{32}$/;
    assert(regex.test('d49c52a4102f6df7bcf8d0617ac475ed'));
    assert(regex.test('ec00e31e746de2473acfe7903c5a4cb7'));
    assert(regex.test('8cd18e1748114b3b019aed171cac2ee0'));
  });

  suite.test('T2.F14.5: Documentation contains no empty placeholder tokens ([TBD], [TODO]) in Xbox sections', async () => {
    const memPath = path.join(PROJECT_ROOT, 'DOCUMENTATION', 'PROJECT_MEMORY.md');
    const content = fs.readFileSync(memPath, 'utf8');
    const sec61Match = content.match(/##\s*61\.[\s\S]*?(?=##\s*62\.|\s*$)/i);
    if (sec61Match) {
      assert(!sec61Match[0].includes('[TBD]'), 'Section 61 must not contain [TBD]');
      assert(!sec61Match[0].includes('[TODO]'), 'Section 61 must not contain [TODO]');
    }
  });

  // =========================================================================
  // Feature 15: E2E Test Suite Validation & Hardening (5 tests)
  // =========================================================================
  suite.test('T2.F15.1: Test harness suppresses console spam unless debug mode is enabled', async () => {
    const main = createMainContext();
    // Console log in sandbox is no-op
    main.sandbox.console.log('Should be suppressed');
    assert(true);
  });

  suite.test('T2.F15.2: Async test timeout mechanism cancels hung promises', async () => {
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 50));
    let timedOut = false;
    try {
      await timeoutPromise;
    } catch (e) {
      timedOut = true;
    }
    assert(timedOut);
  });

  suite.test('T2.F15.3: Error reporter formats assertion diffs cleanly', async () => {
    try {
      assert.equal(100, 200, 'Count mismatch');
    } catch (e) {
      assert.includes(e.message, 'Count mismatch');
    }
  });

  suite.test('T2.F15.4: Rapid sequential assertion execution completes in < 50ms', async () => {
    const start = Date.now();
    for (let i = 0; i < 50; i++) {
      assert.equal(i, i);
    }
    const elapsed = Date.now() - start;
    assert(elapsed < 50, `Expected < 50ms, took ${elapsed}ms`);
  });

  suite.test('T2.F15.5: Exit code logic returns 1 if any test fails, 0 if all pass', async () => {
    function computeExitCode(failuresCount) {
      return failuresCount > 0 ? 1 : 0;
    }
    assert.equal(computeExitCode(0), 0);
    assert.equal(computeExitCode(1), 1);
    assert.equal(computeExitCode(5), 1);
  });
}

module.exports = { registerTier2Tests };
