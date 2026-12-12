import { getNodeFromTree, memoize } from '../../core/utils';

/**
 * Get all ancestor nodes (including the passed in node) that have overflow:hidden
 * @method getOverflowHiddenAncestors
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @returns {VirtualNode[]}
 */
export default function getOverflowHiddenAncestors(vNode) {
  return getOverflowHiddenAncestorsMemoized(vNode);
}

const getOverflowHiddenAncestorsMemoized = memoize(
  function getOverflowHiddenAncestorsImpl(vNode) {
    const ancestors = [];

    if (!vNode) {
      return ancestors;
    }

    const overflow = vNode.getComputedStylePropertyValue('overflow');

    if (overflow === 'hidden' && !propagatesOverflowToViewport(vNode)) {
      ancestors.push(vNode);
    }

    return ancestors.concat(getOverflowHiddenAncestorsMemoized(vNode.parent));
  },
  { primitive: true }
);

/**
 * Check whether an element's overflow propagates to the viewport rather than
 * clipping to its own bounding box (CSS Overflow 3 section 3.1).
 * @param {VirtualNode} vNode
 * @returns {Boolean}
 */
function propagatesOverflowToViewport(vNode) {
  const { nodeName } = vNode.props;

  if (nodeName === 'html') {
    return (
      !vNode.actualNode ||
      vNode.actualNode === vNode.actualNode.ownerDocument?.documentElement
    );
  }

  if (nodeName !== 'body') {
    return false;
  }

  if (
    vNode.actualNode &&
    vNode.actualNode !== vNode.actualNode.ownerDocument?.body
  ) {
    return false;
  }

  return getHtmlOverflow(vNode) === 'visible';
}

/**
 * Get the computed overflow value of the parent html element when available.
 * @param {VirtualNode} vNode
 * @returns {String|null}
 */
function getHtmlOverflow(vNode) {
  if (vNode.parent) {
    return vNode.parent.props.nodeName === 'html'
      ? vNode.parent.getComputedStylePropertyValue('overflow')
      : null;
  }

  const htmlEl = vNode.actualNode?.parentElement;
  if (!htmlEl || htmlEl.nodeName.toLowerCase() !== 'html') {
    return null;
  }

  const htmlNode = getNodeFromTree(htmlEl);
  if (htmlNode) {
    return htmlNode.getComputedStylePropertyValue('overflow');
  }

  const docView = htmlEl.ownerDocument?.defaultView || window;
  return docView.getComputedStyle(htmlEl).getPropertyValue('overflow');
}
