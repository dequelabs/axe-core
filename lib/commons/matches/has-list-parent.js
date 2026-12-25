import getRole from '../aria/get-role';
import fromPrimitive from './from-primitive';

/**
 * Match whether the parent of a node exposes a list role, implicit or explicit.
 * @param {VirtualNode} vNode
 * @param {Boolean} matcher
 * @returns {Boolean}
 */
export default function hasListParent(vNode, matcher) {
  const isInList = !!vNode.parent && getRole(vNode.parent) === 'list';
  return fromPrimitive(isInList, matcher);
}
