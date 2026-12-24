const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { assert } = require('chai');

const root = path.resolve(__dirname, '../../../..');
const selfTest = 'test/integration/html-runner/self-test';

/**
 * Runs run.js under mocha, as the package script does, over the self-test
 * pages, and returns mocha's exit code with its JSON report.
 */
function runPages(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'html-runner-'));
  const output = path.join(dir, 'report.json');
  try {
    const result = spawnSync(
      process.execPath,
      [
        require.resolve('mocha/bin/mocha.js'),
        '--delay',
        '--reporter',
        'json',
        '--reporter-option',
        `output=${output}`,
        'test/integration/html-runner/run.js'
      ],
      {
        cwd: root,
        env: { ...process.env, HTML_TEST_DIR: selfTest, ...env },
        encoding: 'utf8'
      }
    );
    const report = fs.existsSync(output)
      ? JSON.parse(fs.readFileSync(output, 'utf8'))
      : null;
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
      report
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('html-runner run.js', function () {
  this.timeout(120000);
  let result;
  let titles;

  before(() => {
    result = runPages({});
    assert.isNotNull(result.report, result.stderr);
    titles = kind => result.report[kind].map(test => test.fullTitle);
  });

  const page = name =>
    `aria-hidden-focus (${selfTest}/aria-hidden-focus/${name}.test.html)`;

  it('exits with the number of failed tests', () => {
    assert.isAbove(result.report.failures.length, 0);
    assert.equal(result.status, result.report.failures.length);
  });

  it('passes every test on the passing page', () => {
    const failed = titles('failures').filter(title =>
      title.startsWith(page('passing'))
    );
    assert.deepEqual(failed, []);
    assert.include(
      titles('passes'),
      `${page('passing')} has an expectation on every element aria-hidden-focus reports`
    );
  });

  it('reports data-test-skip as pending, with its reason and line', () => {
    const pending = titles('pending').filter(title =>
      title.startsWith(page('passing'))
    );
    assert.lengthOf(pending, 1);
    assert.match(
      pending[0],
      /a known gap - skipped with a reason, never asserted \(skipped, .*passing\.test\.html:\d+\)$/
    );
  });

  it('fails wrong results, page errors and unmatched results', () => {
    const failed = titles('failures');
    for (const title of [
      'wrong result',
      'is a well-formed test page',
      'has an expectation on every element aria-hidden-focus reports'
    ]) {
      assert.include(failed, `${page('failing')} ${title}`);
    }
    assert.include(failed, `${page('rule-error')} is a well-formed test page`);
  });

  it('fails a page whose folder names no rule', () => {
    const fatal = result.report.failures.find(
      test =>
        test.fullTitle ===
        `no-such-rule (${selfTest}/no-such-rule/unknown-rule.test.html) runs axe on the page`
    );
    assert.isDefined(fatal);
    assert.include(fatal.err.message, 'axe has no rule "no-such-rule"');
  });

  it('reports a page for a deprecated, disabled rule as pending', () => {
    assert.include(
      titles('pending'),
      `duplicate-id (${selfTest}/duplicate-id/deprecated-rule.test.html) duplicate-id is deprecated and disabled (skipped)`
    );
  });

  it('reports goals after the tests, without asserting them', () => {
    const goals = `${selfTest}/aria-hidden-focus/goals.test.html`;
    const lines = result.stdout.split('\n');
    const report = lines.slice(
      lines.findIndex(line => line.startsWith('goals reached: '))
    );
    // 4 goals on the goals page and 2 on the passing page; the goal in a
    // skipped test is not counted
    assert.equal(report[0], 'goals reached: 2 of 6');
    for (const line of [
      `  not reached: #goal-not-reached (${goals}:20): passed, got failed`,
      `  not reached: #goal-only (${goals}:30): passed, got failed`,
      'not pinned by data-expect: 5 (run pnpm run test:integration:rules-html:lock to pin them)',
      `  not pinned: #goal-not-reached (${goals}:20)`,
      `  not pinned: #goal-only (${goals}:30)`,
      `  not pinned: #goal-in-shadow (${goals}:38)`
    ]) {
      assert.include(report, line);
    }
    // Reached and pinned, so listed nowhere
    assert.notMatch(result.stdout, /#goal-reached/);
    assert.deepEqual(
      titles('failures').filter(title => title.includes('goals.test.html')),
      []
    );
  });

  it('runs only the rules in HTML_TEST_RULES', () => {
    const only = runPages({ HTML_TEST_RULES: 'duplicate-id' });
    assert.isNotNull(only.report, only.stderr);
    assert.equal(only.status, 0);
    assert.deepEqual(
      [...only.report.passes, ...only.report.pending, ...only.report.failures]
        .map(test => test.fullTitle.split(' (')[0])
        .filter((rule, i, all) => all.indexOf(rule) === i),
      ['duplicate-id']
    );
  });

  it('fails when HTML_TEST_RULES matches no page', () => {
    const none = runPages({ HTML_TEST_RULES: 'not-a-folder' });
    assert.equal(none.status, 1);
    assert.include(none.stderr, 'no *.test.html pages found for not-a-folder');
  });
});
