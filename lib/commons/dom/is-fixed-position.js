import memoize from '../../core/utils/memoize';
import { nodeLookup } from '../../core/utils';

const CONTAINING_BLOCK_PROPERTIES = [
  'transform',
  'translate',
  'rotate',
  'scale',
  'perspective',
  'filter',
  'backdrop-filter'
];
const CONTAINING_BLOCK_CONTAIN_VALUES = [
  'layout',
  'paint',
  'strict',
  'content'
];
const CONTAINING_BLOCK_WILL_CHANGE_PROPERTIES = [
  ...CONTAINING_BLOCK_PROPERTIES,
  'transform-style',
  'contain'
];

/**
 * Determines if an element is inside a position:fixed subtree, even if the element itself is positioned differently.
 * @method isFixedPosition
 * @memberof axe.commons.dom
 * @param {VirtualNode|Element} node
 * @param {Boolean} [options.skipAncestors] If the ancestor tree should not be used
 * @return {Boolean} The element's position state
 */
export default function isFixedPosition(node, { skipAncestors } = {}) {
  const { vNode } = nodeLookup(node);

  // detached element
  if (!vNode) {
    return false;
  }

  if (skipAncestors) {
    return isFixedSelf(vNode);
  }

  return !!getFixedNode(vNode);
}

/**
 * Check the element for position:fixed
 */
function isFixedSelf(vNode) {
  return vNode.getComputedStylePropertyValue('position') === 'fixed';
}

/**
 * Get the element that is position:fixed
 */
const getFixedNode = memoize(
  function getFixedNodeMemoized(vNode) {
    if (isFixedSelf(vNode)) {
      return vNode;
    }

    if (!vNode.parent) {
      return null;
    }

    return getFixedNode(vNode.parent);
  },
  { primitive: true }
);

/**
 * Determines if an element is inside a position:fixed subtree, even if the element itself is positioned differently, and is anchored to the viewport.
 * @method isFixedPositionToViewport
 * @memberof axe.commons.dom
 * @param {VirtualNode|Element} node
 * @return {Boolean} If the element is fixed to the viewport
 */
export function isFixedPositionToViewport(node) {
  const { vNode } = nodeLookup(node);

  if (!vNode) {
    return false;
  }

  const fixedNode = getFixedNode(vNode);
  if (!fixedNode) {
    return false;
  }

  if (!fixedNode.parent) {
    return true;
  }

  return isFixedPositionToViewportAncestors(fixedNode.parent);
}

const isFixedPositionToViewportAncestors = memoize(
  function isFixedPositionToViewportMemoized(vNode) {
    // a node that is a containing box but is itself fixed is still fixed to the viewport
    if (isFixedPositioningContainingBox(vNode) && !isFixedSelf(vNode)) {
      return false;
    }

    if (!vNode.parent) {
      return true;
    }

    return isFixedPositionToViewportAncestors(vNode.parent);
  },
  { primitive: true }
);

/**
 * Determine if an element establishes a fixed positioning containing block,
 * so its position: fixed descendants are positioned against it rather than
 * the viewport. These elements also contain position: absolute descendants.
 * @see https://www.w3.org/TR/css-position-3/#fixed-cb
 * @see https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Display/Containing_block
 * @param {VirtualNode} vNode
 * @return {Boolean}
 */
export function isFixedPositioningContainingBox(vNode) {
  // elements with a transform, translate, rotate, scale, perspective, filter
  // or backdrop-filter value other than "none"
  const hasContainingBlockProperty = CONTAINING_BLOCK_PROPERTIES.some(
    property => {
      const value = vNode.getComputedStylePropertyValue(property);
      return value && value !== 'none';
    }
  );
  if (hasContainingBlockProperty) {
    return true;
  }

  // elements with transform-style set to "preserve-3d"
  if (
    vNode.getComputedStylePropertyValue('transform-style') === 'preserve-3d'
  ) {
    return true;
  }

  // elements with layout or paint containment, either directly (layout, paint,
  // strict, content) or from a content-visibility value other than "visible"
  const contain = vNode.getComputedStylePropertyValue('contain').split(' ');
  if (contain.some(value => CONTAINING_BLOCK_CONTAIN_VALUES.includes(value))) {
    return true;
  }

  const contentVisibility =
    vNode.getComputedStylePropertyValue('content-visibility');
  if (contentVisibility && contentVisibility !== 'visible') {
    return true;
  }

  // any of the above properties in will-change, even if not set
  return getWillChange(vNode).some(property =>
    CONTAINING_BLOCK_WILL_CHANGE_PROPERTIES.includes(property)
  );
}

/**
 * Return the properties listed in an element's will-change value.
 * @param {VirtualNode} vNode
 * @return {String[]}
 */
function getWillChange(vNode) {
  return vNode
    .getComputedStylePropertyValue('will-change')
    .split(',')
    .map(property => property.trim());
}
