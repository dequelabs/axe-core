import getResolvedRefs from '../dom/get-resolved-refs';
import getAriaValue from '../aria/get-aria-value';
import accessibleTextVirtual from './accessible-text-virtual';
import titleText from './title-text';
import sanitize from './sanitize';
import { nodeLookup } from '../../core/utils';

/**
 * Get the accessible description of an element, following the accname
 * description computation: `aria-describedby`, then `aria-description`,
 * then `title` if it is not used as the accessible name.
 * IMPORTANT: This method requires the composed tree at axe._tree
 * @see https://www.w3.org/TR/accname-1.2/#mapping_additional_nd_description
 * @method accessibleDescription
 * @memberof axe.commons.text
 * @instance
 * @param {VirtualNode|Element} node
 * @return {String} The sanitized accessible description, or an empty string
 */
export default function accessibleDescription(node) {
  const { vNode } = nodeLookup(node);
  if (vNode?.props.nodeType !== 1) {
    return '';
  }

  const refs = getResolvedRefs(vNode, 'aria-describedby').filter(Boolean);
  if (refs.length) {
    // An aria-describedby that resolves is the description, even when empty (accname, Chrome 158).
    // Firefox and Safari fall back to aria-description and title instead.
    return sanitize(
      refs
        .map(ref =>
          // inLabelledByContext includes hidden refs and stops following further idrefs, as aria-labelledby does
          accessibleTextVirtual(ref, {
            inLabelledByContext: true,
            startNode: vNode
          })
        )
        .join(' ')
    );
  }

  const { value: description } = getAriaValue(vNode, 'aria-description');
  if (description !== null) {
    // A set aria-description is the description, even when empty (accname, Chrome 158).
    // Firefox and Safari fall back to title instead.
    return sanitize(description);
  }

  const title = sanitize(titleText(vNode));
  if (!title) {
    return '';
  }

  // Chrome 158 omits a title equal to the content name (<button title="Save">Save</button>), but not one equal to aria-label
  return title === sanitize(accessibleTextVirtual(vNode)) ? '' : title;
}
