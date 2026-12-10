import { getActiveDescendants } from '../../commons/aria';
import { queryDom } from '../../commons/dom';
import { contains } from '../../core/utils';

function focusableContentEvaluate(node, options, virtualNode) {
  /**
   * Note:
   * Check if given node contains focusable elements (excluding thyself)
   */
  const tabbableContentElements = (virtualNode.tabbableElements ?? []).filter(
    el => el !== virtualNode
  );

  if (tabbableContentElements.length > 0) {
    return true;
  }

  // Elements with a tabindex can be given focus by script, which cannot be
  // determined automatically
  const tabindexContent = queryDom(virtualNode, '[tabindex]').filter(
    vNode => vNode !== virtualNode && vNode.isFocusable
  );

  if (tabindexContent.length > 0) {
    this.relatedNodes(tabindexContent);
    return undefined;
  }

  // A focusable element can point aria-activedescendant at content of the
  // region. The script that manages the active descendant is expected to
  // scroll it into view, which cannot be determined automatically
  const activeDescendantOwners = getActiveDescendants()
    .filter(
      ({ activeDescendant }) =>
        activeDescendant !== virtualNode &&
        contains(virtualNode, activeDescendant)
    )
    .map(({ owner }) => owner);

  if (activeDescendantOwners.length > 0) {
    this.relatedNodes(activeDescendantOwners);
    this.data({ messageKey: 'activedescendant' });
    return undefined;
  }

  return false;
}

export default focusableContentEvaluate;
