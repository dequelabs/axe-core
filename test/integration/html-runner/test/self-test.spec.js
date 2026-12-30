const fs = require('fs');
const path = require('path');
const { assert } = require('chai');
const { startServer } = require('../lib/server');
const { buildDriver } = require('../lib/driver');
const { runPage, evaluateReport } = require('../lib/page');
const { markAll, sourceElements } = require('../lib/lock');

const root = path.resolve(__dirname, '../../../..');
const pages = 'test/integration/html-runner/self-test/aria-hidden-focus';

describe('html-runner self-test pages', function () {
  this.timeout(60000);
  let passing;
  let failing;
  let ruleError;

  before(async () => {
    const server = await startServer(root);
    let driver;
    try {
      driver = await buildDriver();
      const outcomes = {};
      for (const name of ['passing', 'failing', 'rule-error']) {
        const url = `${server.origin}/${pages}/${name}.test.html`;
        const report = await runPage(driver, url, 'aria-hidden-focus');
        assert.isUndefined(report.fatal, report.fatal);
        outcomes[name] = evaluateReport(report, root);
      }
      passing = outcomes.passing;
      failing = outcomes.failing;
      ruleError = outcomes['rule-error'];
    } finally {
      await driver?.quit();
      await server.close();
    }
  });

  function byTitle(outcome) {
    return Object.fromEntries(outcome.tests.map(test => [test.title, test]));
  }

  describe('passing page', () => {
    it('finds every test, including ones in shadow roots and frames', () => {
      assert.deepEqual(
        passing.tests.map(test => test.title),
        [
          'data-expect on a nested element',
          'data-test and data-expect on the same element',
          'data-expect-not and data-goal',
          'data-goal alone claims the element',
          'data-expect-message and data-expect-message-partial',
          'data-rule and data-expect-check',
          'target inside a declarative shadow root',
          'target inside a shadow root built by a script',
          'target inside a frame',
          'an id may repeat across shadow roots',
          'a known gap'
        ]
      );
    });

    it('passes every test that is not skipped', () => {
      for (const test of passing.tests.filter(t => !t.skip)) {
        assert.deepEqual(test.failures, [], test.title);
      }
    });

    it('has no page errors or unmatched results', () => {
      assert.deepEqual(passing.errors, []);
      assert.deepEqual(passing.unmatched, []);
    });

    it('marks data-test-skip as skipped, with its reason and line', () => {
      const test = byTitle(passing)['a known gap'];
      assert.equal(test.skip, 'skipped with a reason, never asserted');
      assert.match(test.location, /passing\.test\.html:\d+$/);
    });
  });

  describe('failing page', () => {
    function failuresOf(title) {
      const test = byTitle(failing)[title];
      assert.isDefined(test, `no test "${title}"`);
      return test.failures.join('\n');
    }

    it('reports a wrong result with the element and its line', () => {
      assert.match(
        failuresOf('wrong result'),
        /^#wrong-type \(test\/integration\/html-runner\/self-test\/aria-hidden-focus\/failing\.test\.html:\d+\): expected passed, got failed$/
      );
    });

    it('points at the line of the id, not of a data-testid with that value', () => {
      assert.match(
        failuresOf('the line of an id, not of a data-testid'),
        /^#late-id \(.*failing\.test\.html:148\): expected passed, got failed$/
      );
    });

    it('reports data-expect-not when the result is the excluded one', () => {
      assert.include(
        failuresOf('data-expect-not matches'),
        'expected anything but failed, got failed'
      );
    });

    it('reports a message missing from the failure summary', () => {
      assert.include(
        failuresOf('message not in the summary'),
        'expected the failure summary to include "no such text"'
      );
    });

    it('reports only the partial phrases that are missing', () => {
      const failures = failuresOf('a partial phrase is missing');
      assert.include(failures, 'to include "no such phrase", got');
      assert.notInclude(failures, '"tabindex"');
    });

    it('reports where check data differs', () => {
      assert.include(
        failuresOf('check data does not match'),
        'check data: non-empty-title.messageKey: expected "emptyAttr", got "noAttr"'
      );
    });

    it('reports invalid attribute values', () => {
      assert.include(
        failuresOf('invalid values'),
        'data-expect="pass" is not one of passed, failed, incomplete, inapplicable'
      );
    });

    it('reports a test without expectations', () => {
      assert.include(
        failuresOf('test without expectations'),
        'no expectations'
      );
    });

    it('reports page errors at the line of the element', () => {
      const file = 'failing\\.test\\.html';
      const expected = [
        `^duplicate id "dup": <p id="dup" .*${file}:76\\)$`,
        `^duplicate id "shadow-dup": .*${file}:112\\)$`,
        `^unknown attribute data-expect-partial-message: .*${file}:76\\)$`,
        `^unknown attribute data-goal-typo: .*${file}:108\\)$`,
        `^expectation is not inside a data-test or data-test-skip element: <p id="outside".*${file}:85\\)$`,
        `^duplicate test title "duplicate title" \\(.*${file}:66\\)$`,
        `^axe does not run in this frame .*<iframe title="No axe".*${file}:117\\)$`,
        `^cannot read this frame \\(cross-origin frames are not supported\\): <iframe id="cross-origin".*${file}:126\\)$`,
        `^axe does not run in this frame: is its src a missing page, or one outside /test/\\?: <iframe title="Missing".*${file}:139\\)$`,
        `^this frame did not load \\(is it loading="lazy"\\?\\): <iframe id="lazy-frame".*${file}:160\\)$`,
        `^data-test-skip needs a reason, or a data-test title next to it \\(.*${file}\\)$`
      ];
      for (const pattern of expected) {
        assert.isTrue(
          failing.errors.some(error => new RegExp(pattern).test(error)),
          `no error matching ${pattern} in:\n${failing.errors.join('\n')}`
        );
      }
      assert.lengthOf(
        failing.errors,
        expected.length,
        failing.errors.join('\n')
      );
    });

    it('reports a rule that throws instead of counting it as incomplete', () => {
      assert.deepEqual(ruleError.errors, [
        'aria-hidden-focus threw an error: check failed on purpose Skipping aria-hidden-focus rule.'
      ]);
    });

    it('reports elements the rule reported without an expectation, in frames too', () => {
      const unmatched = failing.unmatched.join('\n');
      assert.lengthOf(failing.unmatched, 4, unmatched);
      assert.match(
        unmatched,
        /#no-expectation \(.*failing\.test\.html:87\) was failed but has no expectation/
      );
      // No id: it points at the line of its test
      assert.match(
        unmatched,
        /<p aria-hidden="true"> \(.*failing\.test\.html:62\) was passed but has no expectation/
      );
      assert.match(
        unmatched,
        /#frame-no-expectation \(.*frames\/unmarked\.html:7\) was failed but has no expectation/
      );
      // An expectation for another rule does not cover the page's rule
      assert.match(
        unmatched,
        /#other-rule-only \(.*failing\.test\.html:98\) was failed but has no expectation/
      );
    });
  });

  describe('a page marked by markAll()', () => {
    let unmatched;

    before(async () => {
      const server = await startServer(root, { transform: markAll });
      let driver;
      try {
        driver = await buildDriver();
        const url = `${server.origin}/${pages}/failing.test.html`;
        const report = await runPage(driver, url, 'aria-hidden-focus');
        assert.isUndefined(report.fatal, report.fatal);
        unmatched = report.unmatched;
      } finally {
        await driver?.quit();
        await server.close();
      }
    });

    it('gives each unmatched result the mark of its element', () => {
      const source = fs.readFileSync(
        path.join(root, pages, 'failing.test.html'),
        'utf8'
      );
      const entry = sourceElements(source).find(
        ({ el }) => el.id === 'no-expectation'
      );
      const result = unmatched.find(item => item.id === 'no-expectation');
      assert.equal(result.lockAt, String(entry.at));
    });
  });
});
