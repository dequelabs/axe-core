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

// Loaded by two frames: its goal is one element, locked once
const framePage = `<!doctype html>
<html lang="en">
  <body>
    <div id="in-frame" aria-hidden="true" data-goal="passed">
      <button>Focusable</button>
    </div>
  </body>
</html>
`;

const twoFrames = `<!doctype html>
<html lang="en">
  <body>
    <div data-test="first frame"><iframe src="frames/goal.html"></iframe></div>
    <div data-test="second frame"><iframe src="frames/goal.html"></iframe></div>
  </body>
</html>
`;

// A rule that throws leaves no result: not one to pin
const ruleError = `<!doctype html>
<html lang="en">
  <body>
    <script>
      axe.configure({
        checks: [
          {
            id: 'focusable-disabled',
            evaluate: function () {
              throw new Error('check failed on purpose');
            }
          }
        ]
      });
    </script>
    <div data-test="goal on a page with a rule error">
      <div id="errored" aria-hidden="true" data-goal="passed">
        <button>Focusable</button>
      </div>
    </div>
  </body>
</html>
`;

// A script adds an element before the tests, one after them, and swaps
// the two tests, whose goal elements look alike: each result must still be
// written on its own element
const moved = `<!doctype html>
<html lang="en">
  <body>
    <div data-test="first look-alike">
      <div aria-hidden="true" data-expect-not="incomplete" data-goal="passed">
        <button>Focusable</button>
      </div>
    </div>
    <div data-test="second look-alike">
      <div aria-hidden="true" data-expect-not="incomplete" data-goal="passed">
        Text
      </div>
    </div>
    <script>
      document.body.prepend(document.createElement('p'));
      document.body.append(document.createElement('div'));
      document.body.append(
        document.querySelector('[data-test="first look-alike"]')
      );
    </script>
  </body>
</html>
`;

// Loaded twice; the second load makes the button unfocusable, so the loads
// disagree: the goal is reached in one and not in the other
const disagreeFrame = `<!doctype html>
<html lang="en">
  <body>
    <div id="disagree" aria-hidden="true" data-expect="failed" data-goal="passed">
      <button>Focusable</button>
    </div>
    <script>
      if (location.search === '?off') {
        document.querySelector('button').tabIndex = -1;
      }
    </script>
  </body>
</html>
`;

const disagree = `<!doctype html>
<html lang="en">
  <body>
    <div data-test="on"><iframe src="frames/disagree.html"></iframe></div>
    <div data-test="off"><iframe src="frames/disagree.html?off"></iframe></div>
  </body>
</html>
`;

const unknownRule = `<!doctype html>
<html lang="en">
  <body>
    <div data-test="t"><div data-goal="passed"></div></div>
  </body>
</html>
`;

const clean = `<!doctype html>
<html lang="en">
  <body>
    <div data-test="reached">
      <div id="clean" aria-hidden="true" data-goal="passed">Text</div>
    </div>
  </body>
</html>
`;

const posix = file => file.split(path.sep).join('/');

/**
 * Write pages into a folder under test/ (so the test server adds axe to
 * them) and return a function that runs the lock script on it.
 */
function pagesDir(name, pages) {
  const dir = path.join(__dirname, '..', `.lock-run-${process.pid}-${name}`);
  const write = () => {
    for (const [file, text] of Object.entries(pages)) {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), text);
    }
  };
  const lock = (env = {}) =>
    spawnSync(
      process.execPath,
      [path.join(root, 'test/integration/html-runner/lock.js')],
      {
        cwd: root,
        env: {
          ...process.env,
          HTML_TEST_DIR: posix(path.relative(root, dir)),
          HTML_TEST_RULES: '',
          ...env
        },
        encoding: 'utf8',
        // Below mocha's timeout: a hung browser blocks mocha's own timer
        timeout: 110000
      }
    );
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const rel = file => posix(path.relative(root, path.join(dir, file)));
  const remove = () => fs.rmSync(dir, { recursive: true, force: true });
  return { write, lock, read, rel, remove };
}

