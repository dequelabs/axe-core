import { getRootNode, isVisibleToScreenReaders } from '../../commons/dom';
import { escapeSelector } from '../../core/utils';

export default function duplicateIdEvaluate(node, options, virtualNode) {
  const id = virtualNode.attr('id').trim();
  // Since empty ID's are not meaningful and are ignored by Edge, we'll
  // let those pass.
  if (!id) {
    return true;
  }

  const root = getRootNode(node);
  const matchingNodes = Array.from(
    root.querySelectorAll(`[id="${escapeSelector(id)}"]`)
  ).filter(foundNode => foundNode !== node);

  if (!matchingNodes.length) {
    this.data({ id });
    return true;
  }

  this.relatedNodes(matchingNodes);

  const nodes = [virtualNode, ...matchingNodes];
  const visibility = nodes.map(n => isVisibleToScreenReaders(n));
  const hasVisible = visibility.includes(true);
  const hasHidden = visibility.includes(false);

  if (hasVisible && hasHidden) {
    this.data({ id, messageKey: 'mixedHidden' });
  } else {
    this.data({ id });
  }

  return false;
}
