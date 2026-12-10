import { nodeLookup } from '../../core/utils';
import getRole from '../aria/get-role';
import getRoleType from '../aria/get-role-type';
import Color from '../color/color';
import parseTextShadows from '../color/parse-text-shadows';
import isVisibleOnScreen from '../dom/is-visible-on-screen';
import isVisibleToScreenReaders from '../dom/is-visible-to-screenreader';
import appendText from './append-text';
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
    excludeTypes
  } = options;

  return vNode.children.reduce((text, child) => {
    const { nodeType, nodeValue } = child.props;
    let textToAdd = '';

    if (nodeType === 3) {
      // filter on text nodes
      if (
        !nodeValue ||
        !visible ||
        (!screenReader &&
          /\S/.test(nodeValue) &&
          vNode.actualNode &&
          !hasVisibleTextColor(vNode))
      ) {
        return text;
      }
      if (
        ignoreIconLigature &&
        isIconLigature(child, pixelThreshold, occurrenceThreshold)
      ) {
        return text;
      }

      textToAdd = nodeValue;
    } else if (!noRecursing) {
      // An excluded child's content is skipped, but when displayed it still
      // keeps the words around it apart
      if (hasRoleType(child, excludeTypes)) {
        textToAdd = !child.actualNode || visibleMethod(child) ? ' ' : '';
      } else {
        textToAdd = collectVisibleText(child, screenReader, false, options);
      }
    }

    return appendText(text, textToAdd, child);
  }, '');
}

function hasRoleType(vNode, roleTypes) {
  if (!roleTypes?.length) {
    return false;
  }
  const role = getRole(vNode, { fallback: true });
  return roleTypes.includes(getRoleType(role));
}

function hasVisibleTextColor(vNode) {
  try {
    const color =
      vNode.getComputedStylePropertyValue('-webkit-text-fill-color') ||
      vNode.getComputedStylePropertyValue('color');
    if (new Color().parseString(color).alpha !== 0) {
      return true;
    }

    if (
      vNode.actualNode.namespaceURI === 'http://www.w3.org/2000/svg' ||
      (vNode
        .getComputedStylePropertyValue('background-clip')
        .includes('text') &&
        (vNode.getComputedStylePropertyValue('background-image') !== 'none' ||
          new Color().parseString(
            vNode.getComputedStylePropertyValue('background-color')
          ).alpha !== 0))
    ) {
      return true;
    }

    const strokeWidth = vNode.getComputedStylePropertyValue(
      '-webkit-text-stroke-width'
    );
    if (
      parseFloat(strokeWidth) > 0 &&
      new Color().parseString(
        vNode.getComputedStylePropertyValue('-webkit-text-stroke-color')
      ).alpha !== 0
    ) {
      return true;
    }

    const shadow = vNode.getComputedStylePropertyValue('text-shadow');
    return (
      shadow !== 'none' &&
      parseTextShadows(shadow).some(
        ({ colorStr }) => new Color().parseString(colorStr || color).alpha !== 0
      )
    );
  } catch {
    return true;
  }
}

export default visibleVirtual;
