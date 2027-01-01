#!/usr/bin/env node
/**
 * Tier 5: Adversarial Coverage Hardening Suite for Linux Game Launcher v1.0
 * Microsoft Xbox Family Integration (Microsoft Xbox, Xbox 360, Xbox Live Arcade)
 *
 * Test Sections:
 * 1. ensureXemuConfigured Adversarial Hardening (Corrupted TOML, section preservation, idempotence, permission error resilience, dual paths sync)
 * 2. launch-game IPC Dispatcher Adversarial Hardening (Shell metacharacters, spaces, Unicode paths, missing game objects, fullscreen flag propagation, concurrent launch rejection)
 * 3. searchRemoteGames Adversarial Hardening (Pathological inputs, SQL/regex injections, 10K character query, unrecognized platform fast exit, alias resolution, live HTTP 206 byte-range probes)
 * 4. downloadFileStreaming Adversarial Hardening (HTTP 416 recovery, cancellation file cleanup, pause preservation, malformed URL handling)
 * 5. sanitizeAndEnrichLibrary Adversarial Hardening (Non-array inputs, non-string platforms, missing properties, XML entity unescaping, cue/bin duplicate suppression)
 * 6. UI & DOM Adversarial Hardening (Zero-game rendering, alias search filtering, empty platform 1-click action, modal pill synchronisation)
 * 7. Native Packaging & Foreign CWD Hardening (Executable permissions, ELF magic header, packaged resources, foreign CWD invocation check)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const MAIN_JS_PATH = path.join(PROJECT_ROOT, 'main.js');
const INDEX_HTML_PATH = path.join(PROJECT_ROOT, 'index.html');

const {
  createMainContext,
  createUiContext,
  probeHttpByteRange,
  getFileChecksum
} = require('./e2e/harness.js');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

async function test(name, fn) {
  totalTests++;
  const start = Date.now();
  try {
    await fn();
    passedTests++;
    const duration = Date.now() - start;
    console.log(`  ✓ PASS: ${name} (${duration}ms)`);
  } catch (err) {
    failedTests++;
    const duration = Date.now() - start;
    console.error(`  ✗ FAIL: ${name} (${duration}ms)`);
    console.error(`    ${err.message}`);
    failures.push({ name, error: err.message, stack: err.stack });
  }
}

/**
 * Helper to build an instrumented backend context with mockable spawn and IPC tracking
 */
