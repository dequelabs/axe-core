import fromPrimitive from './from-primitive';
import { getNonNativeRole } from './non-native-role.js';

/**
 * Check if a virtual node matches a non-native role(s). A non-native role is defined as an element whose semantic role does not match its implicit role or a custom element with an element internals role.
 * Custom elements with an element internals role are treated as a non-native role so rules like aria-command-name match them.
 *``
 * Note: matches.hasNonNativeRole(vNode, matcher) can be indirectly used through
 * matches(vNode, { hasNonNativeRole: matcher })
 *
 * Example:
 * ```js
 * matches.hasNonNativeRole(vNode, true);
 * matches.hasNonNativeRole(vNode, false);
 * ```
 *
 * @param {VirtualNode} vNode
 * @param {Object} matcher
 * @returns {Boolean}
 */
export default function hasNonNativeRole(vNode, matcher) {
  return fromPrimitive(!!getNonNativeRole(vNode), matcher);
}
