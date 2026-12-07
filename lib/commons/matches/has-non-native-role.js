import fromPrimitive from './from-primitive';
import getImplicitRole from '../aria/implicit-role';
import { tokenList } from '../../core/utils';
import sanitize from '../text/sanitize';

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
  // for rules like aria-roles where we just need to validate if there is a role we should pay attention to, we won't check the actual role but just ensure any roles returned don't match the implicit one
  if (vNode.elementInternals?.role) {
    return fromPrimitive(true, matcher);
  }

  const implicitRole = getImplicitRole(vNode);
  const roles = sanitize(vNode.attr('role') || vNode.props.role).toLowerCase();

  if (!roles) {
    return fromPrimitive(false, matcher);
  }

  const roleTokens = tokenList(roles);
  return fromPrimitive(
    roleTokens.some(role => role !== implicitRole),
    matcher
  );
}
