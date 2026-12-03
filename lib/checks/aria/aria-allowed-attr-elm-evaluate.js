import { getExplicitRole } from '../../commons/aria';
import { getGlobalAriaAttrs } from '../../commons/standards';
import { getElementSpecProperty } from '../../commons/standards/get-element-spec';

export default function ariaAllowedAttrElmEvaluate(node, options, virtualNode) {
  const allowedAriaAttrs = getElementSpecProperty(
    virtualNode,
    'allowedAriaAttrs'
  );

  // If no allowedAriaAttrs restriction, this check doesn't apply
  if (!allowedAriaAttrs) {
    return true;
  }

  // If element has an explicit role, defer to the role-based check
  const explicitRole = getExplicitRole(virtualNode);
  if (explicitRole) {
    return true;
  }

  const globalAriaAttrs = getGlobalAriaAttrs();
  const invalid = [];

  for (const attrName of virtualNode.attrNames) {
    if (
      globalAriaAttrs.includes(attrName) &&
      !allowedAriaAttrs.includes(attrName)
    ) {
      invalid.push(attrName);
    }
  }

  if (!invalid.length) {
    return true;
  }

  const messageKey = invalid.length > 1 ? 'plural' : 'singular';
  this.data({
    messageKey,
    nodeName: virtualNode.props.nodeName,
    values: invalid
      .map(attrName => attrName + '="' + virtualNode.attr(attrName) + '"')
      .join(', ')
  });

  return false;
}
