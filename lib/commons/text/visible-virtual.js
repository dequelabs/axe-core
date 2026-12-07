import { nodeLookup } from '../../core/utils';
import isVisibleOnScreen from '../dom/is-visible-on-screen';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import isIconLigature from './is-icon-ligature';
import sanitize from './sanitize';

/**
 * Returns the visible text of the virtual node
 * NOTE: when calculating the text or accessible text of a node that includes shadow
 * roots attached to it or its children, the flattened tree must be considered
 * rather than the "light DOM"
 * @method visibleVirtual
 * @memberof axe.commons.text
 * @instance
 * @param  {VirtualNode} element
 * @param  {Boolean} screenReader When provided, will evaluate visibility from the perspective of a screen reader
 * @param  {Boolean} noRecursing When False, the result will contain text from the element and it's children.
 * When True, the result will only contain text from the element
 * @param  {Object} [options]
 * @param  {Boolean} [options.ignoreIconLigature] When true, icon ligature text nodes are excluded
 * @param  {number} [options.pixelThreshold] Pixel threshold for icon ligature detection
 * @param  {number} [options.occurrenceThreshold] Occurrence threshold for icon ligature detection
 * @param  {Boolean} [options.ignoreEdgeParentheticals] When true, a parenthetical at the start or end of a text node is excluded
 * @param  {Boolean} [options.skipSanitize] Internal to the recursion. Set on nested
 * calls so that only the outermost call sanitizes its result
 * @return {String}
 */
function visibleVirtual(element, screenReader, noRecursing, options = {}) {
  const { vNode } = nodeLookup(element);
  const visibleMethod = screenReader
    ? isVisibleToScreenReaders
    : isVisibleOnScreen;

  // if the element does not have an actual node treat it as if
  // it is visible
  const visible =
    !element.actualNode || (element.actualNode && visibleMethod(element));

  const {
    ignoreIconLigature,
    pixelThreshold,
    occurrenceThreshold,
    ignoreEdgeParentheticals,
    skipSanitize
  } = options;

  const result = vNode.children
    .map(child => {
      const { nodeType, nodeValue, nodeName } = child.props;
      if (nodeType === 3) {
        // filter on text nodes
        if (!nodeValue || !visible) {
          return '';
        }
        if (
          ignoreIconLigature &&
          isIconLigature(child, pixelThreshold, occurrenceThreshold)
        ) {
          return '';
        }
        return ignoreEdgeParentheticals
          ? removeLeadingParenthetical(removeTrailingParenthetical(nodeValue))
          : nodeValue;
      }
      if (nodeName === 'br') {
        return ' ';
      }
      if (!noRecursing) {
        // Sanitizing each level trims a whitespace-only child down to an empty
        // string, gluing together the words on either side of it. Let nested
        // calls return their text as-is and sanitize once, at the top.
        return visibleVirtual(child, screenReader, false, {
          ...options,
          skipSanitize: true
        });
      }
    })
    .join('');
  return skipSanitize ? result : sanitize(result);
}

const OPEN_PARENS = ['(', '\uFF08'];
const CLOSE_PARENS = [')', '\uFF09'];

/**
 * Remove a parenthetical, including any nested in it, from the end of `text`.
 * Trailing whitespace is kept so the text stays separated from what follows.
 *
 * @param {String} text
 * @returns {String}
 */
function removeTrailingParenthetical(text) {
  const end = text.trimEnd().length;
  if (!CLOSE_PARENS.includes(text[end - 1])) {
    return text;
  }
  let depth = 0;
  for (let i = end - 1; i >= 0; i--) {
    if (CLOSE_PARENS.includes(text[i])) {
      depth++;
    } else if (OPEN_PARENS.includes(text[i]) && --depth === 0) {
      return text.slice(0, i) + text.slice(end);
    }
  }
  return text;
}

/**
 * Remove a parenthetical, including any nested in it, from the start of `text`.
 * Leading whitespace is kept so the text stays separated from what precedes it.
 *
 * @param {String} text
 * @returns {String}
 */
function removeLeadingParenthetical(text) {
  const start = text.length - text.trimStart().length;
  if (!OPEN_PARENS.includes(text[start])) {
    return text;
  }
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (OPEN_PARENS.includes(text[i])) {
      depth++;
    } else if (CLOSE_PARENS.includes(text[i]) && --depth === 0) {
      return text.slice(0, start) + text.slice(i + 1);
    }
  }
  return text;
}

export default visibleVirtual;
