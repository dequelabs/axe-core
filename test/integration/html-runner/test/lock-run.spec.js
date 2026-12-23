const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { assert } = require('chai');

const root = path.resolve(__dirname, '../../../..');

const page = `<!doctype html>
<html lang="en">
  <head>
    <title>lock</title>
  </head>
  <body>
    <div data-test="reached">
      <div id="reached" aria-hidden="true" data-goal="passed">Text</div>
    </div>
    <div data-test="not reached">
      <div
        id="not-reached"
        aria-hidden="true"
        data-expect-not="incomplete"
        data-goal="passed"
      >
        <button>Focusable</button>
      </div>
    </div>
    <div data-test="already pinned">
      <div id="pinned" aria-hidden="true" data-expect="failed" data-goal="passed">
        <button>Focusable</button>
      </div>
    </div>
    <div data-test="regressed">
      <div id="regressed" aria-hidden="true" data-expect="passed" data-goal="passed">
        <button>Focusable</button>
      </div>
    </div>
    <div id="built" data-test="built by a script"></div>
    <script>
      const el = document.createElement('div');
      el.id = 'scripted';
      el.setAttribute('aria-hidden', 'true');
      el.setAttribute('data-goal', 'passed');
      el.textContent = 'Text';
      document.getElementById('built').append(el);
    </script>
  </body>
</html>
`;

describe('html-runner lock.js', function () {
  this.timeout(120000);
  // Under test/, so the test server adds axe to the page
  const dir = path.join(__dirname, '..', `.lock-run-${process.pid}`);
  const file = path.join(dir, 'aria-hidden-focus', 'lock.test.html');
  let first;
  let afterFirst;
  let second;

  function lock() {
    return spawnSync(
      process.execPath,
      [path.join(root, 'test/integration/html-runner/lock.js')],
      {
        cwd: root,
        env: {
          ...process.env,
          HTML_TEST_DIR: path.relative(root, dir).split(path.sep).join('/')
        },
        encoding: 'utf8'
      }
    );
  }

  before(() => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, page);
    first = lock();
    afterFirst = fs.readFileSync(file, 'utf8');
    second = lock();
  });

  after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('rewrites only the goals it can lock', () => {
    const expected = page
      .replace(
        'id="reached" aria-hidden="true" data-goal="passed"',
        'id="reached" aria-hidden="true" data-expect="passed"'
      )
      .replace(
        '        data-expect-not="incomplete"\n',
        '        data-expect="failed"\n'
      );
    assert.equal(afterFirst, expected, first.stderr);
  });

  it('says what it locked and what it refused, and exits 1', () => {
    const rel = path.relative(root, file).split(path.sep).join('/');
    assert.equal(first.status, 1, first.stderr);
    assert.include(
      first.stdout,
      `  #reached (${rel}:8): goal reached, now data-expect="passed"`
    );
    assert.include(
      first.stdout,
      `  #not-reached (${rel}:12): data-expect="failed" (goal passed not reached)`
    );
    assert.include(
      first.stdout,
      `  #regressed (${rel}:26): expected passed, got failed`
    );
    assert.match(
      first.stdout,
      /#scripted \(.*\): not at the same place in the source, so it can't be found in the source \(built by a script\?\)/
    );
    assert.notInclude(first.stdout, '#pinned');
    assert.match(first.stdout, /^locked: 2$/m);
    assert.match(first.stdout, /^not locked: 2$/m);
  });

  it('changes nothing the second time', () => {
    assert.equal(fs.readFileSync(file, 'utf8'), afterFirst);
    assert.match(second.stdout, /^locked: 0$/m);
    assert.equal(second.status, 1, second.stderr);
  });
});
