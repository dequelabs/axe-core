/* global sinon */

describe('fake timers', () => {
  let clock;

  afterEach(() => {
    // The integration test runner polls this page with setTimeout. Run any
    // poll that was caught by the fake clock, so the runner does not stall.
    clock?.runAll();
    clock?.restore();
  });

  it('resolves a full run when fake timers are installed after axe loads', async () => {
    clock = sinon.useFakeTimers();
    const results = await axe.run();
    assert.isObject(results);
  });
});
