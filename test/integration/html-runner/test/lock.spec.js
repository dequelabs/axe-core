const { assert } = require('chai');
const { planLock, lockSource, findByPath } = require('../lib/lock');
const { JSDOM } = require('jsdom');

function expectation(attrs, type, extra = {}) {
  return {
    attrs,
    results: type
      ? [{ rule: 'r', type, failureSummary: null, checks: {} }]
      : [],
    tag: '<div>',
    ...extra
  };
}

/**
 * Lock one goal in a page body, as the browser would report it.
 */
function lockBody(body, attrs, plan, domPath = [0, 1, 0], tag = '<div>') {
  const source = `<!doctype html>\n<html>\n<head></head>\n<body>\n${body}\n</body>\n</html>\n`;
  const result = lockSource(source, [
    { where: '#x', plan, expectation: { attrs, domPath, tag } }
  ]);
  return { ...result, body: result.text.split('\n').slice(4, -3).join('\n') };
}

describe('html-runner lock', () => {
  describe('planLock', () => {
    it('pins a goal that is not reached', () => {
      assert.deepEqual(
        planLock(expectation({ 'data-goal': 'passed' }, 'failed')),
        {
          expect: 'failed',
          keepGoal: true
        }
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
        { expect: 'passed', keepGoal: false }
      );
    });

    it('reads no result as inapplicable', () => {
      assert.deepEqual(
        planLock(expectation({ 'data-goal': 'inapplicable' }, null)),
        { expect: 'inapplicable', keepGoal: false }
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
        { expect: 'incomplete', keepGoal: true }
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
      assert.equal(plan.refuse, 'expected incomplete, got failed');
    });

    it('refuses a result data-expect-not rules out', () => {
      const plan = planLock(
        expectation(
          { 'data-expect-not': 'failed', 'data-goal': 'passed' },
          'failed'
        )
      );
      assert.equal(plan.refuse, 'expected anything but failed, got failed');
    });

    it('refuses more than one result', () => {
      const plan = planLock({
        attrs: { 'data-goal': 'passed' },
        results: [
          { rule: 'r', type: 'passed' },
          { rule: 'r', type: 'failed' }
        ]
      });
      assert.equal(plan.refuse, 'more than one result for one rule');
    });
  });

  describe('lockSource', () => {
    it('adds data-expect before a goal that is not reached', () => {
      const { body, locked, refused } = lockBody(
        '<div id="x" data-goal="passed">a</div>',
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true }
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
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true }
      );
      assert.equal(
        body,
        '<div\n  id="x"\n  data-expect="failed"\n  data-goal="passed"\n>\n  a\n</div>'
      );
    });

    it('replaces data-goal with data-expect when the goal is reached', () => {
      const { body } = lockBody(
        '<div id="x" data-goal="passed" class="c">a</div>',
        { 'data-goal': 'passed' },
        { expect: 'passed', keepGoal: false }
      );
      assert.equal(body, '<div id="x" data-expect="passed" class="c">a</div>');
    });

    it('updates data-expect and removes data-goal when the goal is reached', () => {
      const { body } = lockBody(
        "<div\n  id='x'\n  data-expect=incomplete\n  data-goal='passed'\n>a</div>",
        { 'data-expect': 'incomplete', 'data-goal': 'passed' },
        { expect: 'passed', keepGoal: false }
      );
      assert.equal(body, '<div\n  id=\'x\'\n  data-expect="passed"\n>a</div>');
    });

    it('replaces data-expect-not with data-expect', () => {
      const { body } = lockBody(
        '<div data-expect-not="failed" data-goal="passed">a</div>',
        { 'data-expect-not': 'failed', 'data-goal': 'passed' },
        { expect: 'incomplete', keepGoal: true }
      );
      assert.equal(
        body,
        '<div data-expect="incomplete" data-goal="passed">a</div>'
      );
    });

    it('drops data-expect-not next to data-expect', () => {
      const { body } = lockBody(
        '<div data-expect="failed" data-expect-not="passed" data-goal="passed">a</div>',
        {
          'data-expect': 'failed',
          'data-expect-not': 'passed',
          'data-goal': 'passed'
        },
        { expect: 'incomplete', keepGoal: true }
      );
      assert.equal(
        body,
        '<div data-expect="incomplete" data-goal="passed">a</div>'
      );
    });

    it('finds an element in a declarative shadow root', () => {
      const { body, refused } = lockBody(
        '<div>\n  <span></span>\n  <template shadowrootmode="open">\n    <p></p>\n    <div data-goal="passed">a</div>\n  </template>\n</div>',
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true },
        [0, 1, 0, 'shadow', 1]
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
        {
          where: '#x',
          plan: { expect: 'failed', keepGoal: true },
          expectation: {
            attrs: { 'data-goal': 'passed' },
            domPath: [0, 1, 0],
            tag: '<div>'
          }
        }
      ]);
      assert.equal(
        text,
        '<html><body><div data-expect="failed" data-goal="passed">a</div></body></html>'
      );
    });

    it('refuses an element that is not where the browser saw it', () => {
      const { text, locked, refused } = lockBody(
        '<div id="x" data-goal="passed">a</div>',
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true },
        [0, 1, 1]
      );
      assert.include(text, '<div id="x" data-goal="passed">a</div>');
      assert.deepEqual(locked, []);
      assert.deepEqual(refused, [
        "#x: not at the same place in the source, so it can't be found in the source (built by a script?)"
      ]);
    });

    it('refuses an element whose tag or attributes differ', () => {
      const { refused } = lockBody(
        '<p data-goal="passed">a</p><div data-goal="failed">b</div>',
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true },
        [0, 1, 1]
      );
      assert.match(
        refused[0],
        /^#x: data-goal differs between the source and the browser/
      );

      const { refused: byTag } = lockBody(
        '<p data-goal="passed">a</p>',
        { 'data-goal': 'passed' },
        { expect: 'failed', keepGoal: true },
        [0, 1, 0]
      );
      assert.match(byTag[0], /^#x: <p> in the source is <div> in the browser/);
    });
  });

  describe('findByPath', () => {
    it("skips the shadow root template when counting a host's children", () => {
      const { document } = new JSDOM(
        '<div><template shadowrootmode="open"><i></i></template><b></b></div>'
      ).window;
      assert.equal(findByPath(document, [0, 1, 0, 0]).localName, 'b');
      assert.equal(findByPath(document, [0, 1, 0, 'shadow', 0]).localName, 'i');
    });

    it('returns null for a step that does not exist', () => {
      const { document } = new JSDOM('<div></div>').window;
      assert.isNull(findByPath(document, [0, 1, 0, 'shadow', 0]));
      assert.isNull(findByPath(document, [0, 1, 5]));
      assert.isNull(findByPath(document, null));
    });
  });
});
