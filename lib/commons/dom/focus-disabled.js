import { nodeLookup } from '../../core/utils';
import isFormAssociated from '../forms/is-form-associated';
import isHiddenForEveryone from './is-hidden-for-everyone';
import isInert from './is-inert';

// Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/disabled
const allowedDisabledNodeNames = [
  'button',
  'command',
  'fieldset',
  'keygen',
  'optgroup',
  'option',
  'select',
  'textarea',
  'input'
];

function isDisabledAttrAllowed(vNode) {
  return (
    allowedDisabledNodeNames.includes(vNode.props.nodeName) ||
    isFormAssociated(vNode)
  );
}

/**
 * Determines if focusing has been disabled on an element.
 * @param {HTMLElement|VirtualNode} el The HTMLElement
 * @return {Boolean} Whether focusing has been disabled on an element.
 */
function focusDisabled(el) {
  const { vNode } = nodeLookup(el);

  if (
    (isDisabledAttrAllowed(vNode) &&
      (vNode.hasAttr('disabled') || isInDisabledFieldset(vNode))) ||
    isInert(vNode)
  ) {
    return true;
  }

  if (vNode.props.nodeName !== 'area') {
    // if the virtual node does not have an actual node, treat it
    // as not hidden
    if (!vNode.actualNode) {
      return false;
    }
    return isHiddenForEveryone(vNode);
  }

  return false;
}

function isInDisabledFieldset(vNode) {
  // if a form element is in the first legend of a fieldset, that fieldset does not disable it
  // https://html.spec.whatwg.org/multipage/form-elements.html#concept-fieldset-disabled
  let parentNode = getParentInTree(vNode);
  const ancestors = [];
  let fieldsetDisabled = false;
  while (parentNode) {
    // use the cached value if one exists and it's from the same shadow tree
    if (parentNode._inDisabledFieldset !== undefined) {
      fieldsetDisabled = parentNode._inDisabledFieldset;
      break;
    }
    ancestors.push(parentNode);

    if (
      parentNode.props.nodeName === 'fieldset' &&
      parentNode.hasAttr('disabled')
    ) {
      fieldsetDisabled = true;
      break;
    }

    const nextNode = getParentInTree(parentNode);
    parentNode =
      nextNode && isFirstLegend(parentNode, nextNode)
        ? getParentInTree(nextNode)
        : nextNode;
  }

  // cache whether each element turned out to be in a disabled fieldset so we only have to look at each element once
  ancestors.forEach(
    ancestor => (ancestor._inDisabledFieldset = fieldsetDisabled)
  );
  return fieldsetDisabled;
}

function getParentInTree(vNode) {
  const { parent } = vNode;
  return parent && parent.shadowId === vNode.shadowId ? parent : null;
}

function isFirstLegend(vNode, fieldset) {
  return (
    vNode.props.nodeName === 'legend' &&
    fieldset.props.nodeName === 'fieldset' &&
    fieldset.children.find(child => child.props.nodeName === 'legend') === vNode
  );
}

export default focusDisabled;
