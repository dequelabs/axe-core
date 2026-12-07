import fromPrimitive from './from-primitive';
import getRole from '../aria/get-role';
import getImplicitRole from '../aria/implicit-role';
import { isValidCustomElementName } from '../../core/utils';

/**
 * Check if a virtual node matches a native role(s). A native role is defined as an element whose semantic role matches its implicit role.
 * Custom elements with an element internals role are treated as not a native role so rules like button-name do not match them.
 *``
 * Note: matches.nativeRole(vNode, matcher) can be indirectly used through
 * matches(vNode, { nativeRole: matcher })
 *
 * Example:
 * ```js
 * matches.nativeRole(vNode, ['combobox', 'textbox']);
 * matches.nativeRole(vNode, 'combobox');
 * ```
 *
 * @param {VirtualNode} vNode
 * @param {Object} matcher
 * @returns {Boolean}
 */
export default function nativeRole(vNode, matcher) {
  if (isValidCustomElementName(vNode.props.nodeName)) {
    return fromPrimitive(null, matcher);
  }

  const implicitRole = getImplicitRole(vNode);
  const role = getRole(vNode);

  return fromPrimitive(role === implicitRole ? role : null, matcher);
}
