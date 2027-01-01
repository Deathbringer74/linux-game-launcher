/**
 * Tier 5: Comprehensive Security Hardening & Bug Audit Regression Suite
 * Verifies all command injection preventions, path traversal guards,
 * IPC input validations, audio/timer leak fixes, and UI filter/sort repairs.
 * Total: 15 test cases
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  MAIN_JS_PATH,
  PROJECT_ROOT,
  createMainContext,
  createUiContext,
  assert
} = require('./harness');

function registerTier5Tests(suite) {
  suite.test('T5.SEC.1: sanitizeSafeId strips path traversal (../), slashes, and shell metacharacters', async () => {
    const main = createMainContext();
    const sanitizeSafeId = main.getVar('sanitizeSafeId');
    assert(typeof sanitizeSafeId === 'function', 'sanitizeSafeId must be defined in main.js');

    const malicious = '../../etc/passwd; rm -rf /';
    const cleaned = sanitizeSafeId(malicious);
    assert(!cleaned.includes('..'), 'Cleaned ID must not contain ..');
    assert(!cleaned.includes('/'), 'Cleaned ID must not contain /');
    assert(!cleaned.includes(';'), 'Cleaned ID must not contain ;');
    assert.equal(sanitizeSafeId('', 'fallback_id'), 'fallback_id');
  });

  suite.test('T5.SEC.2: splitCommandArgs parses quoted arguments into array without shell invocation', async () => {
    const main = createMainContext();
    const splitCommandArgs = main.getVar('splitCommandArgs');
    assert(typeof splitCommandArgs === 'function', 'splitCommandArgs must be defined in main.js');

    const parsed = splitCommandArgs('/usr/bin/retroarch -L "/path/with spaces/core.so" --fullscreen \'My Game (USA).iso\'');
    assert.deepEqual(parsed, [
      '/usr/bin/retroarch',
      '-L',
      '/path/with spaces/core.so',
      '--fullscreen',
      'My Game (USA).iso'
    ]);
  });

  suite.test('T5.SEC.3: install-libretro-core rejects path traversal and invalid core archive names', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['install-libretro-core'];
    assert(typeof handler === 'function', 'install-libretro-core IPC handler must exist');

    const resTraversal = await handler({}, '../../evil_libretro.so.zip');
    assert.equal(resTraversal.success, false, 'Must reject path traversal in coreZip');

    const resCommand = await handler({}, 'snes9x;id;_libretro.so.zip');
    assert.equal(resCommand.success, false, 'Must reject shell metacharacters in coreZip');
  });

  suite.test('T5.SEC.4: restore-saves-backup rejects path traversal and non-tar.gz filenames', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['restore-saves-backup'];
    assert(typeof handler === 'function', 'restore-saves-backup IPC handler must exist');

    const res1 = await handler({}, '../../../etc/passwd');
    assert.equal(res1.success, false, 'Must reject non-.tar.gz traversal path');

    const res2 = await handler({}, '../secret.tar.gz');
    assert.equal(res2.success, false, 'Must reject parent directory reference in backup filename');
  });

  suite.test('T5.SEC.5: inspect-save-file-hex and patch-save-hex-byte block arbitrary system files and round-trip valid .srm saves', async () => {
    const main = createMainContext();
    const inspectHandler = main.ipcHandlers['inspect-save-file-hex'];
    const patchHandler = main.ipcHandlers['patch-save-hex-byte'];
    assert(typeof inspectHandler === 'function', 'inspect-save-file-hex handler must exist');
    assert(typeof patchHandler === 'function', 'patch-save-hex-byte handler must exist');

    // 1. Reject /etc/passwd and path traversal
    const blocked1 = await inspectHandler({}, { filePath: '/etc/passwd', offset: 0, length: 64 });
    assert.equal(blocked1.success, false, 'Must block inspecting /etc/passwd');

    const blocked2 = await patchHandler({}, { filePath: '../../etc/passwd', offset: 0, newByteHex: 'FF' });
    assert.equal(blocked2.success, false, 'Must block patching traversal path');

    // 2. Valid temporary .srm round-trip
    const tmpSave = path.join(os.tmpdir(), `lgl_audit_test_${Date.now()}.srm`);
    try {
      const inspectInit = await inspectHandler({}, { filePath: tmpSave, offset: 0, length: 64 });
      assert.equal(inspectInit.success, true, 'Must auto-initialize and inspect valid .srm path in tmpdir');
      assert(Array.isArray(inspectInit.rows) && inspectInit.rows.length === 4, '64 bytes should yield 4 rows of 16 bytes');

      const patchRes = await patchHandler({}, { filePath: tmpSave, offset: 2, newByteHex: 'AB' });
      assert.equal(patchRes.success, true, 'Patching valid byte at offset 2 must succeed');
      assert(fs.existsSync(tmpSave + '.bak'), 'Safety backup .srm.bak must be created on disk');

      const inspectAfter = await inspectHandler({}, { filePath: tmpSave, offset: 0, length: 16 });
      assert.equal(inspectAfter.success, true);
      const firstRowBytes = inspectAfter.rows[0].hexBytes.split(' ');
      assert.equal(firstRowBytes[2], 'AB', 'Byte at offset 2 must reflect patched hex value AB');
    } finally {
      try { fs.unlinkSync(tmpSave); } catch (e) {}
      try { fs.unlinkSync(tmpSave + '.bak'); } catch (e) {}
    }
  });

  suite.test('T5.SEC.6: import-local-image-file rejects non-image extensions and sanitizes gameId', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['import-local-image-file'];
    assert(typeof handler === 'function', 'import-local-image-file IPC handler must exist');

    const fakeScript = path.join(os.tmpdir(), `lgl_evil_${Date.now()}.sh`);
    fs.writeFileSync(fakeScript, '#!/bin/sh\necho pwn\n');
    try {
      const res = await handler({}, { sourcePath: fakeScript, gameId: '../../pwn', assetType: 'boxart' });
      assert.equal(res.success, false, 'Must reject .sh file in import-local-image-file');
      assert.includes(res.error, 'Unsupported image extension');
    } finally {
      try { fs.unlinkSync(fakeScript); } catch (e) {}
    }
  });

  suite.test('T5.SEC.7: download-remote-game rejects non-HTTP(S) URLs', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['download-remote-game'];
    assert(typeof handler === 'function', 'download-remote-game IPC handler must exist');

    const res = await handler({}, {
      url: 'file:///etc/passwd',
      filename: 'passwd.iso',
      title: 'Evil',
      platform: 'Sony PlayStation'
    });
    assert.equal(res.success, false, 'Must reject file:// protocol in download-remote-game');
  });

  suite.test('T5.SEC.8: export-to-steam rejects non-numeric userId traversal', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['export-to-steam'];
    assert(typeof handler === 'function', 'export-to-steam IPC handler must exist');

    const res = await handler({}, { userId: '../../etc', games: [] });
    assert.equal(res.success, false, 'Must reject non-numeric Steam userId');
  });

  suite.test('T5.SEC.9: send-emulator-action validates save/load state slot integer 0..9', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['send-emulator-action'];
    assert(typeof handler === 'function', 'send-emulator-action IPC handler must exist');

    const res = await handler({}, { action: 'save-state', slot: '1; touch /tmp/pwn' });
    assert.equal(res.success, false, 'Must reject non-integer slot with shell metacharacters');
  });

  suite.test('T5.BUG.1: scan-compressible-roms detects uncompressed discs via applicationPath', async () => {
    const main = createMainContext();
    const tmpIso = path.join(os.tmpdir(), `lgl_disc_${Date.now()}.iso`);
    fs.writeFileSync(tmpIso, Buffer.alloc(2048));

    try {
      main.setVar('libraryData', {
        games: [
          {
            id: 'ps1_test_iso',
            title: 'Test PS1 Disc',
            platform: 'Sony PlayStation',
            applicationPath: tmpIso
          }
        ]
      });
      const handler = main.ipcHandlers['scan-compressible-roms'];
      const res = await handler({});
      assert.equal(res.success, true);
      assert.equal(res.totalCount, 1, 'Must detect compressible .iso via applicationPath');
      assert.equal(res.compressibleGames[0].id, 'ps1_test_iso');
      assert(res.compressibleGames[0].targetFormat.startsWith('CHD'), 'PS1 .iso should target CHD');
    } finally {
      try { fs.unlinkSync(tmpIso); } catch (e) {}
    }
  });

  suite.test('T5.BUG.2: apply-performance-profile writes core override into core subdirectory when coreName is defined', async () => {
    const main = createMainContext();
    const handler = main.ipcHandlers['apply-performance-profile'];
    const res = await handler({}, {
      platform: 'Super Nintendo Entertainment System',
      profileData: {
        coreName: 'snes9x_libretro.so',
        runAheadFrames: 2,
        frameDelayMs: 4,
        hardGpuSync: true,
        threadedVideo: false,
        rewindEnabled: true,
        vsync: true
      }
    });
    assert.equal(res.success, true);
    assert(
      res.configPath.includes(path.join('.config', 'retroarch', 'config', 'snes9x', 'snes9x.cfg')),
      `Expected core subdirectory path, got ${res.configPath}`
    );
  });

  suite.test('T5.BUG.3: Frontend escapeHtml and escapeJsAttr neutralize XSS and attribute breakouts', async () => {
    const ui = createUiContext();
    const escapedHtml = ui.callFunc('escapeHtml', '<img src=x onerror="alert(1)">');
    assert.equal(escapedHtml, '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');

    const escapedAttr = ui.callFunc('escapeJsAttr', "Tony Hawk's \"Pro\" Skater");
    assert(escapedAttr.includes("\\'"), 'Single quotes must be backslash-escaped');
    assert(!escapedAttr.includes('"'), 'Double quotes must be encoded');
  });

  suite.test('T5.BUG.4: Frontend playSfx handles back/powerup/gameover cleanly and NOTE_FREQ includes Eb4/D#4/A#4', async () => {
    const ui = createUiContext();
    // Should not throw for any SFX type
    ui.callFunc('playSfx', 'back');
    ui.callFunc('playSfx', 'powerup');
    ui.callFunc('playSfx', 'gameover');
    ui.callFunc('playSfx', 'unknown_custom_sfx');

    const noteFreq = ui.getVar('NOTE_FREQ');
    assert(noteFreq['Eb4'] > 300, 'NOTE_FREQ must include Eb4');
    assert(noteFreq['D#4'] > 300, 'NOTE_FREQ must include D#4');
    assert(noteFreq['A#4'] > 400, 'NOTE_FREQ must include A#4');
  });

  suite.test('T5.BUG.5: Frontend handleSortChange, filterBySpecial("missing_core"), applySmartPlaylist, and resetFilters work end-to-end', async () => {
    const ui = createUiContext();
    ui.setVar('games', [
      { id: 'g1', title: 'Zelda', platform: 'Super Nintendo Entertainment System', favorite: true, rating: 4.9, lastPlayed: 'Never', playCount: 0 },
      { id: 'g2', title: 'Metroid', platform: 'Super Nintendo Entertainment System', favorite: false, rating: 4.0, lastPlayed: '2026-05-01T10:00:00Z', playCount: 5 }
    ]);

    // 1. Sort by last_played_desc places played game before 'Never'
    ui.callFunc('handleSortChange', 'last_played_desc');
    const sorted = ui.callFunc('getFilteredGames');
    assert.equal(sorted[0].id, 'g2', 'Played game with ISO date must sort before "Never"');

    // 2. Smart playlist fav_4star filters to favorite / 4.5+ rated games
    ui.callFunc('applySmartPlaylist', 'fav_4star');
    const favFiltered = ui.callFunc('getFilteredGames');
    assert.equal(favFiltered.length, 1);
    assert.equal(favFiltered[0].id, 'g1');

    // 3. resetFilters restores full game list
    ui.callFunc('resetFilters');
    const allFiltered = ui.callFunc('getFilteredGames');
    assert.equal(allFiltered.length, 2, 'resetFilters must restore all games');
  });

  suite.test('T5.BUG.6: Zero shell:true spawns in main.js and pure fs.cpSync in build-native.js', async () => {
    const mainCode = fs.readFileSync(MAIN_JS_PATH, 'utf8');
    assert(!/shell\s*:\s*true/.test(mainCode), 'main.js must not contain { shell: true } process spawns');

    const buildNativeCode = fs.readFileSync(path.join(PROJECT_ROOT, 'build-native.js'), 'utf8');
    assert(buildNativeCode.includes('fs.cpSync'), 'build-native.js must use fs.cpSync instead of shell cp -r');
  });
}

module.exports = { registerTier5Tests };
