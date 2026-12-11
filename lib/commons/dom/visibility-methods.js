import queryDom from './query-dom';
import {
  getScroll,
  closest,
  getRootNode,
  escapeSelector
} from '../../core/utils';
import rectsOverlap from '../math/rects-overlap';
import getOverflowHiddenAncestors from './get-overflow-hidden-ancestors';
import getAriaValue from '../aria/get-aria-value';

const clipRegex =
  /rect\s*\(([0-9]+)px,?\s*([0-9]+)px,?\s*([0-9]+)px,?\s*([0-9]+)px\s*\)/;
const clipPathRegex = /(\w+)\((\d+)/;

/**
 * Determine if an element is natively hidden
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function nativelyHidden(vNode) {
  return ['style', 'script', 'noscript', 'template'].includes(
    vNode.props.nodeName
  );
}

/**
 * Determine if an element is hidden using the display property
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function displayHidden(vNode) {
  // Firefox's user-agent always sets `area` element
  // to `display:none` so we can't rely on it to
  // check for hidden
  if (vNode.props.nodeName === 'area') {
    return false;
  }

  return vNode.getComputedStylePropertyValue('display') === 'none';
}

/**
 * Determine if an element is hidden using the visibility property. Visibility is only applicable for the node itself (and not any ancestors)
 * @param {VirtualNode} vNode
 * @param {Object} [options]
 * @param {Boolean} [options.isAncestor] If this function is being called on an ancestor for the target node
 * @return {Boolean}
 */
export function visibilityHidden(vNode, { isAncestor } = {}) {
  // because the parent can be hidden, and the child visible we
  // have to ignore visibility on ancestors. we don't need to look
  // at the parent either, because visibility inherits
  return (
    !isAncestor &&
    ['hidden', 'collapse'].includes(
      vNode.getComputedStylePropertyValue('visibility')
    )
  );
}

/**
 * Determine if an element is hidden using the content-visibility property
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function contentVisibiltyHidden(vNode, { isAncestor } = {}) {
  // content-visibility only applies to descendants
  // and does not hide the node with the property
  return (
    !!isAncestor &&
    vNode.getComputedStylePropertyValue('content-visibility') === 'hidden'
  );
}

/**
 * Determine if an element is hidden using the aria-hidden attribute
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function ariaHidden(vNode) {
  return getAriaValue(vNode, 'aria-hidden').value === 'true';
}

/**
 * Determine if an element is hidden by making the opacity 0
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function opacityHidden(vNode) {
  return vNode.getComputedStylePropertyValue('opacity') === '0';
}

/**
 * Determine if an element is hidden by using scroll and dimensions
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function scrollHidden(vNode) {
  const scroll = getScroll(vNode.actualNode);
  const elHeight = parseInt(vNode.getComputedStylePropertyValue('height'));
  const elWidth = parseInt(vNode.getComputedStylePropertyValue('width'));

  return !!scroll && (elHeight === 0 || elWidth === 0);
}

/**
 * Determine if an element is hidden by using overflow: hidden.
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function overflowHidden(vNode, { isAncestor } = {}) {
  // an ancestor that is hidden outside an overflow
  // does not mean that a descendant is also hidden
  // since the descendant can reposition itself to be
  // in view of the overflow:hidden ancestor
  if (isAncestor) {
    return false;
  }

  // a node with position fixed cannot be hidden by an overflow
  // ancestor, even when that ancestor uses a non-static position
  const position = vNode.getComputedStylePropertyValue('position');
  if (position === 'fixed') {
    return false;
  }

  const nodes = getOverflowHiddenAncestors(vNode);
  if (!nodes.length) {
    return false;
  }

  const rect = vNode.boundingClientRect;
  return nodes.some(node => {
    // a node with position absolute will not be hidden by an
    // overflow ancestor unless the ancestor uses a non-static
    // position or a node in-between uses a position of relative
    // or sticky
    if (
      position === 'absolute' &&
      !hasPositionedAncestorBetween(vNode, node) &&
      node.getComputedStylePropertyValue('position') === 'static'
    ) {
      return false;
    }

    const nodeRect = node.boundingClientRect;

    // a scroll container between the node and the overflow:hidden ancestor
    // means the node can be scrolled back into view, so the ancestor does not
    // hide it
    if (isScrollableIntoView(vNode, node, rect, nodeRect, position)) {
      return false;
    }

    if (nodeRect.width < 2 || nodeRect.height < 2) {
      return true;
    }

    return !rectsOverlap(rect, nodeRect);
  });
}

/**
 * Determines if an element is hidden with a clip or clip-path technique
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function clipHidden(vNode) {
  const matchesClip = vNode
    .getComputedStylePropertyValue('clip')
    .match(clipRegex);
  const matchesClipPath = vNode
    .getComputedStylePropertyValue('clip-path')
    .match(clipPathRegex);
  if (matchesClip && matchesClip.length === 5) {
    const position = vNode.getComputedStylePropertyValue('position');
    // clip is only applied to absolutely positioned elements
    if (['fixed', 'absolute'].includes(position)) {
      return (
        matchesClip[3] - matchesClip[1] <= 0 &&
        matchesClip[2] - matchesClip[4] <= 0
      );
    }
  }
  if (matchesClipPath) {
    const type = matchesClipPath[1];
    const value = parseInt(matchesClipPath[2], 10);

    switch (type) {
      case 'inset':
        return value >= 50;
      case 'circle':
        return value === 0;
      default:
    }
  }

  return false;
}

/**
 * Check `AREA` element is hidden
 * - validate if it is a child of `map`
 * - ensure `map` is referred by `img` using the `usemap` attribute
 * @param {VirtualNode} vNode
 * @param {Function} visibleFunction Function used to check if the image element is visible
 * @retruns {Boolean}
 */
export function areaHidden(vNode, visibleFunction) {
  /**
   * Note:
   * - Verified that `map` element cannot refer to `area` elements across different document trees
   * - Verified that `map` element does not get affected by altering `display` property
   */
  const mapEl = closest(vNode, 'map');
  if (!mapEl) {
    return true;
  }

  const mapElName = mapEl.attr('name');
  if (!mapElName) {
    return true;
  }

  /**
   * `map` element has to be in light DOM
   */
  const mapElRootNode = getRootNode(vNode.actualNode);
  if (!mapElRootNode || mapElRootNode.nodeType !== 9) {
    return true;
  }

  const refs = queryDom(
    // TODO: es-module-_tree
    axe._tree,
    `img[usemap="#${escapeSelector(mapElName)}"]`
  );
  if (!refs || !refs.length) {
    return true;
  }

  return refs.some(ref => !visibleFunction(ref));
}

/**
 * Determine if element inside `details` is hidden
 */
export function detailsHidden(vNode) {
  if (vNode.parent?.props.nodeName !== 'details') {
    return false;
  }

  // first summary element is never hidden (subsequent ones are though)
  if (vNode.props.nodeName === 'summary') {
    const firstSummary = vNode.parent.children.find(
      node => node.props.nodeName === 'summary'
    );

    if (firstSummary === vNode) {
      return false;
    }
  }

  return !vNode.parent.hasAttr('open');
}

function hasPositionedAncestorBetween(child, ancestor) {
  let node = child.parent;
  while (node && node !== ancestor) {
    if (
      ['relative', 'sticky'].includes(
        node.getComputedStylePropertyValue('position')
      )
    ) {
      return true;
    }

    node = node.parent;
  }

  return false;
}

/**
 * Determine if a scroll container between a node and its overflow:hidden
 * ancestor (exclusive of both) can bring that node back into view.
 *
 * A container only counts when it can scroll on the axis the node is outside
 * the ancestor on, when it has content to scroll there, and when it is itself
 * visible inside the ancestor - scrolling a container the ancestor already
 * clips away moves nothing into view.
 *
 * @param {VirtualNode} vNode
 * @param {VirtualNode} ancestor overflow:hidden ancestor
 * @param {DOMRect} rect vNode's bounding rect
 * @param {DOMRect} ancestorRect ancestor's bounding rect
 * @param {String} position vNode's computed position
 * @return {Boolean}
 */
function isScrollableIntoView(vNode, ancestor, rect, ancestorRect, position) {
  // an absolutely positioned node moves with a scroll container only when that
  // container holds the node's containing block
  const offsetParent =
    position === 'absolute' ? vNode.actualNode?.offsetParent : null;

  // the node has to recover on whichever axis the ancestor cuts it off
  const needsScrollX =
    rect.right <= ancestorRect.left || rect.left >= ancestorRect.right;
  const needsScrollY =
    rect.bottom <= ancestorRect.top || rect.top >= ancestorRect.bottom;

  let node = vNode.parent;
  while (node && node !== ancestor) {
    const elm = node.actualNode;
    // without a real node there is nothing to measure, so treat the ancestor
    // as hiding the node
    if (!elm) {
      return false;
    }

    const scrollsX = isScrollableOn(node, elm, 'x');
    const scrollsY = isScrollableOn(node, elm, 'y');
    if (
      (scrollsX || scrollsY) &&
      (!needsScrollX || scrollsX) &&
      (!needsScrollY || scrollsY) &&
      rectsOverlap(node.boundingClientRect, ancestorRect) &&
      (!offsetParent || elm.contains(offsetParent))
    ) {
      return true;
    }

    node = node.parent;
  }

  return false;
}

/**
 * Determine if an element scrolls on an axis, and has content to scroll there.
 * @param {VirtualNode} vNode
 * @param {Element} elm
 * @param {String} axis 'x' or 'y'
 * @return {Boolean}
 */
function isScrollableOn(vNode, elm, axis) {
  const overflow = vNode.getComputedStylePropertyValue(`overflow-${axis}`);
  if (!['auto', 'scroll'].includes(overflow)) {
    return false;
  }

  return axis === 'x'
    ? elm.scrollWidth > elm.clientWidth
    : elm.scrollHeight > elm.clientHeight;
}
