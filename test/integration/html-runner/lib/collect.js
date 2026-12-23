/* global axe, document */

/**
 * Runs in the page under test, through WebDriver's executeAsyncScript. It is
 * sent as source text, so it must not use anything from its module scope.
 *
 * It runs axe once on the whole page (frames included), then reports, as
 * plain JSON:
 * - tests: every element with data-test or data-test-skip
 * - expectations: every element with a data-expect* or data-goal attribute,
 *   with the results axe reported on that element for its rule
 * - unmatched: elements the page's rule reported that carry no expectation
 * - errors: problems with the page itself (duplicate ids, unknown
 *   attributes, expectations outside a test, unresolvable targets)
 *
 * Results are matched by resolving each reported target back to its element,
 * so no selector is ever built from an element.
 *
 * @param {Object} opts
 * @param {string} opts.rule The rule under test (the page's folder name)
 * @param {Function} done WebDriver's callback
 */
function collect(opts, done) {
  const expectAttrs = [
    'data-expect',
    'data-expect-not',
    'data-expect-message',
    'data-expect-message-partial',
    'data-expect-check',
    'data-goal'
  ];
  const knownAttrs = new Set([
    ...expectAttrs,
    'data-test',
    'data-test-skip',
    'data-rule'
  ]);
  const ourPrefix = /^data-(expect|goal|test|rule)(-|$)/;
  const ourAttrSelector = [...knownAttrs].map(name => '[' + name + ']').join();
  const typeNames = {
    passes: 'passed',
    violations: 'failed',
    incomplete: 'incomplete'
  };
  const errors = [];
  const noElement = { id: null, nth: 0, near: null, tag: null, path: null };

  function where(el) {
    const doc = el.ownerDocument;
    let tag = '<' + el.localName;
    for (const attr of el.attributes) {
      tag += ' ' + attr.name + '="' + attr.value + '"';
    }
    tag += '>';
    const test = testOf(el);
    return {
      id: el.id || null,
      // Which element with this id it is, in source order, so a repeated id
      // (in another shadow root) still points at the right line
      nth: el.id ? sameIdBefore(el) : 0,
      // The nearest test, to point at when the element has no id
      near: test
        ? test.getAttribute('data-test') || test.getAttribute('data-test-skip')
        : null,
      tag: tag.length > 160 ? tag.slice(0, 157) + '...' : tag,
      path: doc.location ? doc.location.pathname : null
    };
  }

  function sameIdBefore(el) {
    let count = 0;
    for (const other of elements) {
      if (other === el) {
        return count;
      }
      if (other.id === el.id && other.ownerDocument === el.ownerDocument) {
        count++;
      }
    }
    return count;
  }

  // Every element of the page: the top document, open shadow roots and
  // same-origin frames, in document order.
  const elements = [];
  const trees = [];
  function walk(root) {
    trees.push(root);
    for (const el of root.querySelectorAll('*')) {
      elements.push(el);
      if (el.shadowRoot) {
        walk(el.shadowRoot);
      }
      if (el.localName === 'iframe' || el.localName === 'frame') {
        let frameDoc = null;
        try {
          frameDoc = el.contentDocument;
        } catch {
          frameDoc = null;
        }
        const src = el.getAttribute('src');
        const hasSrc = !!src && src !== 'about:blank';
        if (frameDoc && frameDoc.documentElement) {
          const win = frameDoc.defaultView;
          if (win && typeof win.axe === 'object') {
            walk(frameDoc);
          } else if (hasSrc && frameDoc.URL === 'about:blank') {
            // A frame that never loaded (a lazy frame, say) would lose its
            // tests without a word
            errors.push({
              message: 'this frame did not load (is it loading="lazy"?)',
              ...where(el)
            });
          } else if (hasSrc) {
            errors.push({
              message:
                'axe does not run in this frame: is its src a missing page, or one outside /test/?',
              ...where(el)
            });
          } else if (frameDoc.querySelector(ourAttrSelector)) {
            // axe never runs in this frame, so expectations in it would
            // see no results and an "inapplicable" would pass by accident
            errors.push({
              message:
                'axe does not run in this frame (only pages under /test/ get axe), so its tests and expectations cannot be checked',
              ...where(el)
            });
          }
        } else if (hasSrc) {
          errors.push({
            message:
              'cannot read this frame (cross-origin frames are not supported)',
            ...where(el)
          });
        }
      }
    }
  }
  walk(document);

  // Parent across shadow roots and frame boundaries
  function parentOf(el) {
    if (el.parentElement) {
      return el.parentElement;
    }
    const parent = el.parentNode;
    if (!parent) {
      return null;
    }
    // A shadow root's host
    if (parent.nodeType === 11 && parent.host) {
      return parent.host;
    }
    // A frame document's iframe element
    if (parent.nodeType === 9 && parent.defaultView) {
      return parent.defaultView.frameElement;
    }
    return null;
  }

  function testOf(el) {
    for (let node = el; node; node = parentOf(node)) {
      if (
        node.hasAttribute('data-test') ||
        node.hasAttribute('data-test-skip')
      ) {
        return node;
      }
    }
    return null;
  }

  function attrsOf(el) {
    const all = {};
    for (const attr of el.attributes) {
      all[attr.name] = attr.value;
    }
    return all;
  }

  // Where an element sits in its document, for the lock script to find it in
  // the source: at each level, the index among its parent's element children
  // (or "shadow" for a step from a host into its shadow root), and those
  // children as tag#id, so a page whose script added, removed or moved an
  // element on the way is not mistaken for its source
  function domPathOf(el) {
    const steps = [];
    const siblings = [];
    for (let node = el; ;) {
      const parent = node.parentNode;
      if (!parent) {
        return null;
      }
      steps.push(Array.prototype.indexOf.call(parent.children, node));
      siblings.push(
        Array.prototype.map.call(
          parent.children,
          child => child.localName + (child.id ? '#' + child.id : '')
        )
      );
      if (parent.nodeType === 9) {
        return { steps: steps.reverse(), siblings: siblings.reverse() };
      }
      if (parent.nodeType === 11 && parent.host) {
        steps.push('shadow');
        siblings.push(null);
        node = parent.host;
      } else if (parent.nodeType === 1) {
        node = parent;
      } else {
        return null;
      }
    }
  }

  // Ids must be unique within each document and shadow root
  for (const tree of trees) {
    const seen = new Map();
    for (const el of tree.querySelectorAll('[id]')) {
      if (seen.has(el.id)) {
        errors.push({ message: 'duplicate id "' + el.id + '"', ...where(el) });
      } else {
        seen.set(el.id, el);
      }
    }
  }

  // Tests and expectations
  const testIndex = new Map();
  const tests = [];
  const expectationEls = [];
  const rules = new Set([opts.rule]);
  for (const el of elements) {
    for (const attr of el.attributes) {
      if (ourPrefix.test(attr.name) && !knownAttrs.has(attr.name)) {
        errors.push({
          message: 'unknown attribute ' + attr.name,
          ...where(el)
        });
      }
    }
    if (el.hasAttribute('data-test') || el.hasAttribute('data-test-skip')) {
      const skip = el.hasAttribute('data-test-skip');
      testIndex.set(el, tests.length);
      // data-test-skip holds the reason; the title is data-test when the
      // same element has both, else the reason
      tests.push({
        title:
          el.getAttribute('data-test') || el.getAttribute('data-test-skip'),
        skip: skip ? el.getAttribute('data-test-skip') || 'skipped' : false,
        ...where(el)
      });
    }
    if (expectAttrs.some(name => el.hasAttribute(name))) {
      expectationEls.push(el);
      if (el.hasAttribute('data-rule')) {
        rules.add(el.getAttribute('data-rule'));
      }
    }
  }

  function resolve(target) {
    let root = document;
    let el = null;
    for (let i = 0; i < target.length; i++) {
      const hop = Array.isArray(target[i]) ? target[i] : [target[i]];
      for (let j = 0; j < hop.length; j++) {
        el = root.querySelector(hop[j]);
        if (!el) {
          return null;
        }
        if (j < hop.length - 1) {
          root = el.shadowRoot;
          if (!root) {
            return null;
          }
        }
      }
      if (i < target.length - 1) {
        root = el.contentDocument;
        if (!root) {
          return null;
        }
      }
    }
    return el;
  }

  function checkData(node) {
    const data = {};
    for (const list of [node.any, node.all, node.none]) {
      for (const check of list || []) {
        data[check.id] = check.data;
      }
    }
    return data;
  }

  axe
    .run(document, {
      runOnly: { type: 'rule', values: [...rules] },
      performanceTimer: false
    })
    .then(results => {
      // element -> [{ rule, type, failureSummary, checks }]
      const found = new Map();
      for (const key of Object.keys(typeNames)) {
        for (const ruleResult of results[key]) {
          if (ruleResult.error) {
            // A rule that threw is reported as incomplete; never let that
            // count as an expected incomplete result
            errors.push({
              message:
                ruleResult.id +
                ' threw an error: ' +
                (ruleResult.error.message || JSON.stringify(ruleResult.error)),
              ...noElement
            });
            continue;
          }
          for (const node of ruleResult.nodes) {
            const el = resolve(node.target);
            if (!el) {
              errors.push({
                message:
                  ruleResult.id +
                  ' reported a target that does not resolve: ' +
                  JSON.stringify(node.target),
                ...noElement,
                tag: node.html
              });
              continue;
            }
            if (!found.has(el)) {
              found.set(el, []);
            }
            found.get(el).push({
              rule: ruleResult.id,
              type: typeNames[key],
              failureSummary: node.failureSummary || null,
              checks: checkData(node)
            });
          }
        }
      }

      const expectations = expectationEls.map(el => {
        const rule = el.getAttribute('data-rule') || opts.rule;
        const test = testOf(el);
        const attrs = {};
        for (const name of [...expectAttrs, 'data-rule']) {
          if (el.hasAttribute(name)) {
            attrs[name] = el.getAttribute(name);
          }
        }
        if (!test) {
          errors.push({
            message:
              'expectation is not inside a data-test or data-test-skip element',
            ...where(el)
          });
        }
        return {
          rule,
          test: test ? testIndex.get(test) : null,
          attrs,
          results: (found.get(el) || []).filter(r => r.rule === rule),
          domPath: el.hasAttribute('data-goal') ? domPathOf(el) : null,
          // Every attribute, for the lock script to tell this element from a
          // look-alike in the source
          allAttrs: el.hasAttribute('data-goal') ? attrsOf(el) : null,
          ...where(el)
        };
      });

      // Everything the page's rule reported must carry an expectation for it
      const unmatched = [];
      for (const [el, list] of found) {
        for (const result of list) {
          if (result.rule !== opts.rule) {
            continue;
          }
          const isCovered =
            expectAttrs.some(name => el.hasAttribute(name)) &&
            (el.getAttribute('data-rule') || opts.rule) === opts.rule;
          if (!isCovered) {
            unmatched.push({
              type: result.type,
              ...where(el)
            });
          }
        }
      }

      done({ tests, expectations, unmatched, errors });
    })
    .catch(err => {
      done({ fatal: String((err && err.stack) || err) });
    });
}

module.exports = collect;
