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

  const text = getOwnedVirtual(virtualNode).reduce((contentText, child) => {
    const contentTextAdd = accessibleTextVirtual(child, context);
    return appendText(contentText, contentTextAdd, child);
  }, '');

  // A button can get its entire name from generated text. Do not include
  // pseudo-elements from referenced nodes or from replaced content.
  if (
    text ||
    virtualNode !== context.startNode ||
    virtualNode.props.nodeName !== 'button' ||
    virtualNode.children.length ||
    !virtualNode.actualNode ||
    !window.CSS?.supports?.('selector(::before)') ||
    virtualNode.getComputedStylePropertyValue('content-visibility') ===
      'hidden' ||
    !['normal', 'none'].includes(
      virtualNode.getComputedStylePropertyValue('content')
    )
  ) {
    return text;
  }

  const before = generatedText(virtualNode.actualNode, '::before');
  const after = generatedText(virtualNode.actualNode, '::after');
  return before + after;
}

/**
 * Read a single literal string from a rendered pseudo-element.
 * Leave images, counters and other compound CSS values out of the name.
 * @param {Element} node
 * @param {String} pseudo
 * @return {String}
 */
function generatedText(node, pseudo) {
  const style = window.getComputedStyle(node, pseudo);
  if (style.display === 'none' || style.visibility !== 'visible') {
    return '';
  }
  const match = /^"([^"\\]*)"$/.exec(style.content);
  return match ? match[1] : '';
}

export default subtreeText;
