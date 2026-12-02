import { getRole, arialabelText, arialabelledbyText } from '../commons/aria';
import {
  getAriaRolesSupportingNameFromContent,
  getAriaRolesByType
} from '../commons/standards';
import { sanitize, visibleLabelText, visibleVirtual } from '../commons/text';

export default function labelContentNameMismatchMatches(node, virtualNode) {
  const role = getRole(node);
  if (!role || !getAriaRolesByType('widget').includes(role)) {
    return false;
  }

  // Only test elements with an overriding accessible name.
  if (
    !sanitize(arialabelText(virtualNode)) &&
    !sanitize(arialabelledbyText(node))
  ) {
    return false;
  }

  if (visibleLabelText(virtualNode)) {
    return true;
  }

  return (
    getAriaRolesSupportingNameFromContent().includes(role) &&
    !!sanitize(visibleVirtual(virtualNode))
  );
}
