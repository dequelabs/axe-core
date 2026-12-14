import fromPrimitive from './from-primitive';
import getHasAriaValue from '../aria/has-aria-value';

/**
 * Check if a virtual node has an ARIA attribute, property, or ElementInternal key
 *
 * Note: matches.hasAriaValue(vNode, matcher) can be indirectly used through
 * matches(vNode, { hasAriaValue: matcher })
 *
 * Example:
 * ```js
 * matches.hasAriaValue(vNode, ['aria-roledescription']);
 * matches.hasAriaValue(vNode, 'aria-braille-equivalent');
 * ```
 *
 * @param {VirtualNode} vNode
 * @param {Object} matcher
 * @returns {Boolean}
 */
export default function hasAriaValue(vNode, attrName) {
  return fromPrimitive(getHasAriaValue(vNode, attrName), true);
}
