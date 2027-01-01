/**
 * Milestone 6 Phase 2 — Tier 5 Adversarial Coverage Hardening Suite
 *
 * Dedicated empirical test harness for adversarial edge cases, stress testing,
 * and boundary conditions across Microsoft Xbox, Xbox 360, and Xbox Live Arcade:
 *
 * Vector 1: ensureXemuConfigured Adversarial Hardening (malformed TOML, extra sections, CRLF, idempotency)
 * Vector 2: Launch Dispatcher & Shell Metacharacter Resilience (spaces, quotes, injections, fullscreen flags)
 * Vector 3: Archive.org Payload Stress & Edge Cases (malformed JSON, corrupted disk cache, extreme queries)
 * Vector 4: Null, Undefined & Empty State Resilience (primitives, missing fields, unrecognized platforms)
 * Vector 5: Foreign CWD Invocation of Standalone Binary & Wrapper (execution from /tmp, /var/tmp, /)
 * Vector 6: UI Presentation, Search & DOM Edge Cases (regex platform queries, empty states, onclick escaping)
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const cp = require('child_process');
const {
  PROJECT_ROOT,
  MAIN_JS_PATH,
  INDEX_HTML_PATH,
  createMainContext,
  createUiContext,
  probeHttpByteRange,
  getFileChecksum,
  assert
} = require('./e2e/harness');

const results = {
  passed: 0,
  failed: 0,
  findings: []
};

async function test(name, fn) {
  process.stdout.write(`  [RUN] ${name}... `);
  try {
    await fn();
    results.passed++;
    console.log('\x1b[32mPASS\x1b[0m');
  } catch (err) {
    results.failed++;
    console.log('\x1b[31mFAIL\x1b[0m');
    console.log(`    \x1b[31mError:\x1b[0m ${err.message}`);
    results.findings.push({ test: name, error: err.message, stack: err.stack });
  }
}

// Helper to instantiate main.js with an intercepted launchHandler and child_process.spawn
function createLaunchTestContext() {
  const code = fs.readFileSync(MAIN_JS_PATH, 'utf8');
  let launchHandler = null;
  const spawnedCommands = [];

  const customCp = Object.create(cp);
  customCp.spawn = function(cmd, args, opts) {
    const proc = {
      pid: 88888,
      stdout: { on: () => {} },
      stderr: { on: () => {} },
      on: () => {},
      killed: false
    };
    spawnedCommands.push({ cmd, args, opts, proc });
    return proc;
  };

  const electronMock = {
    app: {
      on: () => {},
      whenReady: () => Promise.resolve(),
      getPath: () => os.tmpdir(),
      quit: () => {}
    },
    BrowserWindow: class {
      constructor() {
        this.webContents = { send: () => {} };
      }
      loadFile() {}
      on() {}
      once() {}
      maximize() {}
      minimize() {}
      restore() {}
      focus() {}
    },
    ipcMain: {
      handle: () => {},
      on: (channel, fn) => {
        if (channel === 'launch-game') launchHandler = fn;
      }
    },
    dialog: { showOpenDialog: () => Promise.resolve({ canceled: true }) },
    screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1920, height: 1080 } }) },
    shell: { openPath: () => Promise.resolve() }
  };

  const sandbox = {
    require: (id) => {
      if (id === 'electron') return electronMock;
      if (id === 'child_process') return customCp;
      return require(id);
    },
    module: { exports: {} },
    exports: {},
    process,
    console: { log: () => {}, warn: () => {}, error: () => {} },
    __dirname: PROJECT_ROOT,
    __filename: MAIN_JS_PATH,
    Buffer,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  return {
    launch: (launchConfig) => {
      const replies = [];
      const event = {
        reply: (chan, data) => replies.push({ chan, data })
      };
      launchHandler(event, launchConfig);
      return { replies, spawnedCommands };
    },
    spawnedCommands
  };
}

async function runAdversarialSuite() {
  console.log('\n======================================================================');
  console.log('  MILESTONE 6 PHASE 2: TIER 5 ADVERSARIAL COVERAGE HARDENING SUITE  ');
  console.log('======================================================================\n');

  // =========================================================================
  // VECTOR 1: ensureXemuConfigured Adversarial Hardening
  // =========================================================================
  console.log('--- Vector 1: ensureXemuConfigured Adversarial Hardening ---');

  await test('V1.1: Malformed and unclosed TOML file repaired cleanly without crash', async () => {
    const main = createMainContext();
    const fn = main.getVar('ensureXemuConfigured');
    assert(typeof fn === 'function', 'ensureXemuConfigured must be a function');

    const tomlPath = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const backup = fs.existsSync(tomlPath) ? fs.readFileSync(tomlPath, 'utf8') : null;

    try {
      fs.writeFileSync(tomlPath, '[general\nshow_welcome = true\n"unclosed_string = 123\n\x00\x01\x02', 'utf8');
      const res = fn();
      assert.equal(res, true, 'Must return true on recovery');
      const content = fs.readFileSync(tomlPath, 'utf8');
      assert(content.includes('show_welcome = false'), 'Must contain show_welcome = false');
      assert(content.includes('bootrom_path'), 'Must contain bootrom_path');
      assert(content.includes('flashrom_path'), 'Must contain flashrom_path');
      assert(content.includes('hdd_path'), 'Must contain hdd_path');
    } finally {
      if (backup) fs.writeFileSync(tomlPath, backup, 'utf8');
    }
  });

  await test('V1.2: Preservation of custom non-standard sections ([display], [audio], [input]) across rewrites', async () => {
    const main = createMainContext();
    const fn = main.getVar('ensureXemuConfigured');
    const tomlPath = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const backup = fs.existsSync(tomlPath) ? fs.readFileSync(tomlPath, 'utf8') : null;

    try {
      const customConfig = `[general]
show_welcome = false

[display]
scale = "scale"
render_mode = "vulkan"

[audio]
volume = 85

[input.gamepad]
deadzone = 0.15
`;
      fs.writeFileSync(tomlPath, customConfig, 'utf8');
      fn();

      const content = fs.readFileSync(tomlPath, 'utf8');
      assert(content.includes('[display]'), 'Must preserve [display] section');
      assert(content.includes('scale = "scale"'), 'Must preserve scale setting');
      assert(content.includes('[audio]'), 'Must preserve [audio] section');
      assert(content.includes('volume = 85'), 'Must preserve audio volume setting');
      assert(content.includes('[input.gamepad]'), 'Must preserve [input.gamepad] section');
      assert(content.includes('deadzone = 0.15'), 'Must preserve deadzone setting');
      assert(content.includes('show_welcome = false'), 'Must retain show_welcome = false');
    } finally {
      if (backup) fs.writeFileSync(tomlPath, backup, 'utf8');
    }
  });

  await test('V1.3: Concurrency & Idempotency under multiple sequential and repeated runs', async () => {
    const main = createMainContext();
    const fn = main.getVar('ensureXemuConfigured');
    const tomlPath = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const backup = fs.existsSync(tomlPath) ? fs.readFileSync(tomlPath, 'utf8') : null;

    try {
      // Execute 5 consecutive runs
      for (let i = 0; i < 5; i++) {
        const ok = fn();
        assert.equal(ok, true, `Run ${i + 1} must return true`);
      }
      const content = fs.readFileSync(tomlPath, 'utf8');
      const genMatches = content.match(/^\[general\]/gm) || [];
      const sysMatches = content.match(/^\[sys\.files\]/gm) || [];
      assert.equal(genMatches.length, 1, 'Exactly one [general] header must exist');
      assert.equal(sysMatches.length, 1, 'Exactly one [sys.files] header must exist');
    } finally {
      if (backup) fs.writeFileSync(tomlPath, backup, 'utf8');
    }
  });

  await test('V1.4: Handling of CRLF line endings in existing config without duplication', async () => {
    const main = createMainContext();
    const fn = main.getVar('ensureXemuConfigured');
    const tomlPath = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const backup = fs.existsSync(tomlPath) ? fs.readFileSync(tomlPath, 'utf8') : null;

    try {
      fs.writeFileSync(tomlPath, '[general]\r\nshow_welcome = true\r\n\r\n[display]\r\nscale = "fit"\r\n', 'utf8');
      fn();
      const content = fs.readFileSync(tomlPath, 'utf8');
      assert(content.includes('[display]'), 'Must preserve [display]');
      assert(content.includes('scale = "fit"'), 'Must preserve display scale');
      assert(content.includes('show_welcome = false'), 'Must update show_welcome to false');
    } finally {
      if (backup) fs.writeFileSync(tomlPath, backup, 'utf8');
    }
  });

  await test('V1.5: Config synchronization to both ~/.local/share/xemu/xemu/ and ~/.config/xemu/', async () => {
    const main = createMainContext();
    const fn = main.getVar('ensureXemuConfigured');
    fn();

    const p1 = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
    const p2 = path.join(os.homedir(), '.config', 'xemu', 'xemu.toml');

    assert(fs.existsSync(p1), `${p1} must exist`);
    assert(fs.existsSync(p2), `${p2} must exist`);

    const c1 = fs.readFileSync(p1, 'utf8');
    const c2 = fs.readFileSync(p2, 'utf8');
    assert.equal(c1, c2, 'Both xemu.toml locations must be identical');
  });

  // =========================================================================
  // VECTOR 2: Launch Dispatcher & Shell Metacharacter Resilience
  // =========================================================================
  console.log('\n--- Vector 2: Launch Dispatcher & Shell Metacharacters ---');

  await test('V2.1: ROM path containing shell injection metacharacters passed safely as atomic array element', async () => {
    const ctx = createLaunchTestContext();
    const hostilePath = '/mnt/storage/games/Halo; rm -rf /; $(whoami); | nc -l; & > /dev/null.iso';

    const { spawnedCommands } = ctx.launch({
      game: {
        id: 'hostile-1',
        title: 'Adversarial Shell Injection',
        platform: 'Microsoft Xbox',
        applicationPath: hostilePath
      },
      isFullscreen: true
    });

    assert.equal(spawnedCommands.length, 1, 'Should spawn exactly 1 process');
    const spawnCall = spawnedCommands[0];
    assert.equal(spawnCall.opts.detached, false);
    assert(spawnCall.args.includes(hostilePath), 'Hostile path must be passed intact as array element');
    assert.equal(spawnCall.args[spawnCall.args.indexOf('-dvd_path') + 1], hostilePath);
  });

  await test('V2.2: ROM path containing single and double quotes, spaces, and parentheses handled cleanly', async () => {
    const ctx = createLaunchTestContext();
    const quotedPath = "/home/user/Games/Tony Hawk's Pro Skater 2X \"Special\" (USA).iso";

    const { spawnedCommands } = ctx.launch({
      game: {
        id: 'quoted-1',
        title: "Tony Hawk's Pro Skater 2X",
        platform: 'Microsoft Xbox',
        applicationPath: quotedPath
      },
      isFullscreen: false
    });

    assert.equal(spawnedCommands.length, 1);
    const spawnCall = spawnedCommands[0];
    assert.equal(spawnCall.args.includes('-full-screen'), false, 'Should not contain -full-screen when isFullscreen is false');
    assert.equal(spawnCall.args[spawnCall.args.indexOf('-dvd_path') + 1], quotedPath);
  });

  await test('V2.3: ROM path containing Unicode, accents, and non-ASCII characters handled cleanly', async () => {
    const ctx = createLaunchTestContext();
    const unicodePath = '/home/user/Jeux/Émulateur/日本語/Game (USA).iso';

    const { spawnedCommands } = ctx.launch({
      game: {
        id: 'unicode-1',
        title: 'Unicode Game',
        platform: 'Microsoft Xbox',
        applicationPath: unicodePath
      },
      isFullscreen: true
    });

    assert.equal(spawnedCommands.length, 1);
    assert.equal(spawnedCommands[0].args[spawnedCommands[0].args.indexOf('-dvd_path') + 1], unicodePath);
  });

  await test('V2.4: Windows backslash drive paths (Z:\\...) normalized to valid Linux absolute paths', async () => {
    const ctx = createLaunchTestContext();
    const windowsPath = 'Z:\\mnt\\storage\\Xbox Games\\Halo (USA).iso';

    const { spawnedCommands } = ctx.launch({
      game: {
        id: 'win-1',
        title: 'Windows Path Game',
        platform: 'Microsoft Xbox',
        applicationPath: windowsPath
      },
      isFullscreen: true
    });

    assert.equal(spawnedCommands.length, 1);
    const resolvedPath = spawnedCommands[0].args[spawnedCommands[0].args.indexOf('-dvd_path') + 1];
    assert.equal(resolvedPath, '/mnt/storage/Xbox Games/Halo (USA).iso');
  });

  await test('V2.5: Xbox 360 & XBLA launch arguments with xenia: fullscreen flag and positional ROM argument', async () => {
    const ctx = createLaunchTestContext();

    // 1. Fullscreen Xbox 360
    const res1 = ctx.launch({
      game: { id: 'x360-1', title: 'Halo 3', platform: 'Microsoft Xbox 360', applicationPath: '/games/Halo3.iso' },
      isFullscreen: true
    });
    assert.equal(res1.spawnedCommands[0].args[0], '--fullscreen');
    assert.equal(res1.spawnedCommands[0].args[1], '/games/Halo3.iso');

    // Mark process killed so next launch succeeds
    res1.spawnedCommands[0].proc.killed = true;

    // 2. Windowed XBLA
    const res2 = ctx.launch({
      game: { id: 'xbla-1', title: 'Aegis Wing', platform: 'Microsoft Xbox Live Arcade', applicationPath: '/games/Aegis.zip' },
      isFullscreen: false
    });
    assert.equal(res2.spawnedCommands[1].args.includes('--fullscreen'), false);
    assert.equal(res2.spawnedCommands[1].args[0], '/games/Aegis.zip');
  });

  await test('V2.6: Missing or null game object rejected with explicit game-error reply', async () => {
    const ctx = createLaunchTestContext();
    const { replies } = ctx.launch({ game: null });
    assert.equal(replies.length, 1);
    assert.equal(replies[0].chan, 'game-error');
    assert.equal(replies[0].data.message, 'Invalid game object passed to launcher');
  });

  await test('V2.7: Active game process concurrency guard rejects concurrent second launch', async () => {
    const ctx = createLaunchTestContext();
    // Launch game 1 (process remains active: killed = false)
    ctx.launch({
      game: { id: 'g1', title: 'First Game', platform: 'Microsoft Xbox', applicationPath: '/game1.iso' },
      isFullscreen: true
    });

    // Attempt launch of game 2 while game 1 is active
    const { replies } = ctx.launch({
      game: { id: 'g2', title: 'Second Game', platform: 'Microsoft Xbox', applicationPath: '/game2.iso' },
      isFullscreen: true
    });

    const errReply = replies.find(r => r.chan === 'game-error');
    assert(errReply, 'Must return game-error reply');
    assert.includes(errReply.data.message, 'already running');
  });

  // =========================================================================
  // VECTOR 3: Archive.org Payload Stress & Edge Cases
  // =========================================================================
  console.log('\n--- Vector 3: Archive.org Payload Stress & Edge Cases ---');

  await test('V3.1: Malformed and empty query strings handled safely returning empty array', async () => {
    const main = createMainContext();
    assert.deepEqual(await main.searchRemoteGames(''), []);
    assert.deepEqual(await main.searchRemoteGames('     '), []);
    assert.deepEqual(await main.searchRemoteGames(null), []);
    assert.deepEqual(await main.searchRemoteGames(undefined), []);
    assert.deepEqual(await main.searchRemoteGames({ query: '' }), []);
  });

  await test('V3.2: Extreme 1000-character query and punctuation symbols handled safely without crash', async () => {
    const main = createMainContext();
    const longQuery = 'a'.repeat(1000);
    const resLong = await main.searchRemoteGames(longQuery, 'Microsoft Xbox');
    assert(Array.isArray(resLong), 'Must return array for long query');

    const symbolQuery = '!@#$%^&*()_+{}|:\"<>?~`-=[]\\;\',./';
    const resSym = await main.searchRemoteGames(symbolQuery, 'Microsoft Xbox');
    assert(Array.isArray(resSym), 'Must return array for symbol query');
  });

  await test('V3.3: Corrupted disk cache file in fetchIaItemFiles handled cleanly with fallback', async () => {
    const cacheDir = path.join(os.homedir(), '.config', 'linux-game-launcher', 'ia_cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    const corruptFile = path.join(cacheDir, 'mock-corrupt-cache_files.json');

    const backup = fs.existsSync(corruptFile) ? fs.readFileSync(corruptFile, 'utf8') : null;
    try {
      fs.writeFileSync(corruptFile, 'CORRUPTED NOT JSON {{{', 'utf8');
      const main = createMainContext();
      // Should not throw SyntaxError when reading cache
      const results = await main.searchRemoteGames('Halo', 'Microsoft Xbox');
      assert(Array.isArray(results), 'Must return results even with corrupted disk cache');
    } finally {
      try { if (backup) fs.writeFileSync(corruptFile, backup, 'utf8'); else fs.unlinkSync(corruptFile); } catch (_) {}
    }
  });

  await test('V3.4: Clean metadata-only IA_PLATFORM_CONFIG for all Xbox platforms (no bundled vaults)', async () => {
    const main = createMainContext();
    const cfg = main.getVar('IA_PLATFORM_CONFIG');
    for (const p of ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade']) {
      assert(cfg[p] && cfg[p].folder && Array.isArray(cfg[p].exts), `${p} must retain metadata`);
      assert.equal(cfg[p].items, undefined, `${p} must not bundle collection items`);
      assert.equal(cfg[p].id, undefined, `${p} must not bundle collection id`);
    }
  });

  await test('V3.5: Optional plugin loader rejects missing/empty plugins dir gracefully', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-v35-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      const info = await main.ipcHandlers['get-installed-plugins']({});
      assert.equal(info.hasSearchPlugin, false);
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  // =========================================================================
  // VECTOR 4: Null, Undefined & Empty State Resilience
  // =========================================================================
  console.log('\n--- Vector 4: Null, Undefined & Empty State Resilience ---');

  await test('V4.1: searchRemoteGames with unrecognized or null platform returns empty array safely', async () => {
    const main = createMainContext();
    const res1 = await main.searchRemoteGames({ query: 'halo', platform: 'NonExistentPlatform999' });
    assert.deepEqual(res1, [], 'Must return [] for unknown platform');
  });

  await test('V4.2: checkEmulatorForPlatform handles null, undefined, empty string, and aliases safely', async () => {
    const main = createMainContext();
    const fn = (plat) => main.callFunc('checkEmulatorForPlatform', plat);

    assert(fn(null), 'Must not crash on null');
    assert(fn(undefined), 'Must not crash on undefined');
    assert(fn(''), 'Must not crash on empty string');

    const resXbox = fn('Xbox');
    assert.equal(resXbox.isReady, true, 'Alias "Xbox" should return ready');
    const resX360 = fn('Xbox 360');
    assert.equal(resX360.isReady, true, 'Alias "Xbox 360" should return ready');
    const resXbla = fn('XBLA');
    assert.equal(resXbla.isReady, true, 'Alias "XBLA" should return ready');
  });

  await test('V4.3: CANONICAL_PLATFORM_MAP handles boundary inputs without throwing', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert.equal(map[''], undefined);
    assert.equal(map[null], undefined);
    assert.equal(map[undefined], undefined);
    assert.notEqual(map['Xbox One'], 'Microsoft Xbox');
    assert.notEqual(map['Xbox Series X'], 'Microsoft Xbox');
  });

  await test('V4.4a: sanitizeAndEnrichLibrary with malformed items containing null/numeric platform properties', async () => {
    const main = createMainContext();
    const raw = [
      { id: '1', title: 'Game 1' },
      { id: '2', title: 'Game 2', platform: null },
      { id: '3', title: 'Game 3', platform: 12345 },
      { id: '4', title: 'Game 4', platform: 'Xbox' },
      { id: '5', title: 'Game 5', platform: 'XBLA' }
    ];

    const sanitized = main.sanitizeAndEnrichLibrary(raw);
    assert(Array.isArray(sanitized), 'Must return array');
    const g4 = sanitized.find(g => g.id === '4');
    const g5 = sanitized.find(g => g.id === '5');
    assert.equal(g4.platform, 'Microsoft Xbox');
    assert.equal(g5.platform, 'Microsoft Xbox Live Arcade');
  });

  await test('V4.4b [ADVERSARIAL CHALLENGE]: sanitizeAndEnrichLibrary resilience when rawGames contains null or undefined elements', async () => {
    const main = createMainContext();
    const rawWithNulls = [
      null,
      undefined,
      { id: 'valid-1', title: 'Valid Game', platform: 'Xbox' }
    ];

    try {
      main.sanitizeAndEnrichLibrary(rawWithNulls);
    } catch (e) {
      console.log(`\n      \x1b[33m[CHALLENGE FINDING DETECTED]\x1b[0m In sanitizeAndEnrichLibrary (main.js:3666):`);
      console.log(`      Array containing null/undefined elements throws: ${e.message}`);
      throw new Error(`sanitizeAndEnrichLibrary throws on null array element: ${e.message}`);
    }
  });

  await test('V4.5 [ADVERSARIAL CHALLENGE]: normalizeGameTitle handling of .xiso.iso and .xex extensions', async () => {
    const main = createMainContext();
    const fn = main.getVar('normalizeGameTitle');
    assert(typeof fn === 'function', 'normalizeGameTitle must exist');

    const resXiso = fn('Halo (USA).xiso.iso', 'Microsoft Xbox', '/games/Halo (USA).xiso.iso');
    const resXex = fn('Aegis Wing (USA).xex', 'Microsoft Xbox Live Arcade', '/games/Aegis Wing (USA).xex');

    // Check whether .xiso and .xex were stripped or retained in the clean display title
    if (resXiso.title.endsWith('.xiso') || resXex.title.endsWith('.xex')) {
      console.log(`\n      \x1b[33m[CHALLENGE FINDING DETECTED]\x1b[0m In normalizeGameTitle (main.js:3401):`);
      console.log(`      File extension not stripped: "${resXiso.title}" (expected "Halo") and "${resXex.title}" (expected "Aegis Wing")`);
      throw new Error(`normalizeGameTitle leaves .xiso / .xex in clean game title: "${resXiso.title}", "${resXex.title}"`);
    }
  });

  // =========================================================================
  // VECTOR 5: Foreign CWD Invocation of Standalone Executable & Wrapper
  // =========================================================================
  console.log('\n--- Vector 5: Foreign CWD Invocation of Standalone Executable ---');

  await test('V5.1: Standalone binary executes successfully with foreign CWD (/tmp)', async () => {
    const binary = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'linux-game-launcher');
    assert(fs.existsSync(binary), `Binary must exist at ${binary}`);

    const res = cp.spawnSync(binary, ['-e', 'console.log("CWD_TEST_OK:" + process.cwd())'], {
      cwd: '/tmp',
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }),
      encoding: 'utf8'
    });

    assert.equal(res.status, 0, `Execution failed: ${res.stderr}`);
    assert(res.stdout.includes('CWD_TEST_OK:/tmp'), 'Process must report /tmp as CWD');
  });

  await test('V5.2: Root launcher wrapper executes successfully with foreign CWD (/tmp)', async () => {
    const wrapper = path.join(PROJECT_ROOT, 'linux-game-launcher');
    assert(fs.existsSync(wrapper), `Wrapper must exist at ${wrapper}`);

    const res = cp.spawnSync(wrapper, ['-e', 'console.log("WRAPPER_TEST_OK:" + process.cwd())'], {
      cwd: '/tmp',
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1' }),
      encoding: 'utf8'
    });

    assert.equal(res.status, 0, `Wrapper execution failed: ${res.stderr}`);
    assert(res.stdout.includes('WRAPPER_TEST_OK:/tmp'), 'Wrapper must execute correctly from /tmp');
  });

  await test('V5.3: Verify bundled package structure and resource integrity in dist/', async () => {
    const appDir = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'resources', 'app');
    assert(fs.existsSync(appDir), 'resources/app must exist');
    assert(fs.existsSync(path.join(appDir, 'main.js')), 'main.js must exist in app bundle');
    assert(fs.existsSync(path.join(appDir, 'index.html')), 'index.html must exist in app bundle');
    assert(fs.existsSync(path.join(appDir, 'package.json')), 'package.json must exist in app bundle');

    const stat = fs.statSync(path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'linux-game-launcher'));
    const isExecutable = Boolean(stat.mode & 0o111);
    assert(isExecutable, 'Standalone binary must have executable permissions (0755)');
  });

  // =========================================================================
  // VECTOR 6: UI Presentation, Search & DOM Edge Cases
  // =========================================================================
  console.log('\n--- Vector 6: UI Presentation, Search & DOM Edge Cases ---');

  await test('V6.1: Platform search handles regex metacharacters (.*, [, ), +, ?) without SyntaxError', async () => {
    const ui = createUiContext();
    const specialQueries = ['.*', '[', ')', '+', '?', '(', '^', '$'];

    for (const q of specialQueries) {
      ui.setVar('platformSearchQuery', q);
      ui.callFunc('renderPlatforms');
      const container = ui.domElements['platform-list'];
      assert(container.innerHTML.length > 0, `Search with ${q} must render output`);
    }
  });

  await test('V6.2: Platform search case insensitivity and alias matching for all 3 Xbox platforms', async () => {
    const ui = createUiContext();
    const testCases = [
      { q: 'xbox', expected: ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'] },
      { q: 'XBOX', expected: ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'] },
      { q: 'xbla', expected: ['Microsoft Xbox Live Arcade'] },
      { q: 'XBLA', expected: ['Microsoft Xbox Live Arcade'] },
      { q: 'xbox 360', expected: ['Microsoft Xbox 360'] }
    ];

    for (const { q, expected } of testCases) {
      ui.setVar('platformSearchQuery', q);
      ui.callFunc('renderPlatforms');
      const html = ui.domElements['platform-list'].innerHTML;
      for (const exp of expected) {
        assert(html.includes(exp), `Query "${q}" must include platform "${exp}"`);
      }
    }
  });

  await test('V6.3: Empty platform state renders local ROM CTA by default and Get Games when plugin is enabled', async () => {
    const ui = createUiContext();
    const platforms = ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'];

    for (const plat of platforms) {
      ui.setVar('installedSearchPluginAvailable', false);
      ui.setVar('selectedPlatform', plat);
      ui.setVar('games', []);
      ui.callFunc('renderDesktopGames');
      assert(ui.domElements['games-container'].innerHTML.includes('openAddGameModal'), `${plat} must render openAddGameModal by default`);

      ui.setVar('installedSearchPluginAvailable', true);
      ui.callFunc('renderDesktopGames');
      const html = ui.domElements['games-container'].innerHTML;
      assert(html.includes('openDownloaderForPlatform'), `${plat} must render openDownloaderForPlatform button when plugin enabled`);
      assert(html.includes(`Get Games for ${plat}`), `${plat} must render label "Get Games for ${plat}"`);
    }
  });

  await test('V6.4: Downloader modal quick-pills synchronize with platform select dropdown', async () => {
    const ui = createUiContext();
    const platforms = ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade'];

    for (const plat of platforms) {
      ui.callFunc('selectDownloaderPlatform', plat);
      const selectVal = ui.domElements['downloader-platform-select'].value;
      assert.equal(selectVal, plat, `Dropdown must update to ${plat}`);
      const currentPlat = ui.getVar('currentDownloaderPlatform');
      assert.equal(currentPlat, plat, `currentDownloaderPlatform must equal ${plat}`);
    }
  });

  await test('V6.5 [ADVERSARIAL CHALLENGE]: Single-quote / apostrophe in search result titles (onclick escaping analysis)', async () => {
    const ui = createUiContext();
    const adversarialItem = {
      id: 'ia_test_baldurs_gate',
      title: "Baldur's Gate - Dark Alliance",
      name: "Baldur's Gate - Dark Alliance (USA).xiso.iso",
      platform: 'Microsoft Xbox',
      platformShort: 'Xbox',
      formattedSize: '1.2 GB',
      downloadUrl: 'https://example.com/test.iso',
      region: 'USA',
      isDownloaded: false
    };

    ui.callFunc('renderSearchResults', [adversarialItem]);
    const container = ui.domElements['downloader-results-container'];
    const html = container.innerHTML;

    // Extract the onclick attribute from the Download button
    const match = html.match(/onclick="([^"]+)"/);
    assert(match, 'Download button must have an onclick attribute');
    const onclickAttr = match[1];

    // In a real browser, the HTML entity &quot; is decoded prior to JavaScript parsing
    const decodedJs = onclickAttr
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');

    // Empirically verify whether the decoded JS compiles without SyntaxError
    let syntaxError = null;
    try {
      new vm.Script(decodedJs);
    } catch (e) {
      syntaxError = e;
    }

    if (syntaxError) {
      console.log(`\n      \x1b[33m[CHALLENGE FINDING DETECTED]\x1b[0m In renderSearchResults (index.html:7559 & 7595):`);
      console.log(`      Title with single quote generates invalid JS in onclick: ${syntaxError.message}`);
      console.log(`      Decoded snippet: ${decodedJs.substring(0, 80)}...`);
      throw new Error(`Browser onclick SyntaxError on titles with apostrophes: ${syntaxError.message}`);
    }
  });

  // =========================================================================
  // SUMMARY & RESULTS
  // =========================================================================
  console.log('\n======================================================================');
  console.log(`  ADVERSARIAL SUITE SUMMARY: ${results.passed} passed, ${results.failed} failed across ${results.passed + results.failed} tests`);
  console.log('======================================================================\n');

  if (results.failed > 0) {
    console.log('Detected Findings / Edge Case Gaps:');
    results.findings.forEach((f, i) => {
      console.log(`  ${i + 1}. [${f.test}] -> ${f.error}`);
    });
  }

  return results;
}

if (require.main === module) {
  runAdversarialSuite().then(res => {
    process.exit(res.failed > 0 ? 1 : 0);
  }).catch(err => {
    console.error('Fatal runner error:', err);
    process.exit(1);
  });
}

module.exports = { runAdversarialSuite };
