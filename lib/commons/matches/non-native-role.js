import fromPrimitive from './from-primitive';
import getRole from '../aria/get-role';
import getImplicitRole from '../aria/implicit-role';
import { isValidCustomElementName } from '../../core/utils';

/**
 * Check if a virtual node matches a non-native role(s). A non-native role is defined as an element whose semantic role does not match its implicit role or a custom element with an element internals role.
 * Custom elements with an element internals role are treated as a non-native role so rules like aria-command-name match them.
 *``
 * Note: matches.nonNativeRole(vNode, matcher) can be indirectly used through
 * matches(vNode, { nonNativeRole: matcher })
 *
 * Example:
 * ```js
 * matches.nonNativeRole(vNode, ['combobox', 'textbox']);
 * matches.nonNativeRole(vNode, 'combobox');
 * ```
 *
 * @param {VirtualNode} vNode
 * @param {Object} matcher
 * @returns {Boolean}
 */
export default function nonNativeRole(vNode, matcher) {
  return fromPrimitive(getNonNativeRole(vNode), matcher);
}

/**
 * Get the non-native role of a node
 * @param {VirtualNode} vNode
 * @returns {String|Null}
 */
export function getNonNativeRole(vNode) {
  if (isValidCustomElementName(vNode.props.nodeName)) {
    return vNode.elementInternals?.role;
  }

  const implicitRole = getImplicitRole(vNode);
  const role = getRole(vNode);

  return role !== implicitRole ? role : null;
}
