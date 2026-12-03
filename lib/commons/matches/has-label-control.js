import { escapeSelector, matchesSelector } from '../../core/utils';
import fromPrimitive from './from-primitive';

/**
 * Match whether an HTML label has an associated control.
 * @param {VirtualNode} vNode
 * @param {Boolean} matcher
 * @returns {Boolean}
 */
export default function hasLabelControl(vNode, matcher) {
  const label = vNode.actualNode;
  if (!label) {
    throw new TypeError('Cannot resolve label control for non-DOM nodes');
  }

  if (vNode.hasAttr('for')) {
    const target = getForTarget(label, vNode.attr('for'));
    return fromPrimitive(!!target && isLabelable(target), matcher);
  }

  return fromPrimitive(hasLabelableDescendant(vNode), matcher);
}

function getForTarget(label, id) {
  if (!id) {
    return null;
  }

  const root = label.getRootNode?.() || label.ownerDocument;
  if (root.getElementById) {
    return root.getElementById(id);
  }

  // A detached tree can be rooted at an element.
  return root.id === id ? root : root.querySelector('#' + escapeSelector(id));
}

function hasLabelableDescendant(vNode) {
  // Labels use DOM descendants. Slots and shadow hosts can expose different
  // children in the flattened tree or omit an unslotted control entirely.
  if (vNode.shadowId || vNode.actualNode.shadowRoot) {
    return Array.from(vNode.actualNode.getElementsByTagName('*')).some(
      isLabelable
    );
  }

  return vNode.children.some(
    child =>
      child.props.nodeType === 1 &&
      (isLabelable(child.actualNode) || hasLabelableDescendant(child))
  );
}

function isLabelable(element) {
  if (element.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
    return false;
  }

  if (element.localName.includes('-')) {
    // Only form-associated custom elements can be enabled or disabled.
    return matchesSelector(element, ':enabled, :disabled');
  }

  return matchesSelector(
    element,
    'button, input:not([type="hidden"]), meter, output, progress, select, textarea'
  );
}
