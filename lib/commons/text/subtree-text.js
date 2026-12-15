import accessibleTextVirtual from './accessible-text-virtual';
import appendText from './append-text';
import namedFromContents from '../aria/named-from-contents';
import getOwnedVirtual from '../aria/get-owned-virtual';
import getRole from '../aria/get-role';
import getElementSpec from '../standards/get-element-spec';
import { controlValueRoles } from './form-control-value';

/**
 * Get the accessible text for an element that can get its name from content
 *
 * @param {VirtualNode} element
 * @param {Object} context
 * @property {Bool} strict Should the name computation strictly follow AccName 1.1
 * @return {String} Accessible text
 */
function subtreeText(virtualNode, context = {}) {
  const { alreadyProcessed } = accessibleTextVirtual;
  context.startNode = context.startNode || virtualNode;
  const { strict, inControlContext, inLabelledByContext } = context;
  const role = getRole(virtualNode);
  const { contentTypes } = getElementSpec(virtualNode, {
    noMatchAccessibleName: true
  });
  if (
    alreadyProcessed(virtualNode, context) ||
    virtualNode.props.nodeType !== 1 ||
    contentTypes?.includes('embedded') || // canvas, video, etc
    controlValueRoles.includes(role)
  ) {
    return '';
  }

  // A caption provides a native text alternative, and a table inside a
  // link can contribute to the link's name even in strict mode.
  // https://www.w3.org/TR/accname-1.2/#comp_recursive_name_from_content
  if (
    strict &&
    context.startNode !== virtualNode &&
    (role === 'table' || virtualNode.props.nodeName === 'caption')
  ) {
    context = { ...context, subtreeDescendant: true };
  }

  if (
    !context.subtreeDescendant &&
    !context.inLabelledByContext &&
    !namedFromContents(virtualNode, { strict })
  ) {
    return '';
  }

  /**
   * Note: Strictly speaking if a child isn't named from content and it has no accessible name
   * accName says to ignore it. Browsers do this fairly consistently, but screen readers have
   * chosen to ignore this, but only for direct content, not for labels / aria-labelledby.
   * That way in `a[href] > article > #text` the text is used for the accessible name,
   * See: https://github.com/dequelabs/axe-core/issues/1461
   * See: https://github.com/w3c/accname/issues/120
   */
  if (!strict) {
    const subtreeDescendant = !inControlContext && !inLabelledByContext;
    context = { subtreeDescendant, ...context };
  }

  return getOwnedVirtual(virtualNode).reduce((contentText, child) => {
    const contentTextAdd = accessibleTextVirtual(child, context);
    return appendText(contentText, contentTextAdd, child);
  }, '');
}

export default subtreeText;
