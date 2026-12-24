const YAML = require('yaml');

const RESULT_TYPES = ['passed', 'failed', 'incomplete', 'inapplicable'];

/**
 * Check one expectation element against the results axe reported on it.
 *
 * @param {Object} expectation From collect(): { attrs, results }
 * @return {string[]} One message per failed check; empty when it passes
 */
function checkExpectation(expectation) {
  const problems = validateExpectation(expectation);
  if (problems.length) {
    return problems;
  }

  const { attrs, results } = expectation;
  if (results.length > 1) {
    return [
      `expected one result, got ${results.length}: ` +
        results.map(r => r.type).join(', ')
    ];
  }

  const actual = actualResult(expectation);
  const result = results[0];
  const failures = [];

  if ('data-expect' in attrs && attrs['data-expect'] !== actual) {
    failures.push(`expected ${attrs['data-expect']}, got ${actual}`);
  }
  if ('data-expect-not' in attrs && attrs['data-expect-not'] === actual) {
    failures.push(`expected anything but ${actual}, got ${actual}`);
  }

  const summary = result?.failureSummary ?? '';
  if ('data-expect-message' in attrs) {
    const text = attrs['data-expect-message'];
    if (!summary.includes(text)) {
      failures.push(
        `expected the failure summary to include "${text}", got ${quote(summary)}`
      );
    }
  }
  if ('data-expect-message-partial' in attrs) {
    const missing = splitPhrases(attrs['data-expect-message-partial']).filter(
      phrase => !summary.includes(phrase)
    );
    if (missing.length) {
      failures.push(
        `expected the failure summary to include ${missing
          .map(p => `"${p}"`)
          .join(', ')}, got ${quote(summary)}`
      );
    }
  }

  if ('data-expect-check' in attrs) {
    const expected = YAML.parse(attrs['data-expect-check']);
    const mismatch = findMismatch(expected, result?.checks ?? {}, '');
    if (mismatch) {
      failures.push(`check data: ${mismatch}`);
    }
  }

  return failures;
}

/**
 * The one result axe reported on an expectation's element, or inapplicable
 * when it reported none.
 *
 * @param {Object} expectation From collect(): { results }
 * @return {string|null} null when there is more than one result
 */
function actualResult({ results }) {
  if (results.length > 1) {
    return null;
  }
  return results.length ? results[0].type : 'inapplicable';
}

/**
 * Problems with how an expectation is written, as opposed to what axe did.
 *
 * @param {Object} expectation From collect(): { attrs }
 * @return {string[]}
 */
function validateExpectation({ attrs }) {
  const problems = [];
  for (const name of ['data-expect', 'data-expect-not', 'data-goal']) {
    if (name in attrs && !RESULT_TYPES.includes(attrs[name])) {
      problems.push(
        `${name}="${attrs[name]}" is not one of ${RESULT_TYPES.join(', ')}`
      );
    }
  }
  if ('data-expect' in attrs && 'data-expect-not' in attrs) {
    problems.push('use data-expect or data-expect-not, not both');
  }
  if ('data-rule' in attrs && !attrs['data-rule']) {
    problems.push('data-rule is empty');
  }
  if ('data-expect-message-partial' in attrs) {
    if (!splitPhrases(attrs['data-expect-message-partial']).length) {
      problems.push('data-expect-message-partial has no phrases');
    }
  }
  if ('data-expect-check' in attrs) {
    try {
      const parsed = YAML.parse(attrs['data-expect-check']);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        problems.push(
          'data-expect-check must be a YAML mapping of check ids to data'
        );
      }
    } catch (err) {
      problems.push(`data-expect-check is not valid YAML: ${err.message}`);
    }
  }
  return problems;
}

/**
 * Partial deep match: every key in `expected` must be in `actual` with a
 * matching value; extra keys in `actual` are fine. Arrays must match item
 * for item. Primitives compare as strings, so YAML's `1` matches data's `1`
 * and `"1"` alike.
 *
 * @return {string|null} Where the first mismatch is, or null when it matches
 */
function findMismatch(expected, actual, path) {
  const at = path || '(root)';
  if (expected === null || typeof expected !== 'object') {
    if (actual !== null && typeof actual === 'object') {
      return `${at}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
    }
    if (String(expected) !== String(actual)) {
      return `${at}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
    }
    return null;
  }
  if (actual === null || typeof actual !== 'object') {
    return `${at}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
  }
  if (Array.isArray(expected) !== Array.isArray(actual)) {
    return `${at}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
  }
  if (Array.isArray(expected)) {
    if (actual.length !== expected.length) {
      return `${at}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
    }
  }
  for (const key of Object.keys(expected)) {
    const childPath = path ? `${path}.${key}` : key;
    if (!(key in actual)) {
      return `${childPath}: missing`;
    }
    const mismatch = findMismatch(expected[key], actual[key], childPath);
    if (mismatch) {
      return mismatch;
    }
  }
  return null;
}

function splitPhrases(text) {
  return text
    .split(',')
    .map(phrase => phrase.trim())
    .filter(Boolean);
}

function quote(summary) {
  return summary ? JSON.stringify(summary) : 'no failure summary';
}

module.exports = {
  checkExpectation,
  actualResult,
  validateExpectation,
  findMismatch
};
