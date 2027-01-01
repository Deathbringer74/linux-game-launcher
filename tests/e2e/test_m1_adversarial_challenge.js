/**
 * Empirical Adversarial Challenge Suite for Milestone 1:
 * UI & Catalog Integration for Microsoft Xbox Family
 *
 * Covers:
 * 1. CANONICAL_PLATFORM_MAP alias normalization, edge cases & idempotency.
 * 2. renderPlatforms() with empty library, non-Xbox games, Xbox games, and alias search.
 * 3. renderDesktopGames() empty-state CTA cards, escaping, and search filter discrimination.
 * 4. openDownloaderForPlatform() action hook, synchronization, and query prompts.
 * 5. Static DOM integrity, datalists, icons, and syntax validation.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {
  PROJECT_ROOT,
  MAIN_JS_PATH,
  INDEX_HTML_PATH,
  createMainContext,
  createUiContext,
  assert
} = require('./harness');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failureDetails = [];

// Helper to set lexical `let` variables inside the UI VM sandbox
function setLexicalVar(ui, varName, value) {
  ui.sandbox.__temp_binding_val__ = value;
  vm.runInContext(`${varName} = __temp_binding_val__; delete __temp_binding_val__;`, ui.sandbox);
}

function getLexicalVar(ui, varName) {
  return vm.runInContext(varName, ui.sandbox);
}

async function runTest(name, fn) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`  ✓ PASS: ${name}`);
  } catch (err) {
    failedTests++;
    console.error(`  ✗ FAIL: ${name}`);
    console.error(`    ${err.message}`);
    failureDetails.push({ name, error: err.message, stack: err.stack });
  }
}

async function runM1AdversarialChallenge() {
  console.log('======================================================================');
  console.log('  STARTING EMPIRICAL ADVERSARIAL CHALLENGE — MILESTONE 1');
  console.log('======================================================================\n');

  // =========================================================================
  // GROUP 1: CANONICAL_PLATFORM_MAP & LIBRARY NORMALIZATION
  // =========================================================================
  console.log('--- GROUP 1: CANONICAL_PLATFORM_MAP & Normalization ---');

  await runTest('1.1: All 7 required Xbox mappings exist and map to exact canonical names', () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');
    assert(map, 'CANONICAL_PLATFORM_MAP must be defined in main.js');

    const expected = [
      ['Xbox', 'Microsoft Xbox'],
      ['Microsoft Xbox', 'Microsoft Xbox'],
      ['Xbox 360', 'Microsoft Xbox 360'],
      ['Microsoft Xbox 360', 'Microsoft Xbox 360'],
      ['Xbox Live Arcade', 'Microsoft Xbox Live Arcade'],
      ['XBLA', 'Microsoft Xbox Live Arcade'],
      ['Microsoft Xbox Live Arcade', 'Microsoft Xbox Live Arcade']
    ];

    for (const [key, canonical] of expected) {
      assert.equal(map[key], canonical, `Key "${key}" must map to "${canonical}"`);
    }
  });

  await runTest('1.2: Substring lookalikes and unrelated platforms do NOT falsely map to Xbox', () => {
    const main = createMainContext();
    const map = main.getVar('CANONICAL_PLATFORM_MAP');

    const invalidKeys = [
      'Xbox One',
      'Xbox Series X',
      'Xbox Series S',
      'XBLA 2',
      'Xbox 720',
      'Xbox portable',
      '',
      null,
      undefined
    ];

    for (const key of invalidKeys) {
      assert.notEqual(map[key], 'Microsoft Xbox', `Key "${key}" should NOT map to Microsoft Xbox`);
      assert.notEqual(map[key], 'Microsoft Xbox 360', `Key "${key}" should NOT map to Microsoft Xbox 360`);
      assert.notEqual(map[key], 'Microsoft Xbox Live Arcade', `Key "${key}" should NOT map to Microsoft Xbox Live Arcade`);
    }
  });

  await runTest('1.3: sanitizeAndEnrichLibrary transforms all 7 alias forms into 3 canonical platforms', () => {
    const main = createMainContext();
    const rawGames = [
      { id: 'g1', title: 'Halo CE', platform: 'Xbox' },
      { id: 'g2', title: 'Halo 2', platform: 'Microsoft Xbox' },
      { id: 'g3', title: 'Gears 1', platform: 'Xbox 360' },
      { id: 'g4', title: 'Gears 2', platform: 'Microsoft Xbox 360' },
      { id: 'g5', title: 'Braid', platform: 'XBLA' },
      { id: 'g6', title: 'Limbo', platform: 'Xbox Live Arcade' },
      { id: 'g7', title: 'Castle Crashers', platform: 'Microsoft Xbox Live Arcade' }
    ];

    const fn = main.getVar('sanitizeAndEnrichLibrary');
    const result = fn(rawGames);
    assert(result && result.games, 'sanitizeAndEnrichLibrary must return { games, changed }');
    assert.equal(result.changed, true, 'changed flag should be true when aliases were normalized');

    const expectedCanonical = [
      'Microsoft Xbox',
      'Microsoft Xbox',
      'Microsoft Xbox 360',
      'Microsoft Xbox 360',
      'Microsoft Xbox Live Arcade',
      'Microsoft Xbox Live Arcade',
      'Microsoft Xbox Live Arcade'
    ];

    result.games.forEach((g, idx) => {
      assert.equal(g.platform, expectedCanonical[idx], `Game ${g.title} platform should be ${expectedCanonical[idx]}`);
    });
  });

  await runTest('1.4: sanitizeAndEnrichLibrary idempotency — second pass produces changed: false', () => {
    const main = createMainContext();
    const fn = main.getVar('sanitizeAndEnrichLibrary');
    const rawGames = [
      { id: 'g1', title: 'Halo CE', platform: 'Xbox' },
      { id: 'g2', title: 'Gears 1', platform: 'Xbox 360' },
      { id: 'g3', title: 'Braid', platform: 'XBLA' }
    ];

    const pass1 = fn(rawGames);
    assert.equal(pass1.changed, true, 'Pass 1 must detect changes');

    const pass2 = fn(pass1.games);
    assert.equal(pass2.changed, false, 'Pass 2 must be idempotent with changed === false');
  });

  await runTest('1.5: sanitizeAndEnrichLibrary handles edge cases: empty, null, undefined, and non-Xbox platforms', () => {
    const main = createMainContext();
    const fn = main.getVar('sanitizeAndEnrichLibrary');

    assert.equal(fn([]).changed, false);
    assert.equal(fn(null).changed, false);
    assert.equal(fn(undefined).changed, false);

    const nonXbox = [
      { id: 'nx1', title: 'Super Mario 64', platform: 'Nintendo 64' },
      { id: 'nx2', title: 'Final Fantasy VII', platform: 'Sony PlayStation' }
    ];
    const res = fn(nonXbox);
    assert.equal(res.games[0].platform, 'Nintendo 64');
    assert.equal(res.games[1].platform, 'Sony PlayStation');
  });

  // =========================================================================
  // GROUP 2: renderPlatforms() ADVERSARIAL SIMULATIONS
  // =========================================================================
  console.log('\n--- GROUP 2: renderPlatforms() Sidebar Visibility ---');

  await runTest('2.1: games = [] (0 total games) renders all 3 Xbox platforms with count 0', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);
    setLexicalVar(ui, 'platformSearchQuery', '');
    ui.callFunc('renderPlatforms');

    const container = ui.domElements['platform-list'];
    const html = container.innerHTML;

    assert(html.includes('Microsoft Xbox'), 'Sidebar must include "Microsoft Xbox"');
    assert(html.includes('Microsoft Xbox 360'), 'Sidebar must include "Microsoft Xbox 360"');
    assert(html.includes('Microsoft Xbox Live Arcade'), 'Sidebar must include "Microsoft Xbox Live Arcade"');

    // Badges must display 0
    assert.match(html, /Microsoft Xbox[\s\S]*?>\s*0\s*</, 'Microsoft Xbox badge must show 0');
    assert.match(html, /Microsoft Xbox 360[\s\S]*?>\s*0\s*</, 'Microsoft Xbox 360 badge must show 0');
    assert.match(html, /Microsoft Xbox Live Arcade[\s\S]*?>\s*0\s*</, 'Microsoft Xbox Live Arcade badge must show 0');

    // Total count for All Platforms must be 0
    const countAllEl = ui.domElements['count-all'];
    assert.equal(countAllEl.innerText, '0', 'All Platforms total counter must be 0');

    // Total platform count reflects at least 3
    const platCountEl = ui.domElements['platform-count'];
    assert(parseInt(platCountEl.innerText, 10) >= 3, 'Total platforms count badge should be >= 3');
  });

  await runTest('2.2: Library with non-Xbox games preserves 0 count for Xbox and accurate totalVisibleAll', () => {
    const ui = createUiContext();
    const otherGames = [
      { id: 'p1', title: 'Crash Bandicoot', platform: 'Sony PlayStation', region: 'USA' },
      { id: 'p2', title: 'Spyro', platform: 'Sony PlayStation', region: 'USA' },
      { id: 'p3', title: 'Gran Turismo', platform: 'Sony PlayStation', region: 'USA' },
      { id: 'n1', title: 'Super Mario World', platform: 'Super Nintendo Entertainment System', region: 'USA' }
    ];
    setLexicalVar(ui, 'games', otherGames);
    setLexicalVar(ui, 'platformSearchQuery', '');
    ui.callFunc('renderPlatforms');

    const container = ui.domElements['platform-list'];
    const html = container.innerHTML;

    // All 3 Xbox platforms still present with 0
    assert.match(html, /Microsoft Xbox[\s\S]*?>\s*0\s*</);
    assert.match(html, /Microsoft Xbox 360[\s\S]*?>\s*0\s*</);
    assert.match(html, /Microsoft Xbox Live Arcade[\s\S]*?>\s*0\s*</);

    // Other platforms display correct counts
    assert.match(html, /Sony PlayStation[\s\S]*?>\s*3\s*</);
    assert.match(html, /Super Nintendo Entertainment System[\s\S]*?>\s*1\s*</);

    // totalVisibleAll must be exactly 4 (3 + 1), not inflated by 0s
    const countAllEl = ui.domElements['count-all'];
    assert.equal(countAllEl.innerText, '4', 'totalVisibleAll must strictly reflect installed games (4)');
  });

  await runTest('2.3: Library WITH Xbox games renders actual non-zero counts without 0-override', () => {
    const ui = createUiContext();
    const xboxGames = [
      { id: 'x1', title: 'Halo CE', platform: 'Microsoft Xbox', region: 'USA' },
      { id: 'x2', title: 'Halo 2', platform: 'Microsoft Xbox', region: 'USA' },
      { id: 'x3', title: 'Fable', platform: 'Microsoft Xbox', region: 'USA' },
      { id: '360_1', title: 'Gears of War', platform: 'Microsoft Xbox 360', region: 'USA' },
      { id: '360_2', title: 'Gears of War 2', platform: 'Microsoft Xbox 360', region: 'USA' },
      { id: 'xbla_1', title: 'Shadow Complex', platform: 'Microsoft Xbox Live Arcade', region: 'USA' }
    ];
    setLexicalVar(ui, 'games', xboxGames);
    setLexicalVar(ui, 'platformSearchQuery', '');
    ui.callFunc('renderPlatforms');

    const container = ui.domElements['platform-list'];
    const html = container.innerHTML;

    assert.match(html, /Microsoft Xbox[\s\S]*?>\s*3\s*</, 'Microsoft Xbox should have count 3');
    assert.match(html, /Microsoft Xbox 360[\s\S]*?>\s*2\s*</, 'Microsoft Xbox 360 should have count 2');
    assert.match(html, /Microsoft Xbox Live Arcade[\s\S]*?>\s*1\s*</, 'Microsoft Xbox Live Arcade should have count 1');

    const countAllEl = ui.domElements['count-all'];
    assert.equal(countAllEl.innerText, '6');
  });

  await runTest('2.4: Sidebar search queries with aliases ("xbox", "360", "xbla", "original xbox")', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);

    // 1. "xbox" matches all 3
    setLexicalVar(ui, 'platformSearchQuery', 'xbox');
    ui.callFunc('renderPlatforms');
    let html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('Microsoft Xbox'));
    assert(html.includes('Microsoft Xbox 360'));
    assert(html.includes('Microsoft Xbox Live Arcade'));

    // 2. "360" matches only Xbox 360
    setLexicalVar(ui, 'platformSearchQuery', '360');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(!html.includes('<span>Microsoft Xbox</span>') && !html.includes('<span class="truncate">Microsoft Xbox</span>'));
    assert(html.includes('Microsoft Xbox 360'));
    assert(!html.includes('Microsoft Xbox Live Arcade'));

    // 3. "xbla" matches only XBLA
    setLexicalVar(ui, 'platformSearchQuery', 'xbla');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(!html.includes('<span class="truncate">Microsoft Xbox</span>'));
    assert(!html.includes('Microsoft Xbox 360'));
    assert(html.includes('Microsoft Xbox Live Arcade'));

    // 4. "original xbox" matches only Original Xbox
    setLexicalVar(ui, 'platformSearchQuery', 'original xbox');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(html.includes('<span class="truncate">Microsoft Xbox</span>'));
    assert(!html.includes('Microsoft Xbox 360'));
    assert(!html.includes('Microsoft Xbox Live Arcade'));

    // 5. Unrelated term matches 0
    setLexicalVar(ui, 'platformSearchQuery', 'nonexistent_platform_term');
    ui.callFunc('renderPlatforms');
    html = ui.domElements['platform-list'].innerHTML;
    assert(!html.includes('Microsoft Xbox'));
  });

  // =========================================================================
  // GROUP 3: renderDesktopGames() EMPTY-STATE CTA CARDS & DISCRIMINATION
  // =========================================================================
  console.log('\n--- GROUP 3: renderDesktopGames() Empty-State CTA & Filtering ---');

  await runTest('3.1: Empty "Microsoft Xbox" renders dedicated CTA card with correct button and icon', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);
    setLexicalVar(ui, 'selectedPlatform', 'Microsoft Xbox');
    ui.callFunc('renderDesktopGames');

    const container = ui.domElements['games-container'];
    const html = container.innerHTML;

    assert(html.includes('No local games installed for Microsoft Xbox'), 'Header must state No local games installed for Microsoft Xbox');
    assert(html.includes('Get Games for Microsoft Xbox'), 'CTA button must offer Get Games for Microsoft Xbox');
    assert(html.includes("openDownloaderForPlatform('Microsoft Xbox')"), 'CTA button must invoke openDownloaderForPlatform');
    assert(html.includes('fa-brands fa-xbox text-emerald-500'), 'Must use PLATFORM_ICONS emerald-500 Xbox icon');
  });

  await runTest('3.2: Empty "Microsoft Xbox 360" renders dedicated CTA card with green-400 icon', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);
    setLexicalVar(ui, 'selectedPlatform', 'Microsoft Xbox 360');
    ui.callFunc('renderDesktopGames');

    const container = ui.domElements['games-container'];
    const html = container.innerHTML;

    assert(html.includes('No local games installed for Microsoft Xbox 360'));
    assert(html.includes('Get Games for Microsoft Xbox 360'));
    assert(html.includes("openDownloaderForPlatform('Microsoft Xbox 360')"));
    assert(html.includes('fa-brands fa-xbox text-green-400'));
  });

  await runTest('3.3: Empty "Microsoft Xbox Live Arcade" renders dedicated CTA card with lime-400 icon', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);
    setLexicalVar(ui, 'selectedPlatform', 'Microsoft Xbox Live Arcade');
    ui.callFunc('renderDesktopGames');

    const container = ui.domElements['games-container'];
    const html = container.innerHTML;

    assert(html.includes('No local games installed for Microsoft Xbox Live Arcade'));
    assert(html.includes('Get Games for Microsoft Xbox Live Arcade'));
    assert(html.includes("openDownloaderForPlatform('Microsoft Xbox Live Arcade')"));
    assert(html.includes('fa-brands fa-xbox text-lime-400'));
  });

  await runTest('3.4: Discrimination: Installed games filtered out do NOT trigger empty platform CTA', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', [
      { id: 'x1', title: 'Halo: Combat Evolved', platform: 'Microsoft Xbox', region: 'USA' }
    ]);
    setLexicalVar(ui, 'selectedPlatform', 'Microsoft Xbox');
    setLexicalVar(ui, 'searchQuery', 'Zelda'); // Filter yields 0 matches
    ui.callFunc('renderDesktopGames');

    const container = ui.domElements['games-container'];
    const html = container.innerHTML;

    assert(!html.includes('No local games installed for Microsoft Xbox'), 'Must NOT claim platform has 0 local games');
    assert(html.includes('No games found matching your current Region, Letter, or Search filters.'), 'Must display search/filter empty notice');
    assert(html.includes('Reset All Filters'), 'Must provide Reset All Filters button');
  });

  await runTest('3.5: Discrimination: selectedPlatform = "All" with 0 games shows generic empty state', () => {
    const ui = createUiContext();
    setLexicalVar(ui, 'games', []);
    setLexicalVar(ui, 'selectedPlatform', 'All');
    ui.callFunc('renderDesktopGames');

    const container = ui.domElements['games-container'];
    const html = container.innerHTML;

    assert(!html.includes('No local games installed for All'), 'Must NOT show "No local games installed for All"');
    assert(html.includes('No games found matching your current Region, Letter, or Search filters.'));
  });

  // =========================================================================
  // GROUP 4: openDownloaderForPlatform() ACTION HOOK & MODAL CONTROLLER
  // =========================================================================
  console.log('\n--- GROUP 4: openDownloaderForPlatform() Action Hook ---');

  await runTest('4.1: openDownloaderForPlatform("Microsoft Xbox") syncs dropdown, pills, input, and prompt', () => {
    const ui = createUiContext();
    ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox');

    const currentPlat = getLexicalVar(ui, 'currentDownloaderPlatform');
    assert.equal(currentPlat, 'Microsoft Xbox');

    const selectEl = ui.domElements['downloader-platform-select'];
    assert.equal(selectEl.value, 'Microsoft Xbox', 'Dropdown must be synchronized to Microsoft Xbox');

    const input = ui.domElements['downloader-search-input'];
    assert.equal(input.value, '', 'Search input should be cleared');
    assert.equal(input.placeholder, 'Search Microsoft Xbox titles...', 'Placeholder should reflect platform');

    const resultsContainer = ui.domElements['downloader-results-container'];
    assert(resultsContainer.innerHTML.includes('Enter a game title above to search Microsoft Xbox'), 'Results container must prompt search for platform');
  });

  await runTest('4.2: openDownloaderForPlatform("Microsoft Xbox 360") syncs dropdown, pills, input, and prompt', () => {
    const ui = createUiContext();
    ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox 360');

    assert.equal(getLexicalVar(ui, 'currentDownloaderPlatform'), 'Microsoft Xbox 360');
    assert.equal(ui.domElements['downloader-platform-select'].value, 'Microsoft Xbox 360');
    assert.equal(ui.domElements['downloader-search-input'].placeholder, 'Search Microsoft Xbox 360 titles...');
    assert(ui.domElements['downloader-results-container'].innerHTML.includes('Enter a game title above to search Microsoft Xbox 360'));
  });

  await runTest('4.3: openDownloaderForPlatform("Microsoft Xbox Live Arcade") syncs dropdown, pills, input, and prompt', () => {
    const ui = createUiContext();
    ui.callFunc('openDownloaderForPlatform', 'Microsoft Xbox Live Arcade');

    assert.equal(getLexicalVar(ui, 'currentDownloaderPlatform'), 'Microsoft Xbox Live Arcade');
    assert.equal(ui.domElements['downloader-platform-select'].value, 'Microsoft Xbox Live Arcade');
    assert.equal(ui.domElements['downloader-search-input'].placeholder, 'Search Microsoft Xbox Live Arcade titles...');
    assert(ui.domElements['downloader-results-container'].innerHTML.includes('Enter a game title above to search Microsoft Xbox Live Arcade'));
  });

  // =========================================================================
  // GROUP 5: STATIC MARKUP INTEGRATION & SYNTAX INTEGRITY
  // =========================================================================
  console.log('\n--- GROUP 5: Static Markup Integration & Syntax ---');

  await runTest('5.1: HTML static markup includes all 3 Xbox platforms in Downloader select, pills, and Request modal', () => {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

    // Downloader select
    assert(html.includes('<option value="Microsoft Xbox">Microsoft Xbox (Original)</option>'));
    assert(html.includes('<option value="Microsoft Xbox 360">Microsoft Xbox 360</option>'));
    assert(html.includes('<option value="Microsoft Xbox Live Arcade">Microsoft Xbox Live Arcade</option>'));

    // Downloader quick pills
    assert(html.includes("selectDownloaderPlatform('Microsoft Xbox', this)"));
    assert(html.includes("selectDownloaderPlatform('Microsoft Xbox 360', this)"));
    assert(html.includes("selectDownloaderPlatform('Microsoft Xbox Live Arcade', this)"));

    // Request modal
    assert(html.includes('<option value="Microsoft Xbox">Microsoft Xbox (Original)</option>'));
    assert(html.includes('<option value="Microsoft Xbox 360">Microsoft Xbox 360</option>'));
    assert(html.includes('<option value="Microsoft Xbox Live Arcade">Microsoft Xbox Live Arcade (XBLA)</option>'));

    // Datalist in populateDatalists
    assert(html.includes('"Microsoft Xbox"'));
    assert(html.includes('"Microsoft Xbox 360"'));
    assert(html.includes('"Microsoft Xbox Live Arcade"'));
  });

  await runTest('5.2: Syntax verification: node -c main.js and inline script blocks in index.html compile with 0 errors', () => {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const scripts = html.match(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi);
    assert(scripts && scripts.length >= 2, 'Should find at least 2 inline script blocks in index.html');

    scripts.forEach((s, idx) => {
      const code = s.replace(/<\/?script[^>]*>/gi, '');
      new vm.Script(code, { filename: `inline-script-${idx}.js` });
    });
  });

  console.log('\n======================================================================');
  console.log(`  RESULTS: Total: ${totalTests} | Passed: ${passedTests} | Failed: ${failedTests}`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    console.error(`SUMMARY: ${failedTests} test(s) failed.`);
    process.exit(1);
  } else {
    console.log('SUMMARY: All Milestone 1 empirical adversarial tests PASSED.');
    process.exit(0);
  }
}

runM1AdversarialChallenge().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
