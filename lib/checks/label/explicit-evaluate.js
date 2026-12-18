import { getRootNode, isVisibleToScreenReaders } from '../../commons/dom';
import { accessibleText, sanitize } from '../../commons/text';
import { escapeSelector } from '../../core/utils';

function explicitEvaluate(node, options, virtualNode) {
  if (!virtualNode.attr('id')) {
    return false;
  }
  if (!virtualNode.actualNode) {
    return undefined;
  }

  const root = getRootNode(virtualNode.actualNode);
  const id = escapeSelector(virtualNode.attr('id'));
  const labels = Array.from(root.querySelectorAll(`label[for="${id}"]`));
  this.relatedNodes(labels);

  if (!labels.length) {
    return false;
  }

  try {
    return labels.some(label => {
      // A label that is hidden from assistive technology (display: none,
      // aria-hidden, ...) does not contribute to the accessible name.
      // hidden-explicit-label reports it, where the rule uses that check.
      if (!isVisibleToScreenReaders(label)) {
        return false;
      }

      // Labels that are only visually hidden (opacity: 0, clipped, off-screen)
      // do contribute to the accessible name, but only if they have content.
      const explicitLabel = sanitize(
        accessibleText(label, {
          inControlContext: true,
          startNode: virtualNode
        })
      );
      this.data({ explicitLabel });
      return !!explicitLabel;
    });
  } catch {
    return undefined;
  }
}

export default explicitEvaluate;
