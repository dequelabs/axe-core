const { assert } = require('chai');
const { JSDOM } = require('jsdom');
const { planLock, lockSource, findByPath } = require('../lib/lock');

function expectation(attrs, type, extra = {}) {
  return {
    attrs,
    results: type
      ? [{ rule: 'r', type, failureSummary: null, checks: {} }]
      : [],
    ...extra
  };
}

/**
 * A goal as collect() reports it: allAttrs is every attribute the browser
 * saw on the element, attrs the expectation attributes among them.
 */
function goal(allAttrs, plan, domPath = [0, 1, 0], tag = '<div>') {
  const attrs = {};
  for (const [name, value] of Object.entries(allAttrs)) {
    if (/^data-(expect|goal)/.test(name)) {
      attrs[name] = value;
    }
  }
  return {
    where: '#x',
    plan,
    expectation: { attrs, allAttrs, domPath: { steps: domPath }, tag }
  };
}

/**
 * Lock goals in a page body; returns the rewritten body.
 */
function lockBody(body, goals) {
  const source = `<!doctype html>\n<html>\n<head></head>\n<body>\n${body}\n</body>\n</html>\n`;
  const result = lockSource(source, goals);
  return { ...result, body: result.text.split('\n').slice(4, -3).join('\n') };
}

describe('html-runner lock', () => {
  describe('planLock', () => {
    it('pins a goal that is not reached', () => {
      assert.deepEqual(
        planLock(expectation({ 'data-goal': 'passed' }, 'failed')),
        { expect: 'failed', shouldKeepGoal: true }
      );
    });

    it('drops a goal that is reached', () => {
      assert.deepEqual(
        planLock(
          expectation(
            { 'data-expect': 'incomplete', 'data-goal': 'passed' },
            'passed'
          )
        ),
        { expect: 'passed', shouldKeepGoal: false }
      );
    });

    it('reads no result as inapplicable', () => {
      assert.deepEqual(
        planLock(expectation({ 'data-goal': 'inapplicable' }, null)),
        { expect: 'inapplicable', shouldKeepGoal: false }
      );
    });

    it('turns data-expect-not into the result', () => {
      assert.deepEqual(
        planLock(
          expectation(
            { 'data-expect-not': 'failed', 'data-goal': 'passed' },
            'incomplete'
          )
        ),
        { expect: 'incomplete', shouldKeepGoal: true }
      );
    });

    it('changes nothing when the result is already pinned', () => {
      assert.isNull(
        planLock(
          expectation(
            { 'data-expect': 'failed', 'data-goal': 'passed' },
            'failed'
          )
        )
      );
    });

    it('refuses to pin a regression', () => {
      const plan = planLock(
        expectation(
          { 'data-expect': 'incomplete', 'data-goal': 'passed' },
          'failed'
        )
      );
      assert.deepEqual(plan, { refuse: 'expected incomplete, got failed' });
    });

    it('refuses a result data-expect-not rules out', () => {
      const plan = planLock(
        expectation(
          { 'data-expect-not': 'failed', 'data-goal': 'passed' },
          'failed'
        )
      );
      assert.deepEqual(plan, {
        refuse: 'expected anything but failed, got failed'
      });
    });

    it('refuses more than one result', () => {
      const plan = planLock({
        attrs: { 'data-goal': 'passed' },
        results: [
          { rule: 'r', type: 'passed' },
          { rule: 'r', type: 'failed' }
        ]
      });
      assert.deepEqual(plan, { refuse: 'more than one result for one rule' });
    });

    it('refuses a reached goal whose other expectations would still fail', () => {
      const plan = planLock(
        expectation(
          {
            'data-expect': 'failed',
            'data-expect-message': 'Focusable',
            'data-goal': 'passed'
          },
          'passed'
        )
      );
      assert.deepEqual(plan, {
        refuse:
          'with data-expect="passed" it would still fail: expected the failure summary to include "Focusable", got no failure summary'
      });
    });

    it('refuses a goal not reached whose expectation fails for another reason', () => {
      const plan = planLock(
        expectation(
          {
            'data-expect-not': 'incomplete',
            'data-expect-message': 'nope',
            'data-goal': 'passed'
          },
          'failed'
        )
      );
      assert.match(plan.refuse, /^expected the failure summary to include/);
    });
  });

  describe('lockSource', () => {
    it('adds data-expect before a goal that is not reached', () => {
      const { body, locked, refused } = lockBody(
        '<div id="x" data-goal="passed">a</div>',
        [
          goal(
            { id: 'x', 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          )
        ]
      );
      assert.equal(
        body,
        '<div id="x" data-expect="failed" data-goal="passed">a</div>'
      );
      assert.deepEqual(locked, [
        '#x: data-expect="failed" (goal passed not reached)'
      ]);
      assert.deepEqual(refused, []);
    });

    it('keeps one attribute per line when the source has one per line', () => {
      const { body } = lockBody(
        '<div\n  id="x"\n  data-goal="passed"\n>\n  a\n</div>',
        [
          goal(
            { id: 'x', 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          )
        ]
      );
      assert.equal(
        body,
        '<div\n  id="x"\n  data-expect="failed"\n  data-goal="passed"\n>\n  a\n</div>'
      );
    });

    it('replaces data-goal with data-expect when the goal is reached', () => {
      const { body, locked } = lockBody(
        '<div id="x" data-goal="passed" class="c">a</div>',
        [
          goal(
            { id: 'x', 'data-goal': 'passed', class: 'c' },
            { expect: 'passed', shouldKeepGoal: false }
          )
        ]
      );
      assert.equal(body, '<div id="x" data-expect="passed" class="c">a</div>');
      assert.deepEqual(locked, ['#x: goal reached, now data-expect="passed"']);
    });

    it('updates data-expect and removes data-goal when the goal is reached', () => {
      const { body } = lockBody(
        "<div\n  id='x'\n  data-expect=incomplete\n  data-goal='passed'\n>a</div>",
        [
          goal(
            { id: 'x', 'data-expect': 'incomplete', 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          )
        ]
      );
      assert.equal(body, '<div\n  id=\'x\'\n  data-expect="passed"\n>a</div>');
    });

    it('replaces data-expect-not with data-expect', () => {
      const { body } = lockBody(
        '<div data-expect-not="failed" data-goal="passed">a</div>',
        [
          goal(
            { 'data-expect-not': 'failed', 'data-goal': 'passed' },
            { expect: 'incomplete', shouldKeepGoal: true }
          )
        ]
      );
      assert.equal(
        body,
        '<div data-expect="incomplete" data-goal="passed">a</div>'
      );
    });

    it('replaces data-expect-not and drops data-goal when the goal is reached', () => {
      const { body } = lockBody(
        '<div data-expect-not="failed" data-goal="passed">a</div>',
        [
          goal(
            { 'data-expect-not': 'failed', 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          )
        ]
      );
      assert.equal(body, '<div data-expect="passed">a</div>');
    });

    it('locks several goals in one page', () => {
      const { body } = lockBody(
        '<div data-goal="passed">a</div>\n<div data-goal="failed">b</div>',
        [
          goal(
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true },
            [0, 1, 0]
          ),
          goal(
            { 'data-goal': 'failed' },
            { expect: 'failed', shouldKeepGoal: false },
            [0, 1, 1]
          )
        ]
      );
      assert.equal(
        body,
        '<div data-expect="failed" data-goal="passed">a</div>\n<div data-expect="failed">b</div>'
      );
    });

    it('finds an element in a declarative shadow root', () => {
      const { body, refused } = lockBody(
        '<div>\n  <span></span>\n  <template shadowrootmode="open">\n    <p></p>\n    <div data-goal="passed">a</div>\n  </template>\n</div>',
        [
          goal(
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true },
            [0, 1, 0, 'shadow', 1]
          )
        ]
      );
      assert.deepEqual(refused, []);
      assert.include(
        body,
        '<div data-expect="failed" data-goal="passed">a</div>'
      );
    });

    it('maps offsets past the axe script the server adds', () => {
      // No <head>: the axe script goes after <html>, before the element
      const source =
        '<html><body><div data-goal="passed">a</div></body></html>';
      const { text } = lockSource(source, [
        goal(
          { 'data-goal': 'passed' },
          { expect: 'failed', shouldKeepGoal: true }
        )
      ]);
      assert.equal(
        text,
        '<html><body><div data-expect="failed" data-goal="passed">a</div></body></html>'
      );
    });

    it('keeps a byte order mark and the offsets after it', () => {
      const source =
        '\uFEFF<!doctype html><html><head><title>t</title></head><body><div data-goal="passed">a</div></body></html>';
      const { text, refused } = lockSource(source, [
        goal(
          { 'data-goal': 'passed' },
          { expect: 'failed', shouldKeepGoal: true }
        )
      ]);
      assert.deepEqual(refused, []);
      assert.equal(
        text,
        '\uFEFF<!doctype html><html><head><title>t</title></head><body><div data-expect="failed" data-goal="passed">a</div></body></html>'
      );
    });

    it('refuses an element that is not where the browser saw it', () => {
      const { text, locked, refused } = lockBody(
        '<div id="x" data-goal="passed">a</div>',
        [
          goal(
            { id: 'x', 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true },
            [0, 1, 1]
          )
        ]
      );
      assert.include(text, '<div id="x" data-goal="passed">a</div>');
      assert.deepEqual(locked, []);
      assert.deepEqual(refused, [
        "#x: not at the same place in the source, so it can't be found in the source (did a script build or move it?)"
      ]);
    });

    it('refuses a look-alike: same tag and goal, another attribute differs', () => {
      // A script removed #first, so the browser's #second is at #first's place
      const { text, refused } = lockBody(
        '<div id="first" data-goal="passed">a</div><div id="second" data-goal="passed">b</div>',
        [
          goal(
            { id: 'second', 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true },
            [0, 1, 0]
          )
        ]
      );
      assert.notInclude(text, 'data-expect');
      assert.match(
        refused[0],
        /^#x: its id attribute differs between the source and the browser/
      );
    });

    it('refuses an attribute the source does not have', () => {
      const { refused } = lockBody('<div data-goal="passed">a</div>', [
        goal(
          { 'data-goal': 'passed', 'aria-hidden': 'true' },
          { expect: 'failed', shouldKeepGoal: true }
        )
      ]);
      assert.match(refused[0], /^#x: its aria-hidden attribute differs/);
    });

    it('refuses an element whose tag differs', () => {
      const { refused } = lockBody('<p data-goal="passed">a</p>', [
        goal(
          { 'data-goal': 'passed' },
          { expect: 'failed', shouldKeepGoal: true }
        )
      ]);
      assert.match(
        refused[0],
        /^#x: <p> in the source is <div> in the browser/
      );
    });

    it('throws rather than apply the same element twice', () => {
      const twice = goal(
        { 'data-goal': 'passed' },
        { expect: 'passed', shouldKeepGoal: false }
      );
      assert.throws(
        () => lockBody('<div data-goal="passed">a</div>', [twice, twice]),
        /overlapping edits/
      );
    });
    it('refuses when a script added an element before it', () => {
      // The browser saw a <p> first in <body>; the source has none, so the
      // same index would land on the look-alike in the next test
      const look = { 'aria-hidden': 'true', 'data-goal': 'passed' };
      const { text, refused } = lockBody(
        '<div aria-hidden="true" data-goal="passed">a</div><div aria-hidden="true" data-goal="passed">b</div>',
        [
          {
            ...goal(look, { expect: 'failed', shouldKeepGoal: true }),
            expectation: {
              attrs: { 'data-goal': 'passed' },
              allAttrs: look,
              tag: '<div>',
              domPath: {
                steps: [0, 1, 1],
                siblings: [['html'], ['head', 'body'], ['p', 'div', 'div']]
              }
            }
          }
        ]
      );
      assert.notInclude(text, 'data-expect');
      assert.match(
        refused[0],
        /^#x: the elements around it differ between the source and the browser \(div div vs p div div\)/
      );
    });

    it('refuses an attribute it edits written twice on the element', () => {
      const { text, refused } = lockBody(
        '<div data-goal="passed" data-goal="failed">a</div>',
        [
          goal(
            { 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          )
        ]
      );
      assert.notInclude(text, 'data-expect');
      assert.deepEqual(refused, ['#x: data-goal is written twice on it']);
    });
  });

  describe('findByPath', () => {
    it("skips the shadow root template when counting a host's children", () => {
      const { document } = new JSDOM(
        '<div><template shadowrootmode="open"><i></i></template><b></b></div>'
      ).window;
      assert.equal(
        findByPath(document, { steps: [0, 1, 0, 0] }).el.localName,
        'b'
      );
      assert.equal(
        findByPath(document, { steps: [0, 1, 0, 'shadow', 0] }).el.localName,
        'i'
      );
    });

    it('returns null for a step that does not exist', () => {
      const { document } = new JSDOM('<div></div>').window;
      assert.isNull(findByPath(document, { steps: [0, 1, 0, 'shadow', 0] }).el);
      assert.isNull(findByPath(document, { steps: [0, 1, 5] }).el);
      assert.isNull(findByPath(document, null).el);
    });

    it('treats only an open or closed shadowrootmode as a shadow root', () => {
      const { document } = new JSDOM(
        '<div><template shadowrootmode="bogus"></template><b></b></div>'
      ).window;
      assert.equal(
        findByPath(document, { steps: [0, 1, 0, 1] }).el.localName,
        'b'
      );
    });
  });
});
