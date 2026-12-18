describe('axe.utils.collectResultsFromFrames', () => {
  const Context = axe._thisWillBeDeletedDoNotUse.base.Context;
  const fixture = document.getElementById('fixture');
  const noop = () => {};
  const captureError = axe.testUtils.captureError;

  function contextSetup(scope) {
    const context = new Context(scope);
    axe._tree = context.flatTree;
    axe._selectorData = axe.utils.getSelectorData(context.flatTree);

    return context;
  }

  beforeEach(() => {
    axe._setLogger(noop);
  });

  afterEach(() => {
    fixture.innerHTML = '';
    axe._tree = undefined;
    axe._selectorData = undefined;
  });

  it('should timeout the ping request after 500ms', done => {
    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      const context = contextSetup(document);
      const start = performance.now();

      axe.utils.collectResultsFromFrames(
        context,
        {},
        'stuff',
        'morestuff',
        captureError(() => {
          // Allow for a timer that fires slightly early
          assert.isAtLeast(performance.now() - start, 490);
          done();
        }, done),
        done
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/zombie-frame.html';
    fixture.appendChild(frame);
  });

  it('should override the ping timeout with `options.pingWaitTime`, if provided', done => {
    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      const context = contextSetup(document);
      const params = { pingWaitTime: 10 };
      const start = performance.now();

      axe.utils.collectResultsFromFrames(
        context,
        params,
        'stuff',
        'morestuff',
        captureError(() => {
          // Allow for a timer that fires slightly late
          assert.isBelow(performance.now() - start, 50);
          done();
        }, done),
        done
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/zombie-frame.html';
    fixture.appendChild(frame);
  });

  it('should override the start timeout with `options.frameWaitTime`, if provided', done => {
    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      const context = contextSetup(document);
      const params = { frameWaitTime: 10 };

      axe.utils.collectResultsFromFrames(
        context,
        params,
        'stuff',
        'morestuff',
        noop,
        err => {
          assert.instanceOf(err, Error);
          assert.equal(err.message.split(/: /)[0], 'Axe in frame timed out');
          done();
        }
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/results-timeout.html';
    fixture.appendChild(frame);
  });

  it('should not throw given a recursive iframe', done => {
    axe._load({
      rules: [
        {
          id: 'iframe',
          selector: 'iframe',
          any: [
            {
              id: 'iframe',
              evaluate: () => {
                return true;
              }
            }
          ]
        }
      ],
      messages: {}
    });

    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      const context = contextSetup(document);

      axe.utils.collectResultsFromFrames(
        context,
        {},
        'rules',
        'morestuff',
        () => {
          done();
        },
        e => {
          assert.ok(false, e);
          done();
        }
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/nested0.html';
    fixture.appendChild(frame);
  });

  it('returns errors send from the frame', done => {
    const frame = document.createElement('iframe');
    frame.addEventListener('load', () => {
      const context = contextSetup(document);
      axe.utils.collectResultsFromFrames(
        context,
        {},
        'rules',
        'morestuff',
        () => {
          done(new Error('Should not be called'));
        },
        err => {
          assert.instanceOf(err, Error);
          assert.equal(err.message.split(/\n/)[0], 'error in axe.throw');
          done();
        }
      );
    });

    frame.id = 'level0';
    frame.src = '../mock/frames/throwing.html';
    fixture.appendChild(frame);
  });
});
