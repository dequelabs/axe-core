const { assert } = require('chai');
const { formatGoals } = require('../lib/goals');

describe('html-runner goals', () => {
  it('counts the goals reached and lists the others', () => {
    assert.deepEqual(
      formatGoals([
        { where: '#a (p:1)', goal: 'passed', actual: 'passed', isPinned: true },
        { where: '#b (p:2)', goal: 'passed', actual: 'failed', isPinned: true },
        { where: '#c (p:3)', goal: 'failed', actual: null, isPinned: true }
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
        {
          where: '#a (p:1)',
          goal: 'passed',
          actual: 'passed',
          isPinned: false
        },
        { where: '#b (p:2)', goal: 'passed', actual: 'passed', isPinned: true }
      ]),
      [
        'goals reached: 2 of 2',
        '1 of these have no data-expect yet: run pnpm run test:integration:rules-html:lock to pin their results',
        '  not locked: #a (p:1)'
      ]
    );
  });
});
