/* global run */
/**
 * Rule integration tests written as HTML pages: every
 * test/integration/rules/<rule>/**\/*.test.html is loaded as a full page and
 * checked against the data-expect attributes on its elements. See
 * test/integration/rules/README.md for the format.
 *
 * Run with mocha --delay: the pages are loaded first, then their tests are
 * declared from what each page contains (so tests built by scripts, in shadow
 * roots or in frames are all found), then mocha runs them.
 *
 * WTR_BROWSER picks chrome (default), firefox or firefox-nightly. HTML_TEST_RULES limits
 * the run to a comma-separated list of rules. HTML_TEST_DIR swaps the rules
 * folder for another one laid out the same way (the runner's own tests use it).
 */
const fs = require('fs');
const path = require('path');
const { globSync } = require('glob');
const { startServer } = require('./lib/server');
const { buildDriver } = require('./lib/driver');
const { runPage, evaluateReport } = require('./lib/page');

const root = path.resolve(__dirname, '../../..');
const rulesDir = process.env.HTML_TEST_DIR || 'test/integration/rules';

main().catch(err => {
  console.error(err);
  process.exit(1);
});

async function main() {
  if (!fs.existsSync(path.join(root, 'axe.js'))) {
    throw new Error('axe.js is missing: run `pnpm run build` first');
  }

  const only = (process.env.HTML_TEST_RULES || '')
    .split(',')
    .map(rule => rule.trim())
    .filter(Boolean);
  const files = globSync(`${rulesDir}/*/**/*.test.html`, { cwd: root })
    .map(file => file.split(path.sep).join('/'))
    .filter(file => !only.length || only.includes(ruleOf(file)))
    .sort();
  // mocha's --fail-zero counts tests before --delay declares them, so check here
  if (!files.length) {
    throw new Error(
      `no *.test.html pages found${only.length ? ` for ${only.join(', ')}` : ''}`
    );
  }

  const server = await startServer(root);
  const driver = await buildDriver();

  try {
    for (const file of files) {
      const rule = ruleOf(file);
      let report;
      try {
        report = await runPage(driver, `${server.origin}/${file}`, rule);
      } catch (err) {
        report = { fatal: String(err.stack || err) };
      }
      declareSuite(file, rule, report);
    }
  } finally {
    await driver.quit();
    await server.close();
  }

  run();
}

function ruleOf(file) {
  return file.slice(rulesDir.length + 1).split('/')[0];
}

function declareSuite(file, rule, report) {
  if (report.skipped) {
    describe(`${rule} (${file})`, () => {
      it(`${report.skipped} (skipped)`);
    });
    return;
  }

  describe(`${rule} (${file})`, () => {
    if (report.fatal) {
      it('runs axe on the page', () => {
        throw new Error(report.fatal);
      });
      return;
    }

    const { tests, unmatched, errors } = evaluateReport(report, root);

    it('is a well-formed test page', () => {
      if (!tests.length) {
        errors.push('the page has no data-test elements');
      }
      fail(errors);
    });

    it(`has an expectation on every element ${rule} reports`, () => {
      fail(unmatched);
    });

    for (const test of tests) {
      if (test.skip) {
        const reason = test.skip === test.title ? '' : ` - ${test.skip}`;
        it(`${test.title}${reason} (skipped, ${test.location})`);
        continue;
      }
      it(test.title, () => {
        fail(test.failures);
      });
    }
  });
}

function fail(messages) {
  if (messages.length) {
    throw new Error('\n  ' + messages.join('\n  '));
  }
}
