const path = require('path');
const { assert } = require('chai');
const { startServer } = require('../lib/server');
const { buildDriver } = require('../lib/driver');
const { runPage, evaluateReport } = require('../lib/page');

const root = path.resolve(__dirname, '../../../..');
const pages = 'test/integration/html-runner/self-test/aria-hidden-focus';

describe('html-runner self-test pages', function () {
  this.timeout(60000);
  let passing;
  let failing;

  before(async () => {
    const server = await startServer(root);
    const driver = await buildDriver();
    try {
      for (const name of ['passing', 'failing']) {
        const url = `${server.origin}/${pages}/${name}.test.html`;
        const report = await runPage(driver, url, 'aria-hidden-focus');
        assert.isUndefined(report.fatal, report.fatal);
        const outcome = evaluateReport(report, root);
        if (name === 'passing') {
          passing = outcome;
        } else {
          failing = outcome;
        }
      }
    } finally {
      await driver.quit();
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

    it('reports page errors', () => {
      const errors = failing.errors.join('\n');
      assert.include(errors, 'duplicate id "dup"');
      assert.include(errors, 'unknown attribute data-expect-partial-message');
      assert.match(
        errors,
        /expectation is not inside a data-test or data-test-skip element: <p id="outside"/
      );
      assert.include(errors, 'duplicate test title "duplicate title"');
      assert.lengthOf(failing.errors, 4);
    });

    it('reports elements the rule reported without an expectation, in frames too', () => {
      const unmatched = failing.unmatched.join('\n');
      assert.lengthOf(failing.unmatched, 3, unmatched);
      assert.match(
        unmatched,
        /#no-expectation \(.*failing\.test\.html:\d+\) was failed but has no expectation/
      );
      assert.match(
        unmatched,
        /<p aria-hidden="true"> \(.*failing\.test\.html\) was passed but has no expectation/
      );
      assert.match(
        unmatched,
        /#frame-no-expectation \(.*frames\/unmarked\.html:\d+\) was failed but has no expectation/
      );
    });
  });
});
