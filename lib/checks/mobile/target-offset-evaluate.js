import {
  findNearbyElms,
  getClippedRect,
  isInTabOrder,
  isSeparateTarget
} from '../../commons/dom';
import {
  getIntersectionRect,
  getOffset,
  rectHasMinimumSize
} from '../../commons/math';

const roundingMargin = 0.05;

export default function targetOffsetEvaluate(node, options, vNode) {
  const minOffset = options?.minOffset || 24;
  // Bail early to avoid hitting very expensive calculations.
  // Targets are so large they are unlikely to fail.
  if (rectHasMinimumSize(minOffset * 10, vNode.boundingClientRect)) {
    this.data({ messageKey: 'large', minOffset });
    return true;
  }

  const closeNeighbors = [];
  let closestOffset = minOffset;
  const nearbyElms = findNearbyElms(vNode, minOffset, { withinMargin: true });
  for (const vNeighbor of nearbyElms) {
    if (!isSeparateTarget(vNode, vNeighbor)) {
      continue;
    }
    if (onlyOverlapsClippedPart(vNode, vNeighbor)) {
      continue;
    }
    // the offset code works off radius but we want our messaging to reflect diameter
    let offset = null;
    try {
      offset = getOffset(vNode, vNeighbor, minOffset / 2);
    } catch (err) {
      if (err.message.startsWith('splitRects')) {
        this.data({
          messageKey: 'tooManyRects',
          closestOffset: 0,
          minOffset
        });
        return undefined;
      }

      throw err;
    }

    if (offset === null) {
      continue;
    }

    offset = roundToSingleDecimal(offset) * 2;
    if (offset + roundingMargin >= minOffset) {
      continue;
    }
    closestOffset = Math.min(closestOffset, offset);
    closeNeighbors.push(vNeighbor);
  }

  if (closeNeighbors.length === 0) {
    this.data({ closestOffset, minOffset });
    return true;
  }

  this.relatedNodes(closeNeighbors.map(({ actualNode }) => actualNode));

  if (!closeNeighbors.some(isInTabOrder)) {
    this.data({
      messageKey: 'nonTabbableNeighbor',
      closestOffset,
      minOffset
    });
    return undefined;
  }

  this.data({ closestOffset, minOffset });
  return isInTabOrder(vNode) ? false : undefined;
}

// A neighbour whose apparent overlap with the target is only with
// the part an overflow ancestor clips away is not a close neighbour
// of the visible part, and the same holds with the roles reversed.
function onlyOverlapsClippedPart(vNode, vNeighbor) {
  return (
    overlapsOnlyClipped(vNode, vNeighbor.boundingClientRect) ||
    overlapsOnlyClipped(vNeighbor, vNode.boundingClientRect)
  );
}

function overlapsOnlyClipped(vNode, rect) {
  if (!getIntersectionRect(vNode.boundingClientRect, rect)) {
    return false;
  }
  const clippedRect = getClippedRect(vNode);
  return !clippedRect || !getIntersectionRect(clippedRect, rect);
}

function roundToSingleDecimal(num) {
  return Math.round(num * 10) / 10;
}
