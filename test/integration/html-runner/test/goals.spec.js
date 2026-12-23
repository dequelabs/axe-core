const { assert } = require('chai');
const { formatGoals, uniqueGoals } = require('../lib/goals');

function goal(where, wanted, actual, isPinned, domPath = [where]) {
  return {
    where,
    goal: wanted,
    actual,
    isPinned,
    expectation: { path: '/p.html', domPath }
  };
}

describe('html-runner goals', () => {
  it('counts the goals reached and lists the others', () => {
    assert.deepEqual(
      formatGoals([
        goal('#a (p:1)', 'passed', 'passed', true),
        goal('#b (p:2)', 'passed', 'failed', true),
        goal('#c (p:3)', 'failed', null, true)
      ]),
      [
        'goals reached: 1 of 3',
        '  not reached: #b (p:2): passed, got failed',
        '  not reached: #c (p:3): failed, got more than one result'
      ]
    );
  });

  it('lists the goals no data-expect pins', () => {
    assert.deepEqual(
      formatGoals([
        goal('#a (p:1)', 'passed', 'passed', false),
        goal('#b (p:2)', 'passed', 'passed', true)
      ]),
      [
        'goals reached: 2 of 2',
        'not pinned by data-expect: 1 (run pnpm run test:integration:rules-html:lock to pin them)',
        '  not pinned: #a (p:1)'
      ]
    );
  });

  it('counts an element once when its frame page is loaded twice', () => {
    const lines = formatGoals([
      goal('#a (f:1)', 'passed', 'failed', true, [0, 1, 0]),
      goal('#a (f:1)', 'passed', 'failed', true, [0, 1, 0])
    ]);
    assert.deepEqual(lines, [
      'goals reached: 0 of 1',
      '  not reached: #a (f:1): passed, got failed'
    ]);
  });

  it('keeps both when the same element has different results', () => {
    assert.lengthOf(
      uniqueGoals([
        goal('#a', 'passed', 'failed', true, [0]),
        goal('#a', 'passed', 'passed', true, [0])
      ]),
      2
    );
  });
});
