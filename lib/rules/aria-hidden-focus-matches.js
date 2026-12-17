import {
  ariaHidden,
  ignoresAriaHidden
} from '../commons/dom/visibility-methods';

/**
 * Only match the outer-most `aria-hidden=true` element
 * @return {Boolean}
 */
export default function ariaHiddenFocusMatches(node, virtualNode) {
  if (ignoresAriaHidden(virtualNode.props.nodeName, node)) {
    return false;
  }

  let vNode = virtualNode.parent;
  while (vNode) {
    if (ariaHidden(vNode)) {
      return false;
    }

    vNode = vNode.parent;
  }

  return true;
}
