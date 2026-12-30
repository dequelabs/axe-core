const { JSDOM } = require('jsdom');
const { checkExpectation, actualResult } = require('./check');

const LOCK_ATTRS = ['data-expect', 'data-expect-not', 'data-goal'];
const LOCK_AT = 'data-lock-at';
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
 * Mark every data-goal element in a page's source with data-lock-at, its
 * offset in the source, so the lock script can find the element the browser
 * reports on again, wherever the page's scripts moved it. The test server
 * applies this to each page before the browser loads it.
 *
 * @param {string} source The page as it is on disk
 * @return {string} The page with the marks added
 */
function markGoals(source) {
  return markElements(source, attrs => !!attrs['data-goal']);
}

/**
 * Mark every element in a page's source with data-lock-at, as markGoals()
 * does for data-goal elements. The fixture converter uses it to find the
 * elements a rule reports that have no expectation.
 *
 * @param {string} source The page as it is on disk
 * @return {string} The page with the marks added
 */
function markAll(source) {
  return markElements(source, () => true);
}

/**
 * Add data-lock-at, the offset of its start tag, to each element in a page's
 * source that shouldMark() picks.
 *
 * @param {string} source The page as it is on disk
 * @param {(attrs: Object) => boolean} shouldMark Given the attributes on the
 *   element's start tag (parse5 locations, by name)
 * @return {string} The page with the marks added
 */
function markElements(source, shouldMark) {
  const inserts = [];
  const marked = new Set();
  for (const { el, at, dom } of sourceElements(source)) {
    // Only attributes on the element's own start tag: a repeated <body> tag
    // adds its attributes to the first one, and the parser can rebuild an
    // element (an unclosed <b>) at the same offset
    const attrs = dom.nodeLocation(el).attrs || {};
    if (shouldMark(attrs) && !marked.has(at)) {
      marked.add(at);
      const tagEnd = at + /^<[^\s/>]+/.exec(source.slice(at))[0].length;
      inserts.push({ offset: tagEnd, text: ` ${LOCK_AT}="${at}"` });
    }
  }
  let text = source;
  for (const insert of inserts.sort((a, b) => b.offset - a.offset)) {
    text =
      text.slice(0, insert.offset) + insert.text + text.slice(insert.offset);
  }
  return text;
}

/**
 * Every element in a page's source with the offset of its start tag,
 * including those in <template> content (declarative shadow roots).
 *
 * @param {string} source
 * @return {Array<{ el: Element, at: number, dom: JSDOM, bomLength: number }>}
 */
function sourceElements(source) {
  // Browsers drop a byte order mark; the parser here would read it as text
  const bomLength = source.startsWith(BOM) ? BOM.length : 0;
  const dom = new JSDOM(source.slice(bomLength), {
    includeNodeLocations: true
  });
  const found = [];
  const walk = parent => {
    for (const el of parent.children) {
      const location = dom.nodeLocation(el);
      // Elements the parser adds (an implied <tbody>, say) have no location
      if (location) {
        found.push({
          el,
          at: bomLength + location.startOffset,
          dom,
          bomLength
        });
      }
      walk(el.localName === 'template' ? el.content : el);
    }
  };
  walk(dom.window.document);
  return found;
}

/**
 * Rewrite the goals in one page's source. Each goal is the element whose
 * data-lock-at mark (from markGoals()) the browser reported, and only its
 * data-expect, data-expect-not and data-goal attributes are edited, so the
 * rest of the file is kept byte for byte.
 *
 * @param {string} source The page as it is on disk
 * @param {Array<{ where: string, plan: Object, expectation: Object }>} goals
 *   Goals on this page with a plan from planLock(), at most one per element
 * @return {{ text: string, locked: string[], refused: string[] }}
 */
