const { JSDOM } = require('jsdom');
const { axeInsertAt, AXE_TAG } = require('./server');
const { checkExpectation, actualResult } = require('./check');

const LOCK_ATTRS = ['data-expect', 'data-expect-not', 'data-goal'];
const BOM = '\uFEFF';

/**
 * What locking one goal does: write the result axe reported as data-expect
 * (in place of data-expect-not), and drop data-goal once it is reached.
 *
 * It never hides a problem: unless the result is the goal, an element whose
 * expectation fails is refused, and so is one whose other expectations
 * (message, check data) would fail once it is locked.
 *
 * @param {Object} expectation From collect(), with data-goal
 * @return {{ expect: string, shouldKeepGoal: boolean }|{ refuse: string }|null}
 *   null when the source already says this
 */
function planLock(expectation) {
  const { attrs } = expectation;
  const actual = actualResult(expectation);
  if (actual === null) {
    return { refuse: 'more than one result for one rule' };
  }
  const isReached = actual === attrs['data-goal'];
  if (!isReached) {
    const failures = checkExpectation(expectation);
    if (failures.length) {
      return { refuse: failures.join('; ') };
    }
    // validateExpectation() already refuses data-expect with data-expect-not
    if (attrs['data-expect'] === actual) {
      return null;
    }
  }

  const locked = { ...attrs, 'data-expect': actual };
  delete locked['data-expect-not'];
  if (isReached) {
    delete locked['data-goal'];
  }
  const failures = checkExpectation({ ...expectation, attrs: locked });
  if (failures.length) {
    return {
      refuse: `with data-expect="${actual}" it would still fail: ${failures.join('; ')}`
    };
  }
  return { expect: actual, shouldKeepGoal: !isReached };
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
 *   Goals on this page with a plan from planLock(), at most one per element
 * @return {{ text: string, locked: string[], refused: string[] }}
 */
function lockSource(source, goals) {
  // Browsers drop a byte order mark; the parser here would read it as text
  const bomLength = source.startsWith(BOM) ? BOM.length : 0;
  const page = source.slice(bomLength);
  const insertAt = axeInsertAt(page);
  const served =
    insertAt === -1
      ? page
      : page.slice(0, insertAt) + AXE_TAG + page.slice(insertAt);
  const toSource = offset =>
    bomLength +
    (insertAt !== -1 && offset >= insertAt ? offset - AXE_TAG.length : offset);
  const dom = new JSDOM(served, { includeNodeLocations: true });

  const edits = [];
  const locked = [];
  const refused = [];
  for (const { where, plan, expectation } of goals) {
    const { el, problem } = findByPath(
      dom.window.document,
      expectation.domPath
    );
    const mismatch = problem || describeMismatch(el, expectation);
    if (mismatch) {
      refused.push(
        `${where}: ${mismatch}, so it can't be found in the source (did a script build or move it?)`
      );
      continue;
    }
    const repeated = repeatedAttribute(served, dom.nodeLocation(el).startTag);
    if (repeated) {
      refused.push(`${where}: ${repeated}`);
      continue;
    }
    const spans = {};
    for (const name of LOCK_ATTRS) {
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
      plan.shouldKeepGoal
        ? `${where}: data-expect="${plan.expect}" (goal ${expectation.attrs['data-goal']} not reached)`
        : `${where}: goal reached, now data-expect="${plan.expect}"`
    );
  }

  let text = source;
  let applied = Infinity;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    if (edit.end > applied || edit.start === applied) {
      throw new Error(`overlapping edits at offset ${edit.start}`);
    }
    text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
    applied = edit.start;
  }
  return { text, locked, refused };
}

/**
 * The attribute edits for one element.
 *
 * @param {string} source
 * @param {Object<string, { start: number, end: number }>} spans Source
 *   offsets of the element's data-expect, data-expect-not and data-goal
 * @param {{ expect: string, shouldKeepGoal: boolean }} plan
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
  } else if (plan.shouldKeepGoal) {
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
  if (!plan.shouldKeepGoal) {
    edits.push(remove(goal));
  }
  return edits;
}

/**
 * Where the whitespace before an offset starts, so removing an attribute
 * also removes the space (or line break and indent) in front of it.
 *
 * @param {string} source
 * @param {number} start
 * @return {number}
 */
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
 * At each level the children must be the ones the browser saw (by tag and
 * id), so an element a script added, removed or moved on the way is caught
 * instead of shifting the path onto another element.
 *
 * @param {Document} doc
 * @param {{ steps: Array<number|string>, siblings?: Array<string[]|null> }|null} domPath
 * @return {{ el: Element|null, problem: string|null }}
 */
function findByPath(doc, domPath) {
  if (!domPath) {
    return { el: null, problem: 'not at the same place in the source' };
  }
  let node = doc;
  for (const [level, step] of domPath.steps.entries()) {
    const shadowTemplate = node.children
      ? [...node.children].find(isShadowTemplate)
      : null;
    if (step === 'shadow') {
      node = shadowTemplate ? shadowTemplate.content : null;
    } else {
      const children = [...node.children].filter(el => el !== shadowTemplate);
      const expected = domPath.siblings?.[level];
      if (expected && !sameList(children.map(signature), expected)) {
        return {
          el: null,
          problem: `the elements around it differ between the source and the browser (${children.map(signature).join(' ')} vs ${expected.join(' ')})`
        };
      }
      node = children[step];
    }
    if (!node) {
      return { el: null, problem: 'not at the same place in the source' };
    }
  }
  return { el: node, problem: null };
}

function signature(el) {
  return el.localName + (el.id ? '#' + el.id : '');
}

function sameList(a, b) {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/**
 * Whether an element is a declarative shadow root, which the browser turns
 * into its host's shadow root instead of a child.
 *
 * @param {Element} el
 * @return {boolean}
 */
function isShadowTemplate(el) {
  return (
    el.localName === 'template' &&
    /^(open|closed)$/i.test(el.getAttribute('shadowrootmode') || '')
  );
}

/**
 * Whether the source element is the one the browser reported: the same tag
 * with exactly the same attributes.
 *
 * @param {Element|null} el The element at the goal's domPath in the source
 * @param {{ tag: string, allAttrs: Object<string, string> }} expectation
 * @return {string|null} What differs, or null when it is the same element
 */
function describeMismatch(el, expectation) {
  const tag = expectation.tag.slice(1).split(/[\s>]/)[0];
  if (el.localName !== tag) {
    return `<${el.localName}> in the source is <${tag}> in the browser`;
  }
  const inSource = {};
  for (const attr of el.attributes) {
    inSource[attr.name] = attr.value;
  }
  const names = new Set([
    ...Object.keys(inSource),
    ...Object.keys(expectation.allAttrs)
  ]);
  for (const name of names) {
    if (inSource[name] !== expectation.allAttrs[name]) {
      return `its ${name} attribute differs between the source and the browser`;
    }
  }
  return null;
}

/**
 * An attribute the lock edits, written twice in one start tag: the parser
 * keeps the first, and an edit to it would leave the second in the file.
 *
 * @param {string} html The page the locations are in
 * @param {{ startOffset: number, endOffset: number }} startTag
 * @return {string|null}
 */
function repeatedAttribute(html, startTag) {
  const text = html.slice(startTag.startOffset, startTag.endOffset);
  for (const name of LOCK_ATTRS) {
    const pattern = new RegExp(`\\s${name}(?=[\\s=/>]|$)`, 'gi');
    if ((text.match(pattern) || []).length > 1) {
      return `${name} is written twice on it`;
    }
  }
  return null;
}

module.exports = { planLock, lockSource, findByPath };
