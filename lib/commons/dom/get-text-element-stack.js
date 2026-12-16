import { getRectStack } from './get-rect-stack';
import getNodeGrid from './get-node-grid';
import getVisibleChildTextRects from './get-visible-child-text-rects';
import isFixedPosition from './is-fixed-position';
import { getNodeFromTree } from '../../core/utils';

/**
 * Return all elements that are at the center of each text client rect of the passed in node.
 * @method getTextElementStack
 * @memberof axe.commons.dom
 * @param {Node} node
 * @return {Array<Node[]>}
 */
function getTextElementStack(node) {
  const grid = getNodeGrid(node);
  if (!grid) {
    return [];
  }

  // Text already in the fixed grid uses its normal stack, including overlays.
  const backgroundOf = isFixedPosition(node)
    ? undefined
    : getNodeFromTree(node);
  const clientRects = getVisibleChildTextRects(node);
  return clientRects.map(rect => getRectStack(grid, rect, backgroundOf));
}

export default getTextElementStack;
