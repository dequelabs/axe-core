import fromPrimitive from './from-primitive';
import { getNonNativeRole } from './non-native-role.js';
import { tokenList } from '../../core/utils';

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
  // for rules like aria-deprecated-role where we just need to validate if there is a role we should pay attention to, we'll count multiple roles as being non-native
  const roles = tokenList(
    vNode.attr('role') || vNode.props.role || vNode.elementInternals?.role
  );

  return fromPrimitive(roles.length > 1 || !!getNonNativeRole(vNode), matcher);
}
