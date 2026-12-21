import { getNodeFromTree, getRootNode } from '../../core/utils';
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
    return fromPrimitive(hasExplicitControl(vNode), matcher);
  }

  return fromPrimitive(hasLabelableDescendant(vNode), matcher);
}

function hasExplicitControl(vNode) {
  const { actualNode } = vNode;
  if (!actualNode) {
    throw new TypeError(
      'Cannot resolve explicit label reference for non-DOM nodes'
    );
  }

  const control = getRootNode(actualNode).getElementById(vNode.attr('for'));
  const target = control && getNodeFromTree(control);
  return !!target && isLabelable(target);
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

  return labelableElements.includes(nodeName) || isFormAssociated(vNode);
}
