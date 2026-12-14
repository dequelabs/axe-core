import standards from '../../standards';
import { nodeLookup } from '../../core/utils';
import AbstractVirtualNode from '../../core/base/virtual-node/abstract-virtual-node';

/**
 * Get the "type" of role; either widget, composite, abstract, landmark or `null`
 * @method getRoleType
 * @memberof axe.commons.aria
 * @instance
 * @param {String|Null|Node|Element} role The role to check, or element to check the role of
 * @return {Mixed} String if a matching role and its type are found, otherwise `null`
 */
function getRoleType(role) {
  if (
    role instanceof AbstractVirtualNode ||
    (window?.Node && role instanceof window.Node)
  ) {
    const { vNode } = nodeLookup(role);
    role = axe.commons.aria.getRole(vNode);

    // Native controls such as file inputs are widgets even when they have
    // no corresponding ARIA role.
    if (
      !role &&
      vNode.props.nodeName === 'input' &&
      vNode.props.type !== 'hidden'
    ) {
      return 'widget';
    }
  }
  const roleDef = standards.ariaRoles[role];
  return roleDef?.type || null;
}

export default getRoleType;
