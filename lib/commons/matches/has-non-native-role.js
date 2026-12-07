import fromPrimitive from './from-primitive';
import { getNonNativeRole } from './non-native-role.js';

/**
 * Check if a virtual node has a non-native role(s).
 *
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
