import visuallySort from './visually-sort';
import { getRectCenter } from '../math';
import cache from '../../core/base/cache';

/**
 * Return the elements at a rectangle's center in front-to-back order.
 * @param {Grid} grid - The grid containing the target.
 * @param {DOMRect} rect - The rectangle to sample.
 * @param {VirtualNode} [backgroundOf] - Nonfixed target to sample fixed backgrounds for.
 * @returns {Node[]} The elements in the stack.
 */
export function getRectStack(grid, rect, backgroundOf) {
  let stack = getGridStack(grid, rect);
  const fixedGrid = backgroundOf && cache.get('fixedGrid');
  if (fixedGrid) {
    // Fixed layers painted above the target only obscure it temporarily.
    // Keep them out of its contrast calculation, but include fixed backdrops.
    const fixedBackground = getCellStack(fixedGrid, rect, {
      allowOutside: true
    }).filter(vNode => visuallySort(vNode, backgroundOf) > 0);
    stack = stack.concat(fixedBackground);
  }

  return (
    stack
      .sort(visuallySort)
      .map(vNode => vNode.actualNode)
      // always make sure html is the last element
      .concat(document.documentElement)
      // remove duplicates caused by adding client rects of the same node
      .filter((node, index, array) => array.indexOf(node) === index)
  );
}

function getGridStack(grid, rect) {
  const stack = getCellStack(grid, rect);
  const container = grid.container;
  if (!container) {
    return stack;
  }
  return getGridStack(container._grid, container.boundingClientRect).concat(
    stack
  );
}

function getCellStack(grid, rect, options) {
  const center = getRectCenter(rect);
  const gridCell = grid.getCellFromPoint(center, options) || [];

  const floorX = Math.floor(center.x);
  const floorY = Math.floor(center.y);
  return gridCell.filter(gridCellNode => {
    return gridCellNode.clientRects.some(clientRect => {
      const rectX = clientRect.left;
      const rectY = clientRect.top;

      // perform an AABB (axis-aligned bounding box) collision check for the
      // point inside the rect
      // account for differences in how browsers handle floating point
      // precision of bounding rects
      return (
        floorX < Math.floor(rectX + clientRect.width) &&
        floorX >= Math.floor(rectX) &&
        floorY < Math.floor(rectY + clientRect.height) &&
        floorY >= Math.floor(rectY)
      );
    });
  });
}
