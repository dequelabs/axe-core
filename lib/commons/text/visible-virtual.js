import { nodeLookup } from '../../core/utils';
import getRole from '../aria/get-role';
import getRoleType from '../aria/get-role-type';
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
 * @param  {String[]} [options.excludedDescendantRoleTypesFromLabel] Role types (e.g. `widget`) of
 * descendant elements whose subtree is left out. Applies only when the element
 * itself has one of these role types; otherwise all descendant text is kept.
 * A displayed excluded descendant counts as a word break. The element itself is
 * never excluded
 * @return {String}
 */
function visibleVirtual(element, screenReader, noRecursing, options = {}) {
  const { vNode } = nodeLookup(element);
  const { excludedDescendantRoleTypesFromLabel } = options;
  // Only an element that is itself of an excluded role type leaves out its
  // nested ones
  const excludeTypes = hasRoleType(vNode, excludedDescendantRoleTypesFromLabel)
    ? excludedDescendantRoleTypesFromLabel
    : undefined;
  // Sanitizing each level trims a whitespace-only child down to an empty
  // string, gluing together the words on either side of it. Collect the text
  // as-is and sanitize once, here.
  return sanitize(
    collectVisibleText(element, screenReader, noRecursing, {
      ...options,
      excludeTypes
    })
  );
}

function collectVisibleText(element, screenReader, noRecursing, options) {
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
    excludeTypes
  } = options;

  return vNode.children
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
        // An excluded child's content is skipped, but when displayed it still
        // keeps the words around it apart
        if (hasRoleType(child, excludeTypes)) {
          return !child.actualNode || visibleMethod(child) ? ' ' : '';
        }
        return collectVisibleText(child, screenReader, false, options);
      }
    })
    .join('');
}

function hasRoleType(vNode, roleTypes) {
  if (!roleTypes?.length) {
    return false;
  }
  const role = getRole(vNode, { fallback: true });
  return roleTypes.includes(getRoleType(role));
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
