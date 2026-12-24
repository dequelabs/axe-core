const fs = require('fs');
const path = require('path');
const collect = require('./collect');
const { checkExpectation, actualResult } = require('./check');

/**
 * Load one test page and collect what axe reported on it.
 *
 * @param {import('selenium-webdriver').WebDriver} driver
 * @param {string} url
 * @param {string} rule The rule under test
 * @return {Promise<Object>} collect()'s report
 */
async function runPage(driver, url, rule) {
  await driver.get(url);
  const hasAxe = await driver.executeScript('return typeof axe === "object"');
  if (!hasAxe) {
    return { fatal: `axe did not load on ${url}` };
  }
  const ruleInfo = await driver.executeScript(
    `const rule = axe._audit.rules.find(rule => rule.id === arguments[0]);
    return rule ? { enabled: rule.enabled, tags: rule.tags } : null;`,
    rule
  );
  if (!ruleInfo) {
    return { fatal: `axe has no rule "${rule}"` };
  }
  // Like the JSON runner: rules that are deprecated and disabled don't run
  if (ruleInfo.tags.includes('deprecated') && !ruleInfo.enabled) {
    return { skipped: `${rule} is deprecated and disabled` };
  }
  return driver.executeAsyncScript(
    `(${collect.toString()})(arguments[0], arguments[arguments.length - 1]);`,
    { rule }
  );
}

/**
 * Turn a page report into test outcomes.
 *
 * @param {Object} report collect()'s report
 * @param {string} root Repository root, to find source lines
 * @return {{
 *   tests: Array<{ title: string, skip: string|false, location: string, failures: string[] }>,
 *   unmatched: string[],
 *   errors: string[],
 *   goals: Array<{ where: string, goal: string, actual: string|null, isPinned: boolean, expectation: Object }>
 * }}
 */
function evaluateReport(report, root) {
  const lines = new SourceLines(root);
  const tests = report.tests.map(test => ({
    title: test.title,
    skip: test.skip,
    location: lines.locate(
      test,
      test.skip ? `data-test-skip="${test.skip}"` : `data-test="${test.title}"`
    ),
    expectations: 0,
    failures: []
  }));
  const errors = report.errors.map(err =>
    err.tag ? `${err.message}: ${err.tag} (${lines.locate(err)})` : err.message
  );

  const goals = [];
  for (const expectation of report.expectations) {
    if (expectation.test === null) {
      continue; // already reported by collect() as an error
    }
    const test = tests[expectation.test];
    test.expectations++;
    const { attrs } = expectation;
    if ('data-goal' in attrs && !test.skip) {
      goals.push({
        where: `${label(expectation)} (${lines.locate(expectation)})`,
        goal: attrs['data-goal'],
        actual: actualResult(expectation),
        isPinned: 'data-expect' in attrs,
        expectation
      });
    }
    for (const failure of checkExpectation(expectation)) {
      test.failures.push(
        `${label(expectation)} (${lines.locate(expectation)}): ${failure}`
      );
    }
  }

  const titles = new Map();
  for (const test of tests) {
    if (!test.title.trim()) {
      errors.push(
        test.skip
          ? `data-test-skip needs a reason, or a data-test title next to it (${test.location})`
          : `a test has an empty title (${test.location})`
      );
    } else if (titles.has(test.title)) {
      errors.push(`duplicate test title "${test.title}" (${test.location})`);
    }
    titles.set(test.title, test);
    if (!test.skip && test.expectations === 0) {
      test.failures.push(
        'no expectations: put data-expect (or data-expect-not, data-goal) on an element in it'
      );
    }
  }

  const unmatched = report.unmatched.map(
    item =>
      `${label(item)} (${lines.locate(item)}) was ${item.type} but has no expectation`
  );

  return { tests, unmatched, errors, goals };
}

function label(item) {
  return item.id ? `#${item.id}` : item.tag;
}

/**
 * Finds the line an element comes from, so failures point into the source.
 * Pages are looked up by the path the browser loaded them from.
 */
class SourceLines {
  constructor(root) {
    this.root = root;
    this.files = new Map();
  }

  read(urlPath) {
    if (!this.files.has(urlPath)) {
      const file = path.join(this.root, urlPath);
      this.files.set(
        urlPath,
        fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : null
      );
    }
    return this.files.get(urlPath);
  }

  /**
   * The line of an element: the nth line declaring its id (nth among
   * elements with that id), or else the line of its nearest test.
   *
   * @param {{ path: string|null, id: string|null, nth?: number, near?: string|null }} item
   * @param {string} [text] What to look for when the item has no id
   * @return {string} path:line, or just the path when the line is not found
   */
  locate(item, text) {
    if (!item.path) {
      return 'unknown file';
    }
    const relative = item.path.replace(/^\//, '');
    const source = this.read(item.path);
    if (!source) {
      return relative;
    }
    if (item.id) {
      // id="x" as its own attribute: not data-testid="x", not id="x1"
      const id = item.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`(^|\\s)id=(["']?)${id}\\2(?=[\\s/>]|$)`);
      const found = source
        .map((line, index) => (pattern.test(line) ? index : -1))
        .filter(index => index !== -1);
      const index = found[item.nth || 0] ?? found[0];
      if (index !== undefined) {
        return `${relative}:${index + 1}`;
      }
    }
    const texts = text
      ? [text]
      : item.near
        ? ['"', "'"].flatMap(quote => [
            `data-test=${quote}${item.near}${quote}`,
            `data-test-skip=${quote}${item.near}${quote}`
          ])
        : [];
    for (const needle of texts) {
      const index = source.findIndex(line => line.includes(needle));
      if (index !== -1) {
        return `${relative}:${index + 1}`;
      }
    }
    return relative;
  }
}

module.exports = { runPage, evaluateReport };
