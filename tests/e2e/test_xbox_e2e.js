#!/usr/bin/env node
/**
 * Master E2E Test Suite Runner for Linux Game Launcher v1.0
 * Microsoft Xbox Family Support (Microsoft Xbox, Xbox 360, Xbox Live Arcade)
 *
 * Runs 4 tiers of opaque-box tests:
 * - Tier 1: Feature Coverage (75 tests, >=5 per feature for all 15 features)
 * - Tier 2: Boundary & Corner Cases (75 tests, >=5 per feature)
 * - Tier 3: Cross-Feature Interactions (12 tests)
 * - Tier 4: Real-World Workloads (8 tests)
 * Total: 170 test cases
 */

const { registerTier1Tests } = require('./tier1_feature_coverage.test');
const { registerTier2Tests } = require('./tier2_boundary_corner.test');
const { registerTier3Tests } = require('./tier3_cross_feature.test');
const { registerTier4Tests } = require('./tier4_real_world.test');
const { registerTier5Tests } = require('./tier5_audit_security_and_bugs.test');

// ANSI Color Helpers
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m'
};

class TestSuite {
  constructor() {
    this.tests = [];
    this.results = [];
  }

  test(name, fn) {
    let tier = 1;
    if (name.startsWith('T2.')) tier = 2;
    else if (name.startsWith('T3.')) tier = 3;
    else if (name.startsWith('T4.')) tier = 4;
    else if (name.startsWith('T5.')) tier = 5;

    this.tests.push({ name, fn, tier });
  }

  async run(options = {}) {
    const { targetTier = null, filterPattern = null, bail = false, summaryOnly = false } = options;

    console.log(`\n${colors.bold}${colors.cyan}======================================================================${colors.reset}`);
    console.log(`${colors.bold}${colors.cyan}  Linux Game Launcher v1.0 — Microsoft Xbox Family E2E Test Suite   ${colors.reset}`);
    console.log(`${colors.bold}${colors.cyan}======================================================================${colors.reset}\n`);

    const selectedTests = this.tests.filter(t => {
      if (targetTier !== null && t.tier !== targetTier) return false;
      if (filterPattern && !filterPattern.test(t.name)) return false;
      return true;
    });

    console.log(`${colors.gray}Discovered ${this.tests.length} total tests. Running ${selectedTests.length} tests...${colors.reset}\n`);

    const startTime = Date.now();
    let passedCount = 0;
    let failedCount = 0;
    let currentTier = null;

    for (let i = 0; i < selectedTests.length; i++) {
      const t = selectedTests[i];

      if (t.tier !== currentTier) {
        currentTier = t.tier;
        const tierNames = {
          1: 'Tier 1: Feature Coverage (Isolation & Happy Path)',
          2: 'Tier 2: Boundary & Corner Cases',
          3: 'Tier 3: Cross-Feature Interactions',
          4: 'Tier 4: Real-World Workloads',
          5: 'Tier 5: Security Hardening & Bug Audit Regression Suite'
        };
        console.log(`\n${colors.bold}${colors.yellow}--- ${tierNames[currentTier] || `Tier ${currentTier}`} ---${colors.reset}\n`);
      }

      const tStart = Date.now();
      let error = null;
      try {
        await t.fn();
        passedCount++;
        const duration = Date.now() - tStart;
        if (!summaryOnly) {
          console.log(`  ${colors.green}✓ PASS${colors.reset} ${colors.white}${t.name}${colors.reset} ${colors.gray}(${duration}ms)${colors.reset}`);
        }
        this.results.push({ ...t, passed: true, duration, error: null });
      } catch (err) {
        failedCount++;
        const duration = Date.now() - tStart;
        error = err;
        console.log(`  ${colors.red}✗ FAIL${colors.reset} ${colors.bold}${colors.red}${t.name}${colors.reset} ${colors.gray}(${duration}ms)${colors.reset}`);
        console.log(`    ${colors.red}Error: ${err.message}${colors.reset}`);
        if (err.stack) {
          const stackLine = err.stack.split('\n')[1] || '';
          console.log(`    ${colors.gray}${stackLine.trim()}${colors.reset}`);
        }
        this.results.push({ ...t, passed: false, duration, error: err });

        if (bail) {
          console.log(`\n${colors.yellow}Bailing out after first failure.${colors.reset}`);
          break;
        }
      }
    }

    const totalDuration = Date.now() - startTime;

    // Summary Breakdown
    console.log(`\n${colors.bold}${colors.cyan}=========================== TEST SUMMARY ===========================${colors.reset}`);

    const tierStats = { 1: { pass: 0, fail: 0 }, 2: { pass: 0, fail: 0 }, 3: { pass: 0, fail: 0 }, 4: { pass: 0, fail: 0 }, 5: { pass: 0, fail: 0 } };
    for (const r of this.results) {
      if (tierStats[r.tier]) {
        if (r.passed) tierStats[r.tier].pass++;
        else tierStats[r.tier].fail++;
      }
    }

    for (let t = 1; t <= 5; t++) {
      const s = tierStats[t];
      const total = s.pass + s.fail;
      if (total > 0) {
        const statusColor = s.fail === 0 ? colors.green : colors.red;
        console.log(`  Tier ${t}: ${statusColor}${s.pass}/${total} passed${colors.reset} (${s.fail} failed)`);
      }
    }

    console.log(`${colors.gray}----------------------------------------------------------------------${colors.reset}`);
    const overallColor = failedCount === 0 ? colors.green : colors.red;
    console.log(`  Total:  ${overallColor}${passedCount}/${this.results.length} passed${colors.reset} (${failedCount} failed) across ${selectedTests.length} tests in ${totalDuration}ms`);
    console.log(`${colors.bold}${colors.cyan}======================================================================${colors.reset}\n`);

    return {
      total: this.results.length,
      passed: passedCount,
      failed: failedCount,
      duration: totalDuration,
      results: this.results
    };
  }
}

async function main() {
  const suite = new TestSuite();

  // Register all tiers
  registerTier1Tests(suite);
  registerTier2Tests(suite);
  registerTier3Tests(suite);
  registerTier4Tests(suite);
  registerTier5Tests(suite);

  // Parse command line arguments
  const args = process.argv.slice(2);
  let targetTier = null;
  let filterPattern = null;
  let bail = false;
  let summaryOnly = false;

  for (const arg of args) {
    if (arg.startsWith('--tier=')) {
      targetTier = parseInt(arg.split('=')[1], 10);
    } else if (arg.startsWith('--filter=')) {
      filterPattern = new RegExp(arg.split('=')[1], 'i');
    } else if (arg === '--bail') {
      bail = true;
    } else if (arg === '--summary') {
      summaryOnly = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(`
Usage: node tests/e2e/test_xbox_e2e.js [options]

Options:
  --tier=<1|2|3|4>    Run only tests from the specified tier
  --filter=<pattern>  Filter tests by regex name pattern
  --bail              Stop execution upon first test failure
  --summary           Only output the final summary (less verbose)
  --help, -h          Show this help message
      `);
      process.exit(0);
    }
  }

  const report = await suite.run({ targetTier, filterPattern, bail, summaryOnly });

  if (report.failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

if (require.main === module) {
  main().catch(err => {
    console.error('Fatal test runner error:', err);
    process.exit(2);
  });
}

module.exports = { TestSuite };
