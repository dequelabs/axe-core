const { assert } = require('chai');
const {
  planLock,
  markGoals,
  markAll,
  lockSource,
  decideLoads
} = require('../lib/lock');

function expectation(attrs, type, extra = {}) {
  return {
    attrs,
    results: type
      ? [{ rule: 'r', type, failureSummary: null, checks: {} }]
      : [],
    ...extra
  };
}

const PAGE_START = '<!doctype html>\n<html>\n<head></head>\n<body>\n';

/**
 * A goal as collect() reports it: lockAt is the offset of the element's
 * start tag in the source, found here by a piece of text that starts it.
 */
function goal(source, startsWith, attrs, plan) {
  const at = source.indexOf(startsWith);
  assert.notEqual(at, -1, `${startsWith} is not in the page`);
  return { where: '#x', plan, expectation: { attrs, lockAt: String(at) } };
}

/**
 * Lock goals in a page body; each goal is [startsWith, attrs, plan].
 */
function lockBody(body, goals) {
  const source = `${PAGE_START}${body}\n</body>\n</html>\n`;
  const result = lockSource(
    source,
    goals.map(args => goal(source, ...args))
  );
  return {
    ...result,
    body: result.text.slice(PAGE_START.length, -'\n</body>\n</html>\n'.length)
  };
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

  describe('decideLoads', () => {
    // One load of a goal element, as evaluateReport() lists it
    function load(attrs, type, failureSummary = null) {
      const loaded = {
        attrs,
        results: [{ rule: 'r', type, failureSummary, checks: {} }],
        lockAt: '10'
      };
      return { where: '#g', actual: type, expectation: loaded };
    }
    const goalOnly = { 'data-goal': 'passed' };

    it('locks an element every load agrees on, once', () => {
      const loads = [load(goalOnly, 'failed'), load(goalOnly, 'failed')];
      assert.deepEqual(decideLoads({ loads, hasPageError: false }), {
        goal: { ...loads[0], plan: { expect: 'failed', shouldKeepGoal: true } }
      });
    });

    it('refuses loads with different results', () => {
      assert.deepEqual(
        decideLoads({
          loads: [load(goalOnly, 'failed'), load(goalOnly, 'passed')],
          hasPageError: false
        }),
        {
          refuse:
            '#g: it appears more than once (a frame page loaded twice, or a copy a script made), with different results (failed, passed)'
        }
      );
    });

    it('refuses when any load is refused, not only the first', () => {
      const attrs = {
        'data-expect-not': 'incomplete',
        'data-expect-message': 'disabled',
        'data-goal': 'passed'
      };
      assert.deepEqual(
        decideLoads({
          loads: [
            load(attrs, 'failed', 'Fix: it is not disabled'),
            load(attrs, 'failed', 'Fix: something else')
          ],
          hasPageError: false
        }),
        {
          refuse:
            '#g: expected the failure summary to include "disabled", got "Fix: something else"'
        }
      );
    });

    it('refuses loads that agree on the result but not on how to lock it', () => {
      const attrs = {
        'data-expect-not': 'incomplete',
        'data-goal': 'passed'
      };
      const loads = [load(attrs, 'failed'), load(attrs, 'failed')];
      // The same element with an expectation a script changed in one load
      loads[1].expectation.attrs = { ...attrs, 'data-expect': 'failed' };
      delete loads[1].expectation.attrs['data-expect-not'];
      assert.deepEqual(decideLoads({ loads, hasPageError: false }), {
        refuse:
          '#g: it appears more than once (a frame page loaded twice, or a copy a script made), and the copies disagree on how to lock it'
      });
    });

    it('leaves an element alone when a page it is on has errors', () => {
      assert.deepEqual(
        decideLoads({ loads: [load(goalOnly, 'failed')], hasPageError: true }),
        {}
      );
    });

    it('changes nothing when every load is already pinned', () => {
      const attrs = { 'data-expect': 'failed', 'data-goal': 'passed' };
      assert.deepEqual(
        decideLoads({
          loads: [load(attrs, 'failed'), load(attrs, 'failed')],
          hasPageError: false
        }),
        {}
      );
    });
  });

  describe('markAll', () => {
    it('marks every element at its start tag, in <template> content too', () => {
      const source =
        PAGE_START + '<p>a<br></p><template><i></i></template>\n</body></html>';
      const marked = markAll(source);
      for (const tag of ['<p', '<br', '<template', '<i']) {
        const at = source.indexOf(tag);
        assert.include(marked, `${tag} data-lock-at="${at}"`, tag);
      }
    });
  });

  describe('markGoals', () => {
    it('marks each goal with the offset of its start tag', () => {
      const source =
        '<!doctype html><body><p>a</p><div data-goal="passed">b</div><i data-goal="failed"></i></body>';
      const marked = markGoals(source);
      const div = source.indexOf('<div');
      const i = source.indexOf('<i');
      assert.equal(
        marked,
        source
          .replace('<div', `<div data-lock-at="${div}"`)
          .replace('<i ', `<i data-lock-at="${i}" `)
      );
    });

    it('marks goals in a declarative shadow root', () => {
      const source =
        '<div><template shadowrootmode="open"><b data-goal="passed"></b></template></div>';
      assert.equal(
        markGoals(source),
        source.replace('<b', `<b data-lock-at="${source.indexOf('<b')}"`)
      );
    });

    it('counts a byte order mark in the offset', () => {
      const source =
        '\uFEFF<!doctype html><body><div data-goal="passed"></div>';
      // The mark is the offset in the file, byte order mark included
      assert.equal(source.indexOf('<div'), 22);
      assert.include(markGoals(source), '<div data-lock-at="22"');
    });

    it('counts offsets as string indexes, past CRLF and astral characters', () => {
      const source =
        '<p>\uD83D\uDE00 \uD835\uDCB3\r\n</p><DIV DATA-GOAL=passed></DIV>';
      const at = source.indexOf('<DIV');
      assert.equal(
        markGoals(source),
        source.replace('<DIV', `<DIV data-lock-at="${at}"`)
      );
    });

    it('marks data-goal only on its own start tag, once', () => {
      // A repeated <body> tag adds its attributes to the first one
      const repeated = '<body><body data-goal="failed">';
      assert.equal(markGoals(repeated), repeated);
      // The parser rebuilds the unclosed <b> after <p> at the same offset
      const rebuilt = '<p><b data-goal="passed">x<p>y';
      assert.equal(
        markGoals(rebuilt),
        '<p><b data-lock-at="3" data-goal="passed">x<p>y'
      );
    });

    it('leaves a page without goals alone', () => {
      const source = '<!doctype html><body><div data-expect="passed"></div>';
      assert.equal(markGoals(source), source);
    });
  });

  describe('lockSource', () => {
    it('adds data-expect before a goal that is not reached', () => {
      const { body, locked, refused } = lockBody(
        '<div id="x" data-goal="passed">a</div>',
        [
          [
            '<div id="x"',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ]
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
          [
            '<div',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ]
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
          [
            '<div',
            { 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          ]
        ]
      );
      assert.equal(body, '<div id="x" data-expect="passed" class="c">a</div>');
      assert.deepEqual(locked, ['#x: goal reached, now data-expect="passed"']);
    });

    it('updates data-expect and removes data-goal when the goal is reached', () => {
      const { body } = lockBody(
        "<div\n  id='x'\n  data-expect=incomplete\n  data-goal='passed'\n>a</div>",
        [
          [
            '<div',
            { 'data-expect': 'incomplete', 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          ]
        ]
      );
      assert.equal(body, '<div\n  id=\'x\'\n  data-expect="passed"\n>a</div>');
    });

    it('replaces data-expect-not with data-expect', () => {
      const { body } = lockBody(
        '<div data-expect-not="failed" data-goal="passed">a</div>',
        [
          [
            '<div',
            { 'data-expect-not': 'failed', 'data-goal': 'passed' },
            { expect: 'incomplete', shouldKeepGoal: true }
          ]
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
          [
            '<div',
            { 'data-expect-not': 'failed', 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          ]
        ]
      );
      assert.equal(body, '<div data-expect="passed">a</div>');
    });

    it('edits the marked element, not a look-alike', () => {
      const { body } = lockBody(
        '<div data-goal="passed">a</div>\n<div data-goal="passed">b</div>',
        [
          [
            '<div data-goal="passed">b',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ]
        ]
      );
      assert.equal(
        body,
        '<div data-goal="passed">a</div>\n<div data-expect="failed" data-goal="passed">b</div>'
      );
    });

    it('locks several goals in one page', () => {
      const { body } = lockBody(
        '<div data-goal="passed">a</div>\n<div data-goal="failed">b</div>',
        [
          [
            '<div data-goal="passed"',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ],
          [
            '<div data-goal="failed"',
            { 'data-goal': 'failed' },
            { expect: 'failed', shouldKeepGoal: false }
          ]
        ]
      );
      assert.equal(
        body,
        '<div data-expect="failed" data-goal="passed">a</div>\n<div data-expect="failed">b</div>'
      );
    });

    it('finds an element in a declarative shadow root', () => {
      const { body, refused } = lockBody(
        '<div>\n  <template shadowrootmode="open">\n    <div data-goal="passed">a</div>\n  </template>\n</div>',
        [
          [
            '<div data-goal',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ]
        ]
      );
      assert.deepEqual(refused, []);
      assert.include(
        body,
        '<div data-expect="failed" data-goal="passed">a</div>'
      );
    });

    it('keeps a byte order mark and the offsets after it', () => {
      const source =
        '\uFEFF<!doctype html><html><head></head><body><div data-goal="passed">a</div></body></html>';
      const { text, refused } = lockSource(source, [
        goal(
          source,
          '<div',
          { 'data-goal': 'passed' },
          {
            expect: 'failed',
            shouldKeepGoal: true
          }
        )
      ]);
      assert.deepEqual(refused, []);
      assert.equal(
        text,
        source.replace('<div data-goal', '<div data-expect="failed" data-goal')
      );
    });

    it('refuses a mark that is no longer an element with a goal', () => {
      const { text, locked, refused } = lockBody(
        '<p>a</p><div data-goal="passed">b</div>',
        [
          [
            '<p>',
            { 'data-goal': 'passed' },
            { expect: 'failed', shouldKeepGoal: true }
          ]
        ]
      );
      assert.notInclude(text, 'data-expect');
      assert.deepEqual(locked, []);
      assert.deepEqual(refused, [
        '#x: its place in the source changed since the run'
      ]);
      const { refused: nowhere } = lockSource(
        '<div data-goal="passed"></div>',
        [
          {
            where: '#x',
            plan: { expect: 'failed', shouldKeepGoal: true },
            expectation: { attrs: { 'data-goal': 'passed' }, lockAt: '999' }
          }
        ]
      );
      assert.deepEqual(nowhere, [
        '#x: its place in the source changed since the run'
      ]);
    });

    it('refuses an element whose expectation differs from the browser', () => {
      const { refused } = lockBody('<div data-goal="passed">a</div>', [
        [
          '<div',
          { 'data-goal': 'failed' },
          { expect: 'failed', shouldKeepGoal: false }
        ]
      ]);
      assert.deepEqual(refused, [
        "#x: its data-goal in the source differs from the browser's (did a script change it?)"
      ]);
    });

    it('refuses an attribute it edits written twice on the element', () => {
      for (const tag of [
        '<div data-goal="passed" data-goal="failed">',
        '<div data-goal="passed"data-goal="failed">',
        '<div data-goal=passed DATA-GOAL=failed>'
      ]) {
        const { text, refused } = lockBody(`${tag}a</div>`, [
          [
            '<div',
            { 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          ]
        ]);
        assert.notInclude(text, 'data-expect', tag);
        assert.deepEqual(
          refused,
          ['#x: data-goal is written twice on it'],
          tag
        );
      }
    });

    it('does not read an attribute name inside a value as a repeat', () => {
      const { refused } = lockBody(
        '<div title="drop data-goal= once locked" data-goal="passed">a</div>',
        [
          [
            '<div',
            { 'data-goal': 'passed' },
            { expect: 'passed', shouldKeepGoal: false }
          ]
        ]
      );
      assert.deepEqual(refused, []);
    });

    it('refuses a goal that is not on its own start tag', () => {
      const source = '<html><body><body data-goal="failed"></body></html>';
      const { text, refused } = lockSource(source, [
        {
          where: '#x',
          plan: { expect: 'failed', shouldKeepGoal: false },
          expectation: {
            attrs: { 'data-goal': 'failed' },
            lockAt: String(source.indexOf('<body>'))
          }
        }
      ]);
      assert.equal(text, source);
      assert.deepEqual(refused, [
        '#x: data-goal is not on its own start tag (a repeated <body> or <html> tag?)'
      ]);
    });

    it('throws rather than apply the same element twice', () => {
      const source = '<div data-goal="passed">a</div>';
      const twice = goal(
        source,
        '<div',
        { 'data-goal': 'passed' },
        {
          expect: 'passed',
          shouldKeepGoal: false
        }
      );
      assert.throws(
        () => lockSource(source, [twice, twice]),
        /overlapping edits/
      );
    });
  });
});