function lockSource(source, goals) {
  const byOffset = new Map();
  for (const found of sourceElements(source)) {
    byOffset.set(String(found.at), found);
  }

  const edits = [];
  const locked = [];
  const refused = [];
  for (const { where, plan, expectation } of goals) {
    const found = byOffset.get(expectation.lockAt);
    const problem = found
      ? describeMismatch(found.el, expectation) ||
        ownStartTag(found) ||
        repeatedAttribute(source, found)
      : 'its place in the source changed since the run';
    if (problem) {
      refused.push(`${where}: ${problem}`);
      continue;
    }
    const spans = {};
    for (const name of LOCK_ATTRS) {
      const span = found.dom.nodeLocation(found.el).attrs[name];
      if (span) {
        spans[name] = {
          start: found.bomLength + span.startOffset,
          end: found.bomLength + span.endOffset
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
 * Whether the marked source element still has the attributes the browser
 * reported: a page edited between the run and the lock no longer matches,
 * and neither does an element whose expectation a script changed.
 *
 * @param {Element} el
 * @param {{ attrs: Object<string, string> }} expectation
 * @return {string|null} What differs, or null
 */
function describeMismatch(el, expectation) {
  if (!el.hasAttribute('data-goal')) {
    return 'its place in the source changed since the run';
  }
  for (const name of LOCK_ATTRS) {
    if (el.getAttribute(name) !== (expectation.attrs[name] ?? null)) {
      return `its ${name} in the source differs from the browser's (did a script change it?)`;
    }
  }
  return null;
}

/**
 * Whether data-goal is written on the element's own start tag: a repeated
 * <body> or <html> tag adds its attributes to the first one, where there is
 * nothing to edit.
 *
 * @param {{ el: Element, dom: JSDOM }} found
 * @return {string|null}
 */
function ownStartTag({ el, dom }) {
  return dom.nodeLocation(el).attrs?.['data-goal']
    ? null
    : 'data-goal is not on its own start tag (a repeated <body> or <html> tag?)';
}

/**
 * An attribute the lock edits, written twice in one start tag: the parser
 * keeps the first, and an edit to it would leave the second in the file.
 *
 * @param {string} source
 * @param {{ el: Element, dom: JSDOM, bomLength: number }} found
 * @return {string|null}
 */
function repeatedAttribute(source, { el, dom, bomLength }) {
  const { startOffset, endOffset } = dom.nodeLocation(el).startTag;
  const tag = source.slice(bomLength + startOffset, bomLength + endOffset);
  // Attribute names, after the tag name, skipping quoted and bare values
  const attribute =
    /([^\s"'>/=]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g;
  attribute.lastIndex = /^<[^\s/>]+/.exec(tag)[0].length;
  const names = [];
  for (let match = attribute.exec(tag); match; match = attribute.exec(tag)) {
    names.push(match[1].toLowerCase());
  }
  for (const name of LOCK_ATTRS) {
    if (names.filter(found => found === name).length > 1) {
      return `${name} is written twice on it`;
    }
  }
  return null;
}

/**
 * What to do with one goal element, from all of its loads: lock it when
 * every load agrees, and refuse it when the loads give different results,
 * when any load is refused, or when a page it is on has errors (already
 * reported for that page).
 *
 * @param {{ loads: Object[], hasPageError: boolean }} element
 * @return {{ goal?: Object, refuse?: string }} Neither when there is
 *   nothing to change
 */
function decideLoads({ loads, hasPageError }) {
  if (hasPageError || !loads.length) {
    return {};
  }
  const [first] = loads;
  const actuals = [...new Set(loads.map(load => load.actual ?? 'several'))];
  if (actuals.length > 1) {
    return {
      refuse: `${first.where}: it appears more than once (a frame page loaded twice, or a copy a script made), with different results (${actuals.join(', ')})`
    };
  }
  const plans = loads.map(load => planLock(load.expectation));
  const refusal = plans.find(plan => plan?.refuse);
  if (refusal) {
    return { refuse: `${first.where}: ${refusal.refuse}` };
  }
  const plan = plans.find(Boolean);
  if (!plan) {
    return {};
  }
  if (plans.some(other => JSON.stringify(other) !== JSON.stringify(plan))) {
    return {
      refuse: `${first.where}: it appears more than once (a frame page loaded twice, or a copy a script made), and the copies disagree on how to lock it`
    };
  }
  return { goal: { ...first, plan } };
}

module.exports = {
  planLock,
  markGoals,
  markAll,
  sourceElements,
  lockSource,
  decideLoads
};
