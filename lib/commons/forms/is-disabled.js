import getAriaValue from '../aria/get-aria-value';

const disabledNodeNames = ['fieldset', 'button', 'select', 'input', 'textarea'];

/**
 * Determines if an element disabled, or part of a disabled element
 *
 * IMPORANT: This method is fairly loose. There are significant differences in browsers of when
 * they'll announce a thing disabled. This tells us if any accessibility supported browser
 * identifies an element as disabled, but not if all of them do.
 *
 * @method isDisabled
 * @memberof axe.commons.forms
 * @param {VirtualNode} virtualNode
 * @return {boolean} whether or not the element is disabled in some way
 */
function isDisabled(virtualNode) {
  let disabledState = virtualNode._isDisabled;
  if (typeof disabledState === 'boolean') {
    return disabledState; // From cache
  }

  const { nodeName } = virtualNode.props;
  const ariaDisabled = getAriaValue(virtualNode, 'aria-disabled').value;
  if (
    (disabledNodeNames.includes(nodeName) && virtualNode.hasAttr('disabled')) ||
    isDisabledCustomElement(virtualNode)
  ) {
    disabledState = true; // Native, or a form-associated custom element
  } else if (ariaDisabled) {
    // ARIA
    disabledState = ariaDisabled === 'true';
  } else if (virtualNode.parent) {
    // Inherited
    disabledState = isDisabled(virtualNode.parent);
  } else {
    // Default
    disabledState = false;
  }

  virtualNode._isDisabled = disabledState;
  return disabledState;
}

/**
 * A form-associated custom element is :disabled by its own disabled attribute, as a native control is.
 * Chrome 158 and Firefox 157: a disabled one isn't focusable, doesn't get clicks, and Chrome exposes it as disabled.
 */
function isDisabledCustomElement({ actualNode, props }) {
  return (
    !!actualNode &&
    props.nodeName.includes('-') &&
    actualNode.matches(':disabled')
  );
}

export default isDisabled;
