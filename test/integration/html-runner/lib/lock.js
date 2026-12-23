const { JSDOM } = require('jsdom');
const { axeInsertAt, AXE_TAG } = require('./server');
const { checkExpectation, actualResult } = require('./check');

const OURS = ['data-expect', 'data-expect-not', 'data-goal'];

/**
 * What locking one goal does: write the result axe reported as data-expect
 * (in place of data-expect-not), and drop data-goal once it is reached.
 *
 * It never hides a regression: unless the result is the goal, an element
 * whose expectation fails is refused, not rewritten.
 *
 * @param {Object} expectation From collect(), with data-goal
 * @return {{ expect: string, keepGoal: boolean }|{ refuse: string }|null}
 *   null when the source already says this
 */
function planLock(expectation) {
  const { attrs } = expectation;
  const actual = actualResult(expectation);
  if (actual === null) {
    return { refuse: `more than one result for one rule` };
  }
  const isReached = actual === attrs['data-goal'];
  const failures = checkExpectation(expectation);
  if (!isReached && failures.length) {
    return { refuse: failures.join('; ') };
  }
  if (
    !isReached &&
    attrs['data-expect'] === actual &&
    !('data-expect-not' in attrs)
  ) {
    return null;
  }
  return { expect: actual, keepGoal: !isReached };
}

/**
 * Rewrite the goals in one page's source. Each goal is found again in the
 * source by its domPath, as the browser saw the page (with the axe script
 * the test server adds), and only its data-expect, data-expect-not and
 * data-goal attributes are edited, so the rest of the file is kept byte for
 * byte.
 *
 * @param {string} source The page as it is on disk
 * @param {Array<{ where: string, plan: Object, expectation: Object }>} goals
 *   Goals on this page with a plan from planLock()
 * @return {{ text: string, locked: string[], refused: string[] }}
 */
function lockSource(source, goals) {
  const insertAt = axeInsertAt(source);
  const served =
    insertAt === -1
      ? source
      : source.slice(0, insertAt) + AXE_TAG + source.slice(insertAt);
  const toSource = offset =>
    insertAt !== -1 && offset >= insertAt ? offset - AXE_TAG.length : offset;
  const dom = new JSDOM(served, { includeNodeLocations: true });

  const edits = [];
  const locked = [];
  const refused = [];
  for (const { where, plan, expectation } of goals) {
    const el = findByPath(dom.window.document, expectation.domPath);
    const mismatch = describeMismatch(el, expectation);
    if (mismatch) {
      refused.push(
        `${where}: ${mismatch}, so it can't be found in the source (built by a script?)`
      );
      continue;
    }
    const spans = {};
    for (const name of OURS) {
      const span = dom.nodeLocation(el).attrs[name];
      if (span) {
        spans[name] = {
          start: toSource(span.startOffset),
          end: toSource(span.endOffset)
        };
      }
    }
    edits.push(...editsFor(source, spans, plan));
    locked.push(
      plan.keepGoal
        ? `${where}: data-expect="${plan.expect}" (goal ${expectation.attrs['data-goal']} not reached)`
        : `${where}: goal reached, now data-expect="${plan.expect}"`
    );
  }

  let text = source;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
  }
  return { text, locked, refused };
}

/**
 * The attribute edits for one element.
 *
 * @param {string} source
 * @param {Object<string, { start: number, end: number }>} spans Source
 *   offsets of the element's data-expect, data-expect-not and data-goal
 * @param {{ expect: string, keepGoal: boolean }} plan
 * @return {Array<{ start: number, end: number, text: string }>}
 */
function editsFor(source, spans, plan) {
  const expectText = `data-expect="${plan.expect}"`;
  const edits = [];
  const remove = span => ({
    start: withSpaceBefore(source, span.start),
    end: span.end,
    text: ''
  });
  const goal = spans['data-goal'];

  if (spans['data-expect']) {
    edits.push({ ...spans['data-expect'], text: expectText });
    if (spans['data-expect-not']) {
      edits.push(remove(spans['data-expect-not']));
    }
  } else if (spans['data-expect-not']) {
    edits.push({ ...spans['data-expect-not'], text: expectText });
  } else if (plan.keepGoal) {
    // Before data-goal, on its own line when data-goal is on its own line
    const space = source.slice(withSpaceBefore(source, goal.start), goal.start);
    edits.push({
      start: goal.start,
      end: goal.start,
      text: expectText + space
    });
  } else {
    edits.push({ ...goal, text: expectText });
    return edits;
  }
  if (!plan.keepGoal) {
    edits.push(remove(goal));
  }
  return edits;
}

function withSpaceBefore(source, start) {
  let at = start;
  while (at > 0 && /\s/.test(source[at - 1])) {
    at--;
  }
  return at;
}

/**
 * Follow a domPath from collect() in a parsed (not rendered) page, where a
 * declarative shadow root is still a <template shadowrootmode> in its host.
 *
 * @param {Document} doc
 * @param {Array<number|string>|null} domPath
 * @return {Element|null}
 */
function findByPath(doc, domPath) {
  if (!domPath) {
    return null;
  }
  let node = doc;
  for (const step of domPath) {
    const shadowTemplate = node.children
      ? [...node.children].find(isShadowTemplate)
      : null;
    if (step === 'shadow') {
      node = shadowTemplate ? shadowTemplate.content : null;
    } else {
      node = [...node.children].filter(el => el !== shadowTemplate)[step];
    }
    if (!node) {
      return null;
    }
  }
  return node;
}

function isShadowTemplate(el) {
  return el.localName === 'template' && el.hasAttribute('shadowrootmode');
}

/**
 * Whether the source element is the one the browser reported.
 *
 * @return {string|null} What differs, or null when it is the same element
 */
function describeMismatch(el, expectation) {
  if (!el) {
    return 'not at the same place in the source';
  }
  const tag = expectation.tag.slice(1).split(/[\s>]/)[0];
  if (el.localName !== tag) {
    return `<${el.localName}> in the source is <${tag}> in the browser`;
  }
  for (const name of OURS) {
    const value = el.getAttribute(name);
    if (value !== (expectation.attrs[name] ?? null)) {
      return `${name} differs between the source and the browser`;
    }
  }
  return null;
}

module.exports = { planLock, lockSource, findByPath };
