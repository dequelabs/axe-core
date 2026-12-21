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
  const output = path.join(
    fs.mkdtempSync(path.join(os.tmpdir(), 'html-runner-')),
    'report.json'
  );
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
  return { status: result.status, stderr: result.stderr, report };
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

  it('runs only the rules in HTML_TEST_RULES, and fails when none match', () => {
    const none = runPages({ HTML_TEST_RULES: 'no-such-rule' });
    assert.equal(none.status, 1);
    assert.include(none.stderr, 'no *.test.html pages found for no-such-rule');
  });
});