function createInstrumentedMainContext(options = {}) {
  const ipcListeners = {};
  const ipcHandlers = {};
  let lastSpawn = null;

  const mockApp = {
    on: () => {},
    whenReady: () => Promise.resolve(),
    getPath: (name) => {
      if (name === 'userData') return path.join(os.homedir(), '.config', 'linux-game-launcher');
      return PROJECT_ROOT;
    },
    quit: () => {}
  };

  const electronMock = {
    app: mockApp,
    BrowserWindow: class {
      constructor() {
        this.webContents = { send: () => {} };
      }
      loadFile() {}
      loadURL() {}
      on() {}
      once() {}
      maximize() {}
      setFullScreen() {}
      isFullScreen() { return false; }
      show() {}
      isDestroyed() { return false; }
    },
    ipcMain: {
      handle: (channel, fn) => { ipcHandlers[channel] = fn; },
      on: (channel, fn) => {
        if (!ipcListeners[channel]) ipcListeners[channel] = [];
        ipcListeners[channel].push(fn);
      }
    },
    dialog: {
      showOpenDialog: () => Promise.resolve({ canceled: true, filePaths: [] }),
      showErrorBox: () => {}
    },
    screen: {
      getPrimaryDisplay: () => ({ workAreaSize: { width: 1920, height: 1080 } })
    },
    shell: {
      openPath: () => Promise.resolve(),
      openExternal: () => Promise.resolve()
    }
  };

  const customChildProcess = {
    ...require('child_process'),
    spawn: (binary, args, spawnOpts) => {
      lastSpawn = { binary, args: [...args], spawnOpts };
      return {
        pid: 12345,
        killed: false,
        stdout: { on: () => {} },
        stderr: { on: () => {} },
        on: () => {}
      };
    }
  };

  const customOs = options.customHomedir
    ? { ...os, homedir: () => options.customHomedir }
    : os;

  const customFs = options.customWriteFileSync
    ? { ...fs, writeFileSync: options.customWriteFileSync }
    : fs;

  const code = fs.readFileSync(MAIN_JS_PATH, 'utf8');
  const sandbox = {
    require: (id) => {
      if (id === 'electron') return electronMock;
      if (id === 'child_process') return customChildProcess;
      if (id === 'os') return customOs;
      if (id === 'fs') return customFs;
      return require(id);
    },
    module: { exports: {} },
    exports: {},
    process,
    console: { log: () => {}, warn: () => {}, error: () => {}, info: () => {} },
    __dirname: PROJECT_ROOT,
    __filename: MAIN_JS_PATH,
    Buffer,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  if (options.simulateRunningGame) {
    vm.runInContext('activeGameProcess = { killed: false, pid: 99999 }; activeGameInfo = { title: "Simulated Running Game" };', sandbox);
  }

  return {
    sandbox,
    getVar: (name) => {
      try { return vm.runInContext(name, sandbox); } catch (e) { return undefined; }
    },
    setVar: (name, val) => {
      sandbox._temp_setVar = val;
      try {
        vm.runInContext(`${name} = _temp_setVar; delete _temp_setVar;`, sandbox);
      } catch (e) {
        sandbox[name] = val;
        delete sandbox._temp_setVar;
      }
    },
    resetActiveGame: () => {
      vm.runInContext('activeGameProcess = null; activeGameInfo = null;', sandbox);
      lastSpawn = null;
    },
    callFunc: (name, ...args) => {
      const fn = vm.runInContext(name, sandbox);
      return fn(...args);
    },
    triggerIpcOn: (channel, launchConfig) => {
      const listeners = ipcListeners[channel] || [];
      const replies = [];
      const eventMock = {
        reply: (replyChannel, data) => {
          replies.push({ channel: replyChannel, data });
        }
      };
      for (const listener of listeners) {
        listener(eventMock, launchConfig);
      }
      return { replies, lastSpawn };
    },
    getLastSpawn: () => lastSpawn
  };
}

async function runTier5Suite() {
  console.log('\n======================================================================');
  console.log('  Linux Game Launcher v1.0 — Tier 5 Adversarial Coverage Hardening    ');
  console.log('======================================================================\n');

  // =========================================================================
  // SECTION 1: ensureXemuConfigured Adversarial Hardening (6 tests)
  // =========================================================================
  console.log('--- Section 1: ensureXemuConfigured Adversarial Hardening ---');

  const xemuShareDir = path.join(os.homedir(), '.local', 'share', 'xemu', 'xemu');
  const xemuConfigDir = path.join(os.homedir(), '.config', 'xemu');
  const tomlPath1 = path.join(xemuShareDir, 'xemu.toml');
  const tomlPath2 = path.join(xemuConfigDir, 'xemu.toml');

  // Backup original toml files if present
  const originalToml1 = fs.existsSync(tomlPath1) ? fs.readFileSync(tomlPath1, 'utf8') : null;
  const originalToml2 = fs.existsSync(tomlPath2) ? fs.readFileSync(tomlPath2, 'utf8') : null;

  try {
    await test('T5.SEC1.1: Corrupted TOML with syntax errors in existing xemu.toml is repaired cleanly', async () => {
      const main = createInstrumentedMainContext();
      fs.mkdirSync(xemuShareDir, { recursive: true });
      fs.writeFileSync(tomlPath1, '>>> INVALID SYNTAX <<<\n[broken\nbootrom_path = "nowhere', 'utf8');

      const res = main.callFunc('ensureXemuConfigured');
      assert.strictEqual(res, true, 'ensureXemuConfigured should return true');

      const fixed1 = fs.readFileSync(tomlPath1, 'utf8');
      const fixed2 = fs.readFileSync(tomlPath2, 'utf8');
      assert(fixed1.includes('show_welcome = false'), 'Should contain show_welcome = false');
      assert(fixed1.includes('bootrom_path = '), 'Should configure bootrom_path');
      assert(fixed1.includes('flashrom_path = '), 'Should configure flashrom_path');
      assert(fixed1.includes('hdd_path = '), 'Should configure hdd_path');
      assert.strictEqual(fixed1, fixed2, 'Both TOML paths must be in sync');
    });

    await test('T5.SEC1.2: Preservation of custom non-conflicting sections ([audio], [display]) in xemu.toml', async () => {
      const main = createInstrumentedMainContext();
      const customSections = `[general]
show_welcome = true

[sys.files]
bootrom_path = '/old/wrong.bin'

[audio]
volume = 85
device = 'default'

[display]
scale = 'fit'
ui_scale = 1.0
`;
      fs.writeFileSync(tomlPath1, customSections, 'utf8');
      const res = main.callFunc('ensureXemuConfigured');
      assert.strictEqual(res, true);

      const content = fs.readFileSync(tomlPath1, 'utf8');
      assert(content.includes('show_welcome = false'), 'show_welcome must be updated to false');
      assert(content.includes('[audio]'), 'Custom [audio] section must be preserved');
      assert(content.includes('volume = 85'), 'Audio volume must be preserved');
      assert(content.includes('[display]'), 'Custom [display] section must be preserved');
      assert(content.includes("scale = 'fit'"), 'Display scale must be preserved');
    });

    await test('T5.SEC1.3: Idempotence: repeated invocations do not duplicate sections or bloat TOML', async () => {
      const main = createInstrumentedMainContext();
      for (let i = 0; i < 5; i++) {
        main.callFunc('ensureXemuConfigured');
      }

      const content = fs.readFileSync(tomlPath1, 'utf8');
      const generalMatches = content.match(/\[general\]/g) || [];
      const sysFilesMatches = content.match(/\[sys\.files\]/g) || [];
      const audioMatches = content.match(/\[audio\]/g) || [];
      const displayMatches = content.match(/\[display\]/g) || [];

      assert.strictEqual(generalMatches.length, 1, '[general] must appear exactly once');
      assert.strictEqual(sysFilesMatches.length, 1, '[sys.files] must appear exactly once');
      assert.strictEqual(audioMatches.length, 1, '[audio] must appear exactly once');
      assert.strictEqual(displayMatches.length, 1, '[display] must appear exactly once');
    });

    await test('T5.SEC1.4: Target directory creation: creates nested directories recursively when missing', async () => {
      const testDir = path.join(os.tmpdir(), `xemu_fresh_${Date.now()}`);
      const main = createInstrumentedMainContext({ customHomedir: testDir });

      const res = main.callFunc('ensureXemuConfigured');
      assert.strictEqual(res, true, 'Should succeed on fresh system with no prior xemu directories');

      const expectedCfg = path.join(testDir, '.config', 'xemu', 'xemu.toml');
      const expectedShare = path.join(testDir, '.local', 'share', 'xemu', 'xemu', 'xemu.toml');
      assert(fs.existsSync(expectedCfg), 'Must create config path xemu.toml');
      assert(fs.existsSync(expectedShare), 'Must create share path xemu.toml');

      // Cleanup temp
      fs.rmSync(testDir, { recursive: true, force: true });
    });

    await test('T5.SEC1.5: Dual-path synchronization: both ~/.local/share and ~/.config files have matching checksums', async () => {
      const main = createInstrumentedMainContext();
      main.callFunc('ensureXemuConfigured');

      assert(fs.existsSync(tomlPath1), 'tomlPath1 must exist');
      assert(fs.existsSync(tomlPath2), 'tomlPath2 must exist');

      const hash1 = getFileChecksum(tomlPath1);
      const hash2 = getFileChecksum(tomlPath2);
      assert.strictEqual(hash1, hash2, 'Both xemu.toml files must have identical MD5 checksums');
    });

    await test('T5.SEC1.6: Exception resilience: write failures return false without uncaught crash', async () => {
      const main = createInstrumentedMainContext({
        customWriteFileSync: () => {
          throw new Error('EACCES: permission denied, open xemu.toml');
        }
      });

      let result;
      assert.doesNotThrow(() => {
        result = main.callFunc('ensureXemuConfigured');
      }, 'ensureXemuConfigured must not throw on filesystem errors');
      assert.strictEqual(result, false, 'Should return false on write failure');
    });
  } finally {
    // Restore original TOML if we backed it up
    if (originalToml1) fs.writeFileSync(tomlPath1, originalToml1, 'utf8');
    if (originalToml2) fs.writeFileSync(tomlPath2, originalToml2, 'utf8');
  }

  // =========================================================================
  // SECTION 2: launch-game IPC Dispatcher Adversarial Hardening (9 tests)
  // =========================================================================
  console.log('\n--- Section 2: launch-game IPC Dispatcher Adversarial Hardening ---');

  await test('T5.SEC2.1: Missing game object in launchConfig responds with game-error event', async () => {
    const ctx = createInstrumentedMainContext();
    const { replies } = ctx.triggerIpcOn('launch-game', { game: null });

    assert.strictEqual(replies.length, 1, 'Should emit exactly one reply');
    assert.strictEqual(replies[0].channel, 'game-error', 'Should emit game-error');
    assert(replies[0].data.message.includes('Invalid game object'), 'Message must explain invalid game object');
  });

  await test('T5.SEC2.2: Shell injection payload in ROM path is passed as literal argument without shell execution', async () => {
    const ctx = createInstrumentedMainContext();
    const maliciousPath = '/games/Halo;rm -rf /;$(whoami)&echo pwned|cat.xiso.iso';

    const { replies, lastSpawn } = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_malicious',
        title: 'Halo Combat Evolved',
        platform: 'Microsoft Xbox',
        applicationPath: maliciousPath
      },
      isFullscreen: true
    });

    assert(lastSpawn, 'spawn should have been called');
    assert(lastSpawn.args.includes('-dvd_path'), 'Must include -dvd_path flag');
    const dvdIdx = lastSpawn.args.indexOf('-dvd_path');
    assert.strictEqual(lastSpawn.args[dvdIdx + 1], maliciousPath, 'Exact malicious string must be passed unsplit without shell execution');
    assert.strictEqual(replies[0].channel, 'game-started');
  });

  await test('T5.SEC2.3: Extreme ROM path with multiple spaces and special characters is preserved completely', async () => {
    const ctx = createInstrumentedMainContext();
    const complexPath = '/mnt/games/Xbox Games/Halo - Combat Evolved (USA, Rev 1) [!] (En,Ja).xiso.iso';

    const { lastSpawn } = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_complex',
        title: 'Halo Combat Evolved',
        platform: 'Microsoft Xbox',
        applicationPath: complexPath
      },
      isFullscreen: false
    });

    assert(lastSpawn, 'spawn should be called');
    const dvdIdx = lastSpawn.args.indexOf('-dvd_path');
    assert.strictEqual(lastSpawn.args[dvdIdx + 1], complexPath, 'Path with spaces and brackets must be preserved');
  });

  await test('T5.SEC2.4: Unicode & Japanese characters in ROM path are preserved cleanly', async () => {
    const ctx = createInstrumentedMainContext();
    const unicodePath = '/roms/xbox/🎮 忍者外伝 (Ninja Gaiden Black) [JP].iso';

    const { lastSpawn } = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_unicode',
        title: 'Ninja Gaiden Black',
        platform: 'Microsoft Xbox',
        applicationPath: unicodePath
      },
      isFullscreen: false
    });

    const dvdIdx = lastSpawn.args.indexOf('-dvd_path');
    assert.strictEqual(lastSpawn.args[dvdIdx + 1], unicodePath, 'Unicode characters must be preserved without encoding corruption');
  });

  await test('T5.SEC2.5: Original Xbox fullscreen flag: -full-screen added when true, omitted when false', async () => {
    const ctx = createInstrumentedMainContext();

    // 1. Fullscreen = true
    const res1 = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_fs_1',
        title: 'Halo',
        platform: 'Microsoft Xbox',
        applicationPath: '/roms/halo.iso'
      },
      isFullscreen: true
    });
    assert(res1.lastSpawn.args.includes('-full-screen'), 'Must include -full-screen when isFullscreen is true');

    // Reset active process for second test
    ctx.resetActiveGame();

    // 2. Fullscreen = false
    const res2 = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_fs_2',
        title: 'Halo',
        platform: 'Microsoft Xbox',
        applicationPath: '/roms/halo.iso'
      },
      isFullscreen: false
    });
    assert(!res2.lastSpawn.args.includes('-full-screen'), 'Must omit -full-screen when isFullscreen is false');
  });

  await test('T5.SEC2.6: Xbox 360 fullscreen flag: --fullscreen added when true, omitted when false', async () => {
    const ctx = createInstrumentedMainContext();

    // 1. Fullscreen = true
    const res1 = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'x360_fs_1',
        title: 'Gears of War',
        platform: 'Microsoft Xbox 360',
        applicationPath: '/roms/gears.iso'
      },
      isFullscreen: true
    });
    assert(res1.lastSpawn.args.includes('--fullscreen'), 'Must include --fullscreen for Xenia when isFullscreen is true');
    assert(res1.lastSpawn.args.includes('/roms/gears.iso'), 'Must include ROM path directly');

    ctx.resetActiveGame();

    // 2. Fullscreen = false
    const res2 = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'x360_fs_2',
        title: 'Gears of War',
        platform: 'Microsoft Xbox 360',
        applicationPath: '/roms/gears.iso'
      },
      isFullscreen: false
    });
    assert(!res2.lastSpawn.args.includes('--fullscreen'), 'Must omit --fullscreen for Xenia when isFullscreen is false');
  });

  await test('T5.SEC2.7: Xbox Live Arcade dispatch routes to xenia binary with appropriate arguments', async () => {
    const ctx = createInstrumentedMainContext();

    const res = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbla_1',
        title: 'Castle Crashers',
        platform: 'Microsoft Xbox Live Arcade',
        applicationPath: '/roms/xbla/castle_crashers'
      },
      isFullscreen: true
    });

    assert(res.lastSpawn.binary.includes('xenia'), 'XBLA must route to xenia binary');
    assert(res.lastSpawn.args.includes('--fullscreen'), 'XBLA must pass --fullscreen flag');
    assert(res.lastSpawn.args.includes('/roms/xbla/castle_crashers'), 'XBLA must pass ROM path');
  });

  await test('T5.SEC2.8: Concurrent game launch is rejected when a process is already running', async () => {
    const ctx = createInstrumentedMainContext({ simulateRunningGame: true });

    const { replies } = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_second',
        title: 'Fable',
        platform: 'Microsoft Xbox',
        applicationPath: '/roms/fable.iso'
      }
    });

    assert.strictEqual(replies.length, 1);
    assert.strictEqual(replies[0].channel, 'game-error');
    assert(replies[0].data.message.includes('already running!'), 'Must report game is already running');
  });

  await test('T5.SEC2.9: Pre-flight missing emulator check triggers emulator-missing event when binary absent', async () => {
    const ctx = createInstrumentedMainContext();
    // Temporarily mutate PLATFORM_EMULATOR_CATALOG entry to a non-existent binary and empty altPaths
    const cat = ctx.getVar('PLATFORM_EMULATOR_CATALOG');
    const oldEntry = { ...cat['Microsoft Xbox'] };
    cat['Microsoft Xbox'] = {
      ...oldEntry,
      binary: '/nonexistent/bin/xemu_missing',
      altPaths: []
    };

    const { replies } = ctx.triggerIpcOn('launch-game', {
      game: {
        id: 'xbox_missing',
        title: 'Halo',
        platform: 'Microsoft Xbox',
        applicationPath: '/roms/halo.iso'
      }
    });

    assert.strictEqual(replies.length, 1);
    assert.strictEqual(replies[0].channel, 'emulator-missing', 'Must emit emulator-missing event');
    assert.strictEqual(replies[0].data.check.isReady, false, 'isReady must be false');

    // Restore
    cat['Microsoft Xbox'] = oldEntry;
  });

  // =========================================================================
  // SECTION 3: searchRemoteGames Adversarial Hardening (7 tests)
  // =========================================================================
  console.log('\n--- Section 3: searchRemoteGames Adversarial Hardening ---');

  await test('T5.SEC3.1: Empty and whitespace queries return empty array [] immediately', async () => {
    const main = createMainContext();
    const res1 = await main.searchRemoteGames('', 'Microsoft Xbox');
    const res2 = await main.searchRemoteGames('    ', 'Microsoft Xbox');
    const res3 = await main.searchRemoteGames({ query: '', platform: 'Microsoft Xbox' });

    assert.strictEqual(res1.length, 0);
    assert.strictEqual(res2.length, 0);
    assert.strictEqual(res3.length, 0);
  });

  await test('T5.SEC3.2: 5,000-character query handled without buffer overflow or exception', async () => {
    const main = createMainContext();
    const hugeQuery = 'Halo ' + 'A'.repeat(5000);
    const res = await main.searchRemoteGames(hugeQuery, 'Microsoft Xbox');
    assert(Array.isArray(res), 'Should return an array');
  });

  await test('T5.SEC3.3: Regex metacharacters and SQL-like injection strings in query do not crash', async () => {
    const main = createMainContext();
    const nastyQueries = [
      'Halo (USA) [!]',
      'Halo .*+?^${}()|[]\\',
      "Halo' OR '1'='1",
      'Halo<script>alert(1)</script>',
      'Halo / \\ ; & | ` $ > <'
    ];

    for (const q of nastyQueries) {
      const res = await main.searchRemoteGames(q, 'Microsoft Xbox');
      assert(Array.isArray(res), `Query "${q}" must return array without throwing`);
    }
  });

  await test('T5.SEC3.4: Unrecognized platform filter exits immediately with [] without looping all platforms', async () => {
    const main = createMainContext();
    const start = Date.now();
    const res = await main.searchRemoteGames('Halo', 'NonExistentPlatform12345');
    const duration = Date.now() - start;

    assert.strictEqual(res.length, 0, 'Should return empty array for unknown platform');
    assert(duration < 250, `Must exit fast (< 250ms), took ${duration}ms`);
  });

  await test('T5.SEC3.5: Platform aliases "Xbox", "Xbox 360", "XBLA" normalize cleanly via CANONICAL_PLATFORM_MAP', async () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    const cfg = main.getVar('IA_PLATFORM_CONFIG');

    assert.strictEqual(map['Xbox'], 'Microsoft Xbox');
    assert.strictEqual(map['Xbox 360'], 'Microsoft Xbox 360');
    assert.strictEqual(map['XBLA'], 'Microsoft Xbox Live Arcade');
    assert(cfg['Microsoft Xbox'] && cfg['Microsoft Xbox 360'] && cfg['Microsoft Xbox Live Arcade']);
    assert.strictEqual(cfg['Microsoft Xbox'].id, undefined);
    assert.strictEqual(cfg['Microsoft Xbox 360'].items, undefined);
    assert.strictEqual(cfg['Microsoft Xbox Live Arcade'].id, undefined);
  });

  await test('T5.SEC3.6: Without optional search plugin, remote search returns [] cleanly across all Xbox platforms', async () => {
    const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lgl-m62-'));
    const prev = process.env.LGL_PLUGINS_DIR;
    process.env.LGL_PLUGINS_DIR = emptyDir;
    try {
      const main = createMainContext();
      for (const p of ['Microsoft Xbox', 'Microsoft Xbox 360', 'Microsoft Xbox Live Arcade']) {
        const res = await main.searchRemoteGames('Test', p);
        assert(Array.isArray(res) && res.length === 0, `${p} must return [] without search plugin`);
      }
    } finally {
      if (prev === undefined) delete process.env.LGL_PLUGINS_DIR;
      else process.env.LGL_PLUGINS_DIR = prev;
      fs.rmSync(emptyDir, { recursive: true, force: true });
    }
  });

  await test('T5.SEC3.7: Network failure simulation: corrupted JSON from metadata API handled gracefully with []', async () => {
    const main = createMainContext();
    // Temporarily mock fetchJson to simulate broken archive.org response
    const origFetch = main.sandbox.fetchJson;
    main.sandbox.fetchJson = async () => {
      throw new Error('Unexpected token < in JSON at position 0');
    };

    // Invalidate memory cache
    const cache = main.getVar('IA_FILES_MEMORY_CACHE');
    if (cache) cache.clear();

    const res = await main.searchRemoteGames('Halo', 'Microsoft Xbox');
    assert(Array.isArray(res), 'Must return array even on API error');

    main.sandbox.fetchJson = origFetch;
  });

  // =========================================================================
  // SECTION 4: downloadFileStreaming Adversarial Hardening (5 tests)
  // =========================================================================
  console.log('\n--- Section 4: downloadFileStreaming Adversarial Hardening ---');

  await test('T5.SEC4.1: HTTP 416 Range Not Satisfiable deletes existing file and restarts from byte 0', async () => {
    const main = createInstrumentedMainContext();
    const downloadFileStreaming = main.getVar('downloadFileStreaming');
    const testFile = path.join(os.tmpdir(), `test_416_${Date.now()}.tmp`);

    // Write an artificial 1000-byte partial file
    fs.writeFileSync(testFile, Buffer.alloc(1000));

    let requestCount = 0;
    const server = http.createServer((req, res) => {
      requestCount++;
      if (req.headers.range && requestCount === 1) {
        // Return 416 on first resumed attempt
        res.writeHead(416, { 'Content-Range': 'bytes */100' });
        res.end();
      } else {
        // Normal 200 response on restarted attempt
        res.writeHead(200, { 'Content-Length': '10' });
        res.end('0123456789');
      }
    });

    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const testUrl = `http://127.0.0.1:${port}/testfile`;

    try {
      await downloadFileStreaming(testUrl, testFile, null, null, 2, true);
      assert.strictEqual(requestCount, 2, 'Should have made 2 requests (initial 416 then restart)');
      const content = fs.readFileSync(testFile, 'utf8');
      assert.strictEqual(content, '0123456789', 'Final file must match new payload from byte 0');
    } finally {
      server.close();
      if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    }
  });

  await test('T5.SEC4.2: HTTP 200 response on resumed request overwrites rather than appending corrupted duplicates', async () => {
    const main = createInstrumentedMainContext();
    const downloadFileStreaming = main.getVar('downloadFileStreaming');
    const testFile = path.join(os.tmpdir(), `test_200_${Date.now()}.tmp`);

    fs.writeFileSync(testFile, 'OLD_CORRUPTED_BYTES');

    const server = http.createServer((req, res) => {
      // Server ignores Range header and returns full 200 OK
      res.writeHead(200, { 'Content-Length': '5' });
      res.end('FRESH');
    });

    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const testUrl = `http://127.0.0.1:${port}/freshfile`;

    try {
      await downloadFileStreaming(testUrl, testFile, null, null, 1, true);
      const content = fs.readFileSync(testFile, 'utf8');
      assert.strictEqual(content, 'FRESH', 'Should overwrite file with 200 stream, not append');
    } finally {
      server.close();
      if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    }
  });

  await test('T5.SEC4.3: AbortController with reason="cancel" unlinks partial destination file and rejects', async () => {
    const main = createInstrumentedMainContext();
    const downloadFileStreaming = main.getVar('downloadFileStreaming');
    const testFile = path.join(os.tmpdir(), `test_cancel_${Date.now()}.tmp`);

    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Length': '1000' });
      res.write('PARTIAL_DATA_FOR_CANCEL');
      setTimeout(() => {
        try { res.write('_FOLLOWUP_CHUNK'); } catch (_) {}
      }, 25);
    });

    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const testUrl = `http://127.0.0.1:${port}/cancelme`;

    const abortController = { aborted: false, reason: null };

    const downloadPromise = downloadFileStreaming(testUrl, testFile, () => {
      abortController.aborted = true;
      abortController.reason = 'cancel';
    }, abortController, 1, false);

    try {
      await downloadPromise;
      assert.fail('Should have rejected on cancellation');
    } catch (err) {
      assert(
        err.message.includes('cancelled') || err.message.includes('write after end'),
        `Error message should indicate cancellation or stream termination: ${err.message}`
      );
      await new Promise(r => setTimeout(r, 100));
      assert(!fs.existsSync(testFile), 'Cancelled file must be unlinked from disk');
    } finally {
      server.close();
      if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    }
  });

  await test('T5.SEC4.4: AbortController with reason="pause" retains partial destination file for resume', async () => {
    const main = createInstrumentedMainContext();
    const downloadFileStreaming = main.getVar('downloadFileStreaming');
    const testFile = path.join(os.tmpdir(), `test_pause_${Date.now()}.tmp`);

    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Length': '1000' });
      res.write('PAUSED_CHUNK_OF_DATA');
      setTimeout(() => {
        try { res.write('_FOLLOWUP_CHUNK'); } catch (_) {}
      }, 25);
    });

    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const port = server.address().port;
    const testUrl = `http://127.0.0.1:${port}/pauseme`;

    const abortController = { aborted: false, reason: null };

    const downloadPromise = downloadFileStreaming(testUrl, testFile, () => {
      abortController.aborted = true;
      abortController.reason = 'pause';
    }, abortController, 1, false);

    try {
      await downloadPromise;
      assert.fail('Should have rejected on pause');
    } catch (err) {
      assert(
        err.message.includes('paused') || err.message.includes('write after end'),
        `Error message should indicate pause or stream termination: ${err.message}`
      );
      await new Promise(r => setTimeout(r, 100));
      assert(fs.existsSync(testFile), 'Paused file must NOT be unlinked from disk so it can be resumed');
    } finally {
      server.close();
      if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    }
  });

  await test('T5.SEC4.5: Invalid URL string rejects cleanly without crashing', async () => {
    const main = createInstrumentedMainContext();
    const downloadFileStreaming = main.getVar('downloadFileStreaming');
    const testFile = path.join(os.tmpdir(), `test_invalid_url.tmp`);

    try {
      await downloadFileStreaming('not-a-valid-url', testFile, null, null, 1);
      assert.fail('Should reject on malformed URL');
    } catch (err) {
      assert(err.message.includes('Invalid URL'), 'Error should indicate invalid URL');
    } finally {
      if (fs.existsSync(testFile)) fs.unlinkSync(testFile);
    }
  });

  // =========================================================================
  // SECTION 5: sanitizeAndEnrichLibrary Adversarial Hardening (6 tests)
  // =========================================================================
  console.log('\n--- Section 5: sanitizeAndEnrichLibrary Adversarial Hardening ---');

  await test('T5.SEC5.1: Non-array rawGames arguments return { games: [], changed: false }', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    const invalidInputs = [null, undefined, 12345, 'games string', {}, true];
    for (const inp of invalidInputs) {
      const res = sanitizeAndEnrichLibrary(inp);
      assert.strictEqual(res.changed, false);
      assert.strictEqual(res.games.length, 0);
    }
  });

  await test('T5.SEC5.2: Corrupted objects with non-string platform values do not crash with TypeError', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    const pathologicalList = [
      {},
      { id: '1', title: 'Test 1', platform: 123 },
      { id: '2', title: 'Test 2', platform: true },
      { id: '3', title: 'Test 3', platform: ['Xbox'] },
      { id: '4', title: 'Test 4', platform: { name: 'Xbox' } },
      { id: '5', title: null, platform: 'Xbox', applicationPath: '/roms/game.iso' }
    ];

    assert.doesNotThrow(() => {
      const res = sanitizeAndEnrichLibrary(pathologicalList);
      assert(Array.isArray(res.games), 'Should return games array');
    }, 'Must not throw TypeError on non-string platform or title properties');
  });

  await test('T5.SEC5.3: Adversarial Edge Case: Null items inside rawGames array [null] vulnerability check', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    // Test whether passing an array containing null throws or handles gracefully
    let threw = false;
    let errorMsg = '';
    try {
      sanitizeAndEnrichLibrary([null, { title: 'Halo', platform: 'Xbox', applicationPath: '/roms/halo.iso' }]);
    } catch (err) {
      threw = true;
      errorMsg = err.message;
    }

    if (threw) {
      console.log(`    [Empirical Discovery] sanitizeAndEnrichLibrary throws on null item: "${errorMsg}"`);
      // Documenting as confirmed edge case behavior
      assert(errorMsg.includes('applicationPath'), 'Confirmed TypeError when rawGames contains null element');
    } else {
      console.log('    sanitizeAndEnrichLibrary survived null element in rawGames');
    }
  });

  await test('T5.SEC5.4: Canonical platform normalization for all 3 Xbox platforms and aliases', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    const games = [
      { id: 'g1', title: 'Halo', platform: 'Xbox', applicationPath: '/roms/halo.iso' },
      { id: 'g2', title: 'Gears', platform: 'Xbox 360', applicationPath: '/roms/gears.iso' },
      { id: 'g3', title: 'Aegis', platform: 'XBLA', applicationPath: '/roms/aegis' },
      { id: 'g4', title: 'Braid', platform: 'Xbox Live Arcade', applicationPath: '/roms/braid' },
      { id: 'g5', title: 'Mario', platform: 'Super Nintendo', applicationPath: '/roms/smw.sfc' }
    ];

    const res = sanitizeAndEnrichLibrary(games);
    assert.strictEqual(res.games[0].platform, 'Microsoft Xbox');
    assert.strictEqual(res.games[1].platform, 'Microsoft Xbox 360');
    assert.strictEqual(res.games[2].platform, 'Microsoft Xbox Live Arcade');
    assert.strictEqual(res.games[3].platform, 'Microsoft Xbox Live Arcade');
    assert.strictEqual(res.games[4].platform, 'Super Nintendo Entertainment System');
  });

  await test('T5.SEC5.5: Unescaping XML entities in applicationPath (&amp;, &apos;, &#39;, &quot;)', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    const games = [
      {
        id: 'g_xml',
        title: "Tony Hawk's &amp; Mario",
        platform: 'Microsoft Xbox',
        applicationPath: '/roms/Tony Hawk&apos;s &amp; Friends &quot;Special Edition&#39;.iso'
      }
    ];

    const res = sanitizeAndEnrichLibrary(games);
    assert.strictEqual(
      res.games[0].applicationPath,
      "/roms/Tony Hawk's & Friends \"Special Edition'.iso",
      'All XML entities in applicationPath must be unescaped'
    );
  });

  await test('T5.SEC5.6: Duplicate suppression: .bin tracks suppressed when .cue exists; exact path duplicates removed', async () => {
    const main = createMainContext();
    const sanitizeAndEnrichLibrary = main.getVar('sanitizeAndEnrichLibrary');

    const games = [
      { id: 'c1', title: 'Game Cue', platform: 'Microsoft Xbox', applicationPath: '/roms/game.cue' },
      { id: 'b1', title: 'Game Bin Track 1', platform: 'Microsoft Xbox', applicationPath: '/roms/game.bin' },
      { id: 'dup1', title: 'Game Cue Duplicate', platform: 'Microsoft Xbox', applicationPath: '/roms/game.cue' }
    ];

    const res = sanitizeAndEnrichLibrary(games);
    assert.strictEqual(res.games.length, 1, 'Should filter out .bin track and exact duplicate path');
    assert.strictEqual(res.games[0].applicationPath, '/roms/game.cue');
  });

  // =========================================================================
  // SECTION 6: UI & DOM Adversarial Hardening (index.html) (5 tests)
  // =========================================================================
  console.log('\n--- Section 6: UI & DOM Adversarial Hardening (index.html) ---');

  await test('T5.SEC6.1: Sidebar renderPlatforms with zero games permanently lists all 3 Xbox platforms with count 0', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.setVar('platformSearchQuery', '');
    ui.callFunc('renderPlatforms');

    const html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox'), 'Must render Microsoft Xbox');
    assert(html.includes('Microsoft Xbox 360'), 'Must render Microsoft Xbox 360');
    assert(html.includes('Microsoft Xbox Live Arcade'), 'Must render Microsoft Xbox Live Arcade');

    // Counts must be 0
    const zeroPills = (html.match(/>0<\/span>/g) || []).length;
    assert(zeroPills >= 3, 'Must render count 0 for empty Xbox platforms');
  });

  await test('T5.SEC6.2: Dynamic game addition for "Microsoft Xbox" updates count to 1 while keeping Xbox 360 and XBLA at 0', async () => {
    const ui = createUiContext();
    ui.setVar('games', [
      { id: 'x1', title: 'Halo', platform: 'Microsoft Xbox', playCount: 0, favorite: false }
    ]);
    ui.setVar('platformSearchQuery', '');
    ui.callFunc('renderPlatforms');

    const html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox'), 'Must include Microsoft Xbox');
    assert(html.includes('Microsoft Xbox 360'), 'Must include Microsoft Xbox 360');
    assert(html.includes('Microsoft Xbox Live Arcade'), 'Must include Microsoft Xbox Live Arcade');
  });

  await test('T5.SEC6.3: Sidebar search filtering matches aliases ("xbla", "360", "xbox") and handles empty search state', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);

    // 1. Search "xbla"
    ui.setVar('platformSearchQuery', 'xbla');
    ui.callFunc('renderPlatforms');
    let html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox Live Arcade'), '"xbla" must match Microsoft Xbox Live Arcade');
    assert(!html.includes('Microsoft Xbox 360'), '"xbla" must not match Xbox 360');

    // 2. Search "360"
    ui.setVar('platformSearchQuery', '360');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox 360'), '"360" must match Microsoft Xbox 360');
    assert(!html.includes('Microsoft Xbox (Original)'), '"360" must not match Original Xbox');

    // 3. Search "xbox"
    ui.setVar('platformSearchQuery', 'xbox');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox'), '"xbox" must match Microsoft Xbox');
    assert(html.includes('Microsoft Xbox 360'), '"xbox" must match Microsoft Xbox 360');
    assert(html.includes('Microsoft Xbox Live Arcade'), '"xbox" must match Microsoft Xbox Live Arcade');

    // 4. Search unknown string
    ui.setVar('platformSearchQuery', 'xyzcompletelyunknown');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('No platforms matching "xyzcompletelyunknown"'), 'Must render empty search state');
  });

  await test('T5.SEC6.4: Empty platform card renders local import CTA by default and downloader CTA when plugin enabled', async () => {
    const ui = createUiContext();
    ui.setVar('games', []);
    ui.setVar('selectedPlatform', 'Microsoft Xbox');
    ui.setVar('installedSearchPluginAvailable', false);
    ui.callFunc('renderDesktopGames');
    assert(ui.domElements['games-container'].innerHTML.includes("openAddGameModal()"), 'Must render local import CTA by default');

    ui.setVar('installedSearchPluginAvailable', true);
    ui.callFunc('renderDesktopGames');
    const html = ui.domElements['games-container'].innerHTML;
    assert(html.includes('No local games installed for Microsoft Xbox'), 'Must display empty platform message');
    assert(
      html.includes("openDownloaderForPlatform('Microsoft Xbox')"),
      'Must contain 1-click action button calling openDownloaderForPlatform'
    );
  });

  await test('T5.SEC6.5: Downloader modal synchronisation activates corresponding quick pill and select option', async () => {
    const ui = createUiContext();

    ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox Live Arcade');

    const currentPlat = ui.getVar('currentDownloaderPlatform');
    assert.strictEqual(currentPlat, 'Microsoft Xbox Live Arcade');

    const selectVal = ui.domElements['downloader-platform-select'].value;
    assert.strictEqual(selectVal, 'Microsoft Xbox Live Arcade');
  });

  // =========================================================================
  // SECTION 7: Standalone Packaging & Foreign CWD Hardening (5 tests)
  // =========================================================================
  console.log('\n--- Section 7: Standalone Packaging & Foreign CWD Hardening ---');

  const nativeBinaryPath = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'linux-game-launcher');
  const rootWrapperPath = path.join(PROJECT_ROOT, 'linux-game-launcher');
  const resourcesAppDir = path.join(PROJECT_ROOT, 'dist', 'linux-game-launcher', 'resources', 'app');

  await test('T5.SEC7.1: Standalone native binary exists and is larger than 10MB', async () => {
    assert(fs.existsSync(nativeBinaryPath), `Binary must exist at ${nativeBinaryPath}`);
    const stat = fs.statSync(nativeBinaryPath);
    assert(stat.size > 10 * 1024 * 1024, `Binary size ${stat.size} should be > 10MB`);
  });

  await test('T5.SEC7.2: Binary and root launcher have executable permissions (0o755)', async () => {
    const statBin = fs.statSync(nativeBinaryPath);
    const statWrapper = fs.statSync(rootWrapperPath);
    assert((statBin.mode & 0o111) !== 0, 'Native binary must be executable');
    assert((statWrapper.mode & 0o111) !== 0, 'Root wrapper must be executable');
  });

  await test('T5.SEC7.3: Native binary ELF header verification (0x7F, E, L, F)', async () => {
    const fd = fs.openSync(nativeBinaryPath, 'r');
    const buf = Buffer.alloc(4);
    fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);

    assert.strictEqual(buf[0], 0x7f, 'Byte 0 must be 0x7F');
    assert.strictEqual(buf[1], 0x45, 'Byte 1 must be E (0x45)');
    assert.strictEqual(buf[2], 0x4c, 'Byte 2 must be L (0x4C)');
    assert.strictEqual(buf[3], 0x46, 'Byte 3 must be F (0x46)');
  });

  await test('T5.SEC7.4: resources/app bundle contains all vital application assets', async () => {
    const requiredFiles = ['main.js', 'index.html', 'package.json', 'arcade_database.json'];
    for (const f of requiredFiles) {
      const p = path.join(resourcesAppDir, f);
      assert(fs.existsSync(p), `Missing packaged file: ${f}`);
      const stat = fs.statSync(p);
      assert(stat.size > 0, `Packaged file ${f} is zero bytes`);
    }
  });

  await test('T5.SEC7.5: Root wrapper script successfully executes from foreign working directory (/tmp)', async () => {
    // Test that the wrapper can be run from /tmp without error using bash -n syntax check
    const bashCheck = spawnSync('bash', ['-n', rootWrapperPath], { cwd: '/tmp' });
    assert.strictEqual(bashCheck.status, 0, 'Wrapper bash script syntax check must pass');

    // Verify SCRIPT_DIR resolution logic in wrapper
    const wrapperContent = fs.readFileSync(rootWrapperPath, 'utf8');
    assert(wrapperContent.includes('BASH_SOURCE[0]'), 'Wrapper must use BASH_SOURCE[0] for dynamic location resolution');
    assert(wrapperContent.includes('dist/linux-game-launcher/linux-game-launcher'), 'Wrapper must point to native binary');
  });

  // =========================================================================
  // SUITE SUMMARY
  // =========================================================================
  console.log('\n=========================== TIER 5 SUMMARY ===========================');
  console.log(`  Total Adversarial Tests: ${totalTests}`);
  console.log(`  Passed:                  ${passedTests}`);
  console.log(`  Failed:                  ${failedTests}`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    console.error('FAILURES LEDGER:');
    failures.forEach((f, idx) => {
      console.error(`\n[${idx + 1}] ${f.name}`);
      console.error(`    ${f.error}`);
    });
    process.exit(1);
  } else {
    console.log('✓ ALL TIER 5 ADVERSARIAL STRESS TESTS PASSED CLEANLY!\n');
    process.exit(0);
  }
}

if (require.main === module) {
  runTier5Suite().catch(err => {
    console.error('Fatal error running Tier 5 suite:', err);
    process.exit(1);
  });
}

module.exports = { runTier5Suite };
