import { nodeLookup } from '../../core/utils';
import queryDom from './query-dom';
import focusDisabled from './focus-disabled';

/**
 * Determines if an element is focusable without considering its tabindex
 * @method isNativelyFocusable
 * @memberof axe.commons.dom
 * @instance
 * @param {HTMLElement|VirtualNode} el The HTMLElement
 * @return {Boolean} True if the element is in the focus order but wouldn't be
 * if its tabindex were removed. Else, false.
 */
export default function isNativelyFocusable(el) {
  const { vNode } = nodeLookup(el);

  if (!vNode || focusDisabled(vNode)) {
    return false;
  }

  switch (vNode.props.nodeName) {
    case 'a':
    case 'area':
      if (vNode.hasAttr('href')) {
        return true;
      }
      break;
    case 'input':
      return vNode.props.type !== 'hidden';
    case 'textarea':
    case 'select':
    case 'summary':
    case 'button':
      return true;
    case 'details':
      if (!queryDom(vNode, 'summary').length) {
        return true;
      }
      break;
  }
  return isEditingHost(vNode);
}

// Nested editable elements are not in the sequential focus order by default.
function isEditingHost(vNode) {
  const value = vNode.attr('contenteditable')?.toLowerCase();
  if (!['', 'true', 'plaintext-only'].includes(value)) {
    return false;
  }

  // For DOM nodes, use the browser's editable state and DOM parent rather
  // than the virtual parent, which may cross a shadow boundary or slot.
  const node = vNode.actualNode;
  if (node) {
    return (
      node.isContentEditable === true &&
      !node.parentElement?.isContentEditable &&
      vNode.getComputedStylePropertyValue('display') !== 'contents'
    );
  }

  // Serial virtual nodes have no DOM API. Resolve the inherited state from
  // the supplied ancestors, stopping at the first valid enumerated value.
  for (let parent = vNode.parent; parent; parent = parent.parent) {
    const parentValue = parent.attr('contenteditable')?.toLowerCase();
    if (parentValue === 'false') {
      return true;
    }
    if (['', 'true', 'plaintext-only'].includes(parentValue)) {
      return false;
    }
  }
  return true;
}
