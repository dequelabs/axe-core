import { getNodeFromTree } from '../../core/utils';
import visibleVirtual from './visible-virtual';

/**
 * Return the visible text of associated HTML labels in document order,
 * excluding the control itself (e.g. options in a wrapped select).
 * @param {VirtualNode} virtualNode
 * @param {Object} options Options for visibleVirtual
 * @returns {String}
 */
export default function visibleLabelText(virtualNode, options = {}) {
  const { actualNode } = virtualNode;
  if (!actualNode) {
    return '';
  }

  // The native labels collection accounts for explicit and implicit labels,
  // including a wrapping label whose for attribute targets another control.
  let labels = actualNode.labels;
  if (!labels && virtualNode.elementInternals) {
    try {
      labels = virtualNode.elementInternals.labels;
    } catch {
      // The custom element is not form-associated.
      return '';
    }
  }

  return Array.from(labels || [])
    .map(label => getNodeFromTree(label))
    .filter(Boolean)
    .map(label =>
      visibleVirtual(label, false, false, {
        ...options,
        excludeNode: virtualNode
      })
    )
    .filter(Boolean)
    .join(' ');
}
