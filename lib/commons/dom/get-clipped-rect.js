import { isFixedPositioningContainingBox } from './is-fixed-position';

const CLIPPING_OVERFLOW_VALUES = ['hidden', 'clip', 'auto', 'scroll'];

/**
 * Return the part of a node's rect that is not clipped away by an
 * overflow ancestor. The node's own size is not changed by this: a
 * target that is cut by a scroll container can be scrolled into view,
 * so callers use the clipped rect only to decide whether another
 * element can paint over, or sit next to, the visible part.
 * @method getClippedRect
 * @memberof axe.commons.dom
 * @param {VirtualNode} vNode
 * @param {DOMRect} [rect] Rect to clip, defaults to the bounding rect
 * @returns {DOMRect|null} The clipped rect, or null when fully clipped
 */
export default function getClippedRect(vNode, rect = vNode.boundingClientRect) {
  const clipBoundary = getClipBoundary(vNode);
  if (clipBoundary === null) {
    // Absolutely or fixed positioned against a containing block that is
    // not inside any overflow ancestor, so nothing clips the node.
    return rect;
  }

  let { left, right, top, bottom } = rect;
  let ancestor = vNode.parent;
  let clipping = clipBoundary === undefined;
  while (ancestor) {
    if (ancestor === clipBoundary) {
      clipping = true;
    }
    if (clipping) {
      const overflowX = ancestor.getComputedStylePropertyValue('overflow-x');
      const overflowY = ancestor.getComputedStylePropertyValue('overflow-y');
      if (
        CLIPPING_OVERFLOW_VALUES.includes(overflowX) ||
        CLIPPING_OVERFLOW_VALUES.includes(overflowY)
      ) {
        const paddingBox = getPaddingBox(ancestor);
        if (CLIPPING_OVERFLOW_VALUES.includes(overflowX)) {
          left = Math.max(left, paddingBox.left);
          right = Math.min(right, paddingBox.right);
        }
        if (CLIPPING_OVERFLOW_VALUES.includes(overflowY)) {
          top = Math.max(top, paddingBox.top);
          bottom = Math.min(bottom, paddingBox.bottom);
        }
        if (left >= right || top >= bottom) {
          return null;
        }
      }
    }
    ancestor = ancestor.parent;
  }

  if (
    left === rect.left &&
    right === rect.right &&
    top === rect.top &&
    bottom === rect.bottom
  ) {
    return rect;
  }
  return new window.DOMRect(left, top, right - left, bottom - top);
}

/**
 * Work out from which ancestor upwards overflow clipping applies.
 * In-flow nodes are clipped by every overflow ancestor. An absolutely
 * or fixed positioned node is only clipped by overflow ancestors at
 * or above its containing block: an overflow ancestor below the
 * containing block does not clip it, which is how a control can sit
 * in the DOM inside a scroll container but be laid out beside it.
 * @param {VirtualNode} vNode
 * @returns {VirtualNode|undefined|null} The containing block to start
 * clipping from, undefined to clip from the first ancestor, or null
 * when no ancestor clips the node
 */
function getClipBoundary(vNode) {
  const position = vNode.getComputedStylePropertyValue('position');
  if (position !== 'absolute' && position !== 'fixed') {
    return undefined;
  }

  let ancestor = vNode.parent;
  while (ancestor) {
    if (isFixedPositioningContainingBox(ancestor)) {
      return ancestor;
    }
    if (
      position === 'absolute' &&
      ancestor.getComputedStylePropertyValue('position') !== 'static'
    ) {
      return ancestor;
    }
    ancestor = ancestor.parent;
  }
  return null;
}

/**
 * Return the padding box of an element, which is the area its
 * overflow clips descendants to.
 * @param {VirtualNode} vNode
 * @returns {DOMRect}
 */
function getPaddingBox(vNode) {
  const rect = vNode.boundingClientRect;
  const node = vNode.actualNode;
  if (!node.clientWidth && !node.clientHeight) {
    return rect;
  }
  return new window.DOMRect(
    rect.left + node.clientLeft,
    rect.top + node.clientTop,
    node.clientWidth,
    node.clientHeight
  );
}