describe('html-runner lock.js', function () {
  this.timeout(120000);
  const pages = pagesDir('mixed', {
    'aria-hidden-focus/lock.test.html': page,
    'aria-hidden-focus/two-frames.test.html': twoFrames,
    'aria-hidden-focus/frames/goal.html': framePage,
    'aria-hidden-focus/rule-error.test.html': ruleError,
    'aria-hidden-focus/moved.test.html': moved,
    'aria-hidden-focus/disagree.test.html': disagree,
    'aria-hidden-focus/frames/disagree.html': disagreeFrame,
    'not-a-rule/unknown.test.html': unknownRule
  });
  let onlyUnknown;
  let first;
  let second;
  const after1 = {};

  before(() => {
    pages.write();
    onlyUnknown = pages.lock({ HTML_TEST_RULES: 'not-a-rule' });
    for (const file of ['lock.test.html', 'frames/goal.html']) {
      after1[`before ${file}`] = pages.read(`aria-hidden-focus/${file}`);
    }
    first = pages.lock();
    for (const file of [
      'lock.test.html',
      'frames/goal.html',
      'rule-error.test.html',
      'moved.test.html',
      'frames/disagree.html'
    ]) {
      after1[file] = pages.read(`aria-hidden-focus/${file}`);
    }
    second = pages.lock();
  });

  after(() => {
    pages.remove();
  });

  it('runs only the rules in HTML_TEST_RULES', () => {
    assert.equal(after1['before lock.test.html'], page);
    assert.equal(after1['before frames/goal.html'], framePage);
    assert.match(onlyUnknown.stdout, /^locked: 0$/m);
    assert.match(onlyUnknown.stdout, /^not locked: 1$/m);
    assert.include(onlyUnknown.stdout, 'axe has no rule "not-a-rule"');
    assert.equal(onlyUnknown.status, 1);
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
    assert.equal(after1['lock.test.html'], expected, first.stderr);
  });

  it('locks an element in a frame page loaded twice once', () => {
    assert.equal(
      after1['frames/goal.html'],
      framePage.replace(
        'data-goal="passed"',
        'data-expect="failed" data-goal="passed"'
      )
    );
    const frame = pages.rel('aria-hidden-focus/frames/goal.html');
    assert.include(
      first.stdout,
      `  #in-frame (${frame}:4): data-expect="failed" (goal passed not reached)`
    );
    assert.equal(first.stdout.split(`#in-frame (${frame}:4)`).length, 2);
  });

  it('locks nothing on a page with errors', () => {
    assert.equal(after1['rule-error.test.html'], ruleError);
    assert.match(
      first.stdout,
      /aria-hidden-focus\/rule-error\.test\.html: the page has errors, so none of its 1 goals are locked: aria-hidden-focus threw an error/
    );
  });

  it('locks each element a script moved, not a look-alike', () => {
    assert.equal(
      after1['moved.test.html'],
      moved
        .replace(
          '<div aria-hidden="true" data-expect-not="incomplete" data-goal="passed">\n        <button>',
          '<div aria-hidden="true" data-expect="failed" data-goal="passed">\n        <button>'
        )
        .replace(
          '<div aria-hidden="true" data-expect-not="incomplete" data-goal="passed">\n        Text',
          '<div aria-hidden="true" data-expect="passed">\n        Text'
        )
    );
  });

  it('refuses an element whose loads give different results', () => {
    assert.equal(after1['frames/disagree.html'], disagreeFrame);
    const frame = pages.rel('aria-hidden-focus/frames/disagree.html');
    assert.include(
      first.stdout,
      `  #disagree (${frame}:4): it appears more than once (a frame page loaded twice, or a copy a script made), with different results (failed, passed)`
    );
  });

  it('says what it locked and what it refused, and exits 1', () => {
    const rel = pages.rel('aria-hidden-focus/lock.test.html');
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
      /#scripted \(.*\): it has no data-lock-at mark, so it is not a data-goal element in the source \(did a script build it, or add its data-goal\?\)/
    );
    assert.include(first.stdout, 'axe has no rule "not-a-rule"');
    assert.notInclude(first.stdout, '#pinned');
    assert.match(first.stdout, /^locked: 5$/m);
    assert.match(first.stdout, /^not locked: 5$/m);
  });

  it('changes nothing the second time', () => {
    assert.equal(
      pages.read('aria-hidden-focus/lock.test.html'),
      after1['lock.test.html']
    );
    assert.equal(
      pages.read('aria-hidden-focus/frames/goal.html'),
      after1['frames/goal.html']
    );
    assert.match(second.stdout, /^locked: 0$/m);
    assert.equal(second.status, 1, second.stderr);
  });
});

describe('html-runner lock.js with nothing to refuse', function () {
  this.timeout(120000);
  const pages = pagesDir('clean', {
    'aria-hidden-focus/clean.test.html': clean
  });
  let result;

  before(() => {
    pages.write();
    result = pages.lock();
  });

  after(() => {
    pages.remove();
  });

  it('locks every goal and exits 0', () => {
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(
      pages.read('aria-hidden-focus/clean.test.html'),
      clean.replace('data-goal="passed"', 'data-expect="passed"')
    );
    assert.match(result.stdout, /^goals reached: 1 of 1$/m);
    assert.match(result.stdout, /^locked: 1$/m);
    assert.notMatch(result.stdout, /not locked/);
  });
});
