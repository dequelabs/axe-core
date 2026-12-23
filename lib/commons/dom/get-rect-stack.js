import visuallySort from './visually-sort';
import { getRectCenter } from '../math';

export function getRectStack(grid, rect) {
  return (
    getStackAtPoint(grid, getRectCenter(rect))
      .sort(visuallySort)
      .map(vNode => vNode.actualNode)
      // always make sure html is the last element
      .concat(document.documentElement)
      // remove duplicates caused by adding client rects of the same node
      .filter((node, index, array) => array.indexOf(node) === index)
  );
}

function getStackAtPoint(grid, point) {
  const gridCell = grid.getCellFromPoint(point) || [];
  const floorX = Math.floor(point.x);
  const floorY = Math.floor(point.y);
  const stack = gridCell.filter(gridCellNode => {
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

  const { container } = grid;
  if (!container) {
    return stack;
  }

  // Keep sampling at the target, clamping scrolled-out points to the nearest
  // pixel inside each scroll region. The right and bottom edges are exclusive.
  const { left, top, right, bottom } = container.boundingClientRect;
  return getStackAtPoint(container._grid, {
    x: Math.max(left, Math.min(point.x, right - 1)),
    y: Math.max(top, Math.min(point.y, bottom - 1))
  }).concat(stack);
}
