const { assert } = require('chai');
const {
  checkExpectation,
  validateExpectation,
  findMismatch
} = require('../lib/check');

function result(type, extra = {}) {
  return { rule: 'r', type, failureSummary: null, checks: {}, ...extra };
}

describe('html-runner check', () => {
  describe('checkExpectation', () => {
    it('reads no result as inapplicable', () => {
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect': 'inapplicable' },
          results: []
        }),
        []
      );
      assert.deepEqual(
        checkExpectation({ attrs: { 'data-expect': 'passed' }, results: [] }),
        ['expected passed, got inapplicable']
      );
    });

    it('fails on more than one result for the rule', () => {
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect': 'passed' },
          results: [result('passed'), result('failed')]
        }),
        ['expected one result, got 2: passed, failed']
      );
    });

    it('accepts anything but the data-expect-not result', () => {
      const attrs = { 'data-expect-not': 'failed' };
      assert.deepEqual(
        checkExpectation({ attrs, results: [result('incomplete')] }),
        []
      );
      assert.deepEqual(checkExpectation({ attrs, results: [] }), []);
      assert.deepEqual(
        checkExpectation({ attrs, results: [result('failed')] }),
        ['expected anything but failed, got failed']
      );
    });

    it('does not assert data-goal', () => {
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-goal': 'passed' },
          results: [result('failed')]
        }),
        []
      );
    });

    it('needs a failure summary for message checks', () => {
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect-message': 'Fix' },
          results: [result('passed')]
        }),
        [
          'expected the failure summary to include "Fix", got no failure summary'
        ]
      );
    });

    it('trims and checks each partial phrase', () => {
      const results = [result('failed', { failureSummary: 'a b, c d' })];
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect-message-partial': ' a b ,c' },
          results
        }),
        []
      );
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect-message-partial': 'a b, x, y' },
          results
        }),
        ['expected the failure summary to include "x", "y", got "a b, c d"']
      );
    });

    it('matches check data from YAML', () => {
      const results = [
        result('failed', {
          checks: { 'target-offset': { closestOffset: 0, minOffset: 24 } }
        })
      ];
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect-check': 'target-offset: { closestOffset: 0 }' },
          results
        }),
        []
      );
      assert.deepEqual(
        checkExpectation({
          attrs: { 'data-expect-check': 'target-offset: { minOffset: 44 }' },
          results
        }),
        ['check data: target-offset.minOffset: expected 44, got 24']
      );
    });
  });

  describe('validateExpectation', () => {
    it('rejects unknown result types', () => {
      assert.deepEqual(
        validateExpectation({ attrs: { 'data-goal': 'fail' } }),
        [
          'data-goal="fail" is not one of passed, failed, incomplete, inapplicable'
        ]
      );
    });

    it('rejects data-expect with data-expect-not', () => {
      assert.include(
        validateExpectation({
          attrs: { 'data-expect': 'passed', 'data-expect-not': 'failed' }
        }),
        'use data-expect or data-expect-not, not both'
      );
    });

    it('rejects YAML that is not a mapping', () => {
      assert.deepEqual(
        validateExpectation({ attrs: { 'data-expect-check': '- a' } }),
        ['data-expect-check must be a YAML mapping of check ids to data']
      );
      assert.match(
        validateExpectation({ attrs: { 'data-expect-check': 'a: [' } })[0],
        /^data-expect-check is not valid YAML/
      );
    });

    it('rejects an empty data-rule and empty phrase lists', () => {
      assert.deepEqual(
        validateExpectation({
          attrs: { 'data-rule': '', 'data-expect-message-partial': ' , ' }
        }),
        ['data-rule is empty', 'data-expect-message-partial has no phrases']
      );
    });
  });

  describe('findMismatch', () => {
    it('ignores extra keys and compares primitives as strings', () => {
      assert.isNull(findMismatch({ a: 1 }, { a: '1', b: 2 }, ''));
      assert.isNull(findMismatch({ a: null }, { a: null }, ''));
    });

    it('treats YAML scalars as their text, since the page holds text', () => {
      assert.isNull(findMismatch({ a: true }, { a: 'true' }, ''));
      assert.isNull(findMismatch({ a: null }, { a: 'null' }, ''));
      assert.isNotNull(findMismatch({ a: true }, { a: 'yes' }, ''));
    });

    it('does not let an object match an array', () => {
      assert.isNotNull(findMismatch({ a: { 0: 'x' } }, { a: ['x'] }, ''));
      assert.isNotNull(findMismatch({ a: ['x'] }, { a: { 0: 'x' } }, ''));
    });

    it('names missing keys by path', () => {
      assert.equal(
        findMismatch({ a: { b: 1 } }, { a: {} }, ''),
        'a.b: missing'
      );
    });

    it('matches arrays item for item', () => {
      assert.isNull(
        findMismatch({ a: [1, { b: 2 }] }, { a: [1, { b: 2, c: 3 }] }, '')
      );
      assert.equal(
        findMismatch({ a: [1] }, { a: [1, 2] }, ''),
        'a: expected [1], got [1,2]'
      );
    });

    it('does not let an object match a primitive', () => {
      assert.equal(
        findMismatch({ a: { b: 1 } }, { a: 'x' }, ''),
        'a: expected {"b":1}, got "x"'
      );
      assert.equal(
        findMismatch({ a: 'x' }, { a: { b: 1 } }, ''),
        'a: expected "x", got {"b":1}'
      );
    });
  });
});
