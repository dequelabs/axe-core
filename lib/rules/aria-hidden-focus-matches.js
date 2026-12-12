import { getAriaValue } from '../commons/aria';

/**
 * Only match the outer-most `aria-hidden=true` element
 * @return {Boolean}
 */
export default function ariaHiddenFocusMatches(node, virtualNode) {
  let vNode = virtualNode.parent;
  while (vNode) {
    const ariaHidden = getAriaValue(vNode, 'aria-hidden').value;
    // the rule selects `[aria-hidden="true"]`, an exact match. An ancestor
    // written as `aria-hidden="TRUE"` or `aria-hidden=" true "` is never
    // selected, so it must not hide the elements inside it from the rule
    if (ariaHidden === 'true' && !hasInexactAriaHidden(vNode)) {
      return false;
    }

    vNode = vNode.parent;
  }

  return true;
}

/**
 * Whether the element has an aria-hidden attribute that resolves to `true`
 * but is not written exactly as `true`
 * @private
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
function hasInexactAriaHidden(vNode) {
  return vNode.hasAttr('aria-hidden') && vNode.attr('aria-hidden') !== 'true';
}
