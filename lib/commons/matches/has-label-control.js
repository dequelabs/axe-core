import getResolvedRefs from '../dom/get-resolved-refs';
import isFormAssociated from '../forms/is-form-associated';
import fromPrimitive from './from-primitive';

const labelableElements = [
  'button',
  'input',
  'meter',
  'output',
  'progress',
  'select',
  'textarea'
];

/**
 * Match whether an HTML label has an associated control.
 * @param {VirtualNode} vNode
 * @param {Boolean} matcher
 * @returns {Boolean}
 */
export default function hasLabelControl(vNode, matcher) {
  if (vNode.hasAttr('for')) {
    const [target] = getResolvedRefs(vNode, 'for');

    // Unlike ARIA reference lists, for must match one ID in full.
    const hasControl =
      !!target &&
      target.attr('id') === vNode.attr('for') &&
      isLabelable(target);
    return fromPrimitive(hasControl, matcher);
  }

  return fromPrimitive(hasLabelableDescendant(vNode), matcher);
}

function hasLabelableDescendant(vNode) {
  return vNode.children.some(
    child =>
      child.props.nodeType === 1 &&
      (isLabelable(child) || hasLabelableDescendant(child))
  );
}

function isLabelable(vNode) {
  const { nodeName, type } = vNode.props;
  if (nodeName === 'input' && type === 'hidden') {
    return false;
  }

  if (
    vNode.actualNode &&
    vNode.actualNode.namespaceURI !== 'http://www.w3.org/1999/xhtml'
  ) {
    return false;
  }

  return labelableElements.includes(nodeName) || isFormAssociated(vNode);
}
