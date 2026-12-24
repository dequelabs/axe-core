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
const { root, findPages, runPages } = require('./lib/pages');
const { evaluateReport } = require('./lib/page');
const { formatGoals } = require('./lib/goals');

main().catch(err => {
  console.error(err);
  process.exit(1);
});

async function main() {
  const only = (process.env.HTML_TEST_RULES || '')
    .split(',')
    .map(rule => rule.trim())
    .filter(Boolean);
  // mocha's --fail-zero counts tests before --delay declares them, so
  // findPages() throws when there is nothing to run
  const runs = await runPages(findPages(only));

  const goals = [];
  for (const { file, rule, report } of runs) {
    goals.push(...declareSuite(file, rule, report));
  }
  if (goals.length) {
    after(() => {
      console.log('\n' + formatGoals(goals).join('\n'));
    });
  }

  run();
}

/**
 * Declare one page's tests.
 *
 * @return {Object[]} The page's goals, from evaluateReport()
 */
function declareSuite(file, rule, report) {
  if (report.skipped) {
    describe(`${rule} (${file})`, () => {
      it(`${report.skipped} (skipped)`);
    });
    return [];
  }
  if (report.fatal) {
    describe(`${rule} (${file})`, () => {
      it('runs axe on the page', () => {
        throw new Error(report.fatal);
      });
    });
    return [];
  }

  const { tests, unmatched, errors, goals } = evaluateReport(report, root);
  describe(`${rule} (${file})`, () => {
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
  return goals;
}

function fail(messages) {
  if (messages.length) {
    throw new Error('\n  ' + messages.join('\n  '));
  }
}
