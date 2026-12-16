import {
  accessibleText,
  isHumanInterpretable,
  visibleVirtual
} from '../../commons/text';
import { getRole } from '../../commons/aria';
import {
  curateTokens,
  isContiguousSubsequence
} from './label-content-name-mismatch-evaluate';

/**
 * Evaluate whether an element's accessible name is an exact match for its
 * visible text (after normalizing case, punctuation, symbols, and
 * parentheticals). Avoids raising duplicate issues when the WCAG
 * `label-content-name-mismatch` check already fails.
 *
 * @param {HTMLElement} node
 * @param {Object} options
 * @param {AbstractVirtualNode} virtualNode
 * @returns {Boolean|undefined}
 */
export default function labelContentNameExactEvaluate(
  node,
  options,
  virtualNode
) {
  const pixelThreshold = options?.pixelThreshold;
  const occurrenceThreshold =
    options?.occurrenceThreshold ?? options?.occuranceThreshold;
  const accText = accessibleText(node);
  const visibleText = visibleVirtual(virtualNode, false, false, {
    ignoreIconLigature: true,
    pixelThreshold,
    occurrenceThreshold,
    excludedDescendantRoleTypesFromLabel:
      options?.excludedDescendantRoleTypesFromLabel
  });

  if (!visibleText) {
    return true;
  }

  if (
    isHumanInterpretable(accText) < 1 ||
    isHumanInterpretable(visibleText) < 1
  ) {
    return undefined;
  }

  const labelTokens = curateTokens(visibleText);
  if (!labelTokens.length) {
    return true;
  }

  const nameTokens = curateTokens(accText);
  // Avoid raising duplicate issues with `label-content-name-mismatch`:
  // if the visible label is not contained in the accessible name, the WCAG
  // rule already flags this element.
  if (!nameTokens.length || !isContiguousSubsequence(nameTokens, labelTokens)) {
    return true;
  }

  if (isExactTokenMatch(nameTokens, labelTokens)) {
    return true;
  }

  // Some roles carry value text alongside their label, so their visible text is
  // not expected to match the entire accessible name.
  const valueTextRoles = options?.valueTextRoles ?? [];
  if (valueTextRoles.includes(getRole(virtualNode))) {
    this.data({ messageKey: 'valueText' });
    return undefined;
  }

  return false;
}

/**
 * Check whether two token lists are an exact word-for-word match.
 *
 * @param {String[]} nameTokens
 * @param {String[]} labelTokens
 * @returns {Boolean}
 */
function isExactTokenMatch(nameTokens, labelTokens) {
  if (nameTokens.length !== labelTokens.length) {
    return false;
  }
  return labelTokens.every((word, i) => word === nameTokens[i]);
}
