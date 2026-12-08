import {
  accessibleText,
  isHumanInterpretable,
  removeUnicode,
  sanitize,
  visibleVirtual,
  caseFoldUnicode
} from '../../commons/text';
import { getRole } from '../../commons/aria';

// Anything that is not a letter or a number. Babel compiles the property
// escapes into plain ranges for older browsers.
const NON_LETTER_OR_NUMBER = /[^\p{L}\p{N}]/gu;

// Brackets are removed so `file(s)` reads as `files`, or replaced with a space
// so `Inbox(3)` reads as `inbox 3`. Either reading may be the intended one.
const BRACKET_REPLACEMENTS = ['', ' '];

/**
 * Check whether the visible label's words appear as a contiguous run of words
 * within the accessible name.
 *
 * @param {String} label visible label text
 * @param {String} name accessible name
 * @returns {Boolean}
 */
function isLabelContainedInName(label, name) {
  return BRACKET_REPLACEMENTS.some(bracketReplacement => {
    const labelTokens = curateTokens(label, bracketReplacement);
    // An empty list is a contiguous subsequence of any list, so a label left
    // with no words is contained in every name.
    if (!labelTokens.length) {
      return true;
    }
    return isContiguousSubsequence(
      curateTokens(name, bracketReplacement),
      labelTokens
    );
  });
}

/**
 * Split text into words based on the tokenize steps of the ACT label in name
 * algorithm, except for step 1: https://www.w3.org/WAI/standards-guidelines/act/rules/2ee8b8/proposed/#label-in-name-algorithm
 *
 * @param {String} str given text to tokenize
 * @param {String} [bracketReplacement] what round brackets are replaced with
 * @returns {String[]}
 */
function curateTokens(str, bracketReplacement = '') {
  // Step 3a, done before step 2 so NFKD can't turn symbols into letters or
  // digits (™ → TM, № → No, ⓐ → a). Emoji are non-text content, even when
  // made of digits (keycaps).
  // @see https://github.com/dequelabs/axe-core/issues/5577
  let text = removeUnicode(str, {
    nonBmp: true,
    emoji: true,
    replaceWith: ' '
  });
  // Step 2
  text = caseFoldUnicode(text);
  // Step 1 differs from ACT: text in parentheses can be part of the label, so
  // only the brackets are removed. This runs after step 2 so characters that
  // decompose to parentheses (full-width `（）`, `㈱`) lose them too.
  // @see https://github.com/dequelabs/axe-core/issues/5488#issuecomment-7374800046
  text = text.replace(/[()]/g, bracketReplacement);
  // Step 3b. Anything that is not a letter or a number is a word separator.
  text = text.replace(NON_LETTER_OR_NUMBER, ' ');
  // Step 4
  return splitWords(sanitize(text));
}

// ICU seems to auto-detects dictionary languages regardless of locale, so we can
// use undefined for the locale
const WORD_SEGMENTER =
  typeof window.Intl?.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'word' })
    : null;

/**
 * Split `text` into words. Uses `Intl.Segmenter` with word granularity when
 * available so scripts written without spaces (Han, kana, Hangul, Thai, Lao,
 * Khmer, Burmese) are tokenized by the browser's ICU dictionary rather than
 * collapsed into a single token. Falls back to a whitespace split in
 * environments that don't support `Intl.Segmenter` (IE11, older browsers).
 *
 * @see https://github.com/dequelabs/axe-core/issues/5420
 *
 * @param {String} text sanitized text, letters/numbers/spaces only
 * @returns {String[]}
 */
function splitWords(text) {
  if (!WORD_SEGMENTER) {
    return text.split(/\s+/).filter(Boolean);
  }
  const words = [];
  for (const { segment } of WORD_SEGMENTER.segment(text)) {
    const trimmed = segment.trim();
    if (trimmed) {
      words.push(trimmed);
    }
  }
  return words;
}

/**
 * Whether `needle` appears as a contiguous run within `haystack`.
 *
 * @param {String[]} haystack
 * @param {String[]} needle
 * @returns {Boolean}
 */
function isContiguousSubsequence(haystack, needle) {
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((word, j) => word === haystack[i + j])) {
      return true;
    }
  }
  return false;
}

/**
 * Check whether the visible label is contained in the accessible name once a
 * parenthetical at the start or end of each text node is left out.
 *
 * @param {VirtualNode} virtualNode
 * @param {String} visibleText the visible text, parentheticals included
 * @param {String} name accessible name
 * @param {Object} visibleOptions options for visibleVirtual
 * @returns {Boolean}
 */
function isLabelInNameWithoutEdgeParentheticals(
  virtualNode,
  visibleText,
  name,
  visibleOptions
) {
  // Walking the text again re-counts icon ligature fonts, so only do it when
  // there is a closing bracket to remove.
  if (!/[)\uFF09]/.test(visibleText)) {
    return false;
  }
  const labelText = visibleVirtual(virtualNode, false, false, {
    ...visibleOptions,
    ignoreEdgeParentheticals: true
  });
  if (labelText === visibleText || !curateTokens(labelText).length) {
    return false;
  }
  return isLabelContainedInName(labelText, name);
}

function labelContentNameMismatchEvaluate(node, options, virtualNode) {
  const pixelThreshold = options?.pixelThreshold;
  const occurrenceThreshold =
    options?.occurrenceThreshold ?? options?.occuranceThreshold;
  const accText = accessibleText(node);
  const visibleOptions = {
    ignoreIconLigature: true,
    pixelThreshold,
    occurrenceThreshold,
    excludedDescendantRoleTypesFromLabel:
      options?.excludedDescendantRoleTypesFromLabel
  };
  const visibleText = visibleVirtual(virtualNode, false, false, visibleOptions);

  if (!visibleText) {
    return true;
  }

  if (
    isHumanInterpretable(accText) < 1 ||
    isHumanInterpretable(visibleText) < 1
  ) {
    return undefined;
  }

  if (isLabelContainedInName(visibleText, accText)) {
    return true;
  }

  // A parenthetical starting or ending a text node, such as `(optional)`, may
  // or may not be part of the label. Whether it is depends on context.
  if (
    isLabelInNameWithoutEdgeParentheticals(
      virtualNode,
      visibleText,
      accText,
      visibleOptions
    )
  ) {
    this.data({ messageKey: 'parenthetical' });
    return undefined;
  }

  // Some roles carry value text alongside their label, so their visible text is
  // not expected to be contained in the accessible name.
  const valueTextRoles = options?.valueTextRoles ?? [];
  if (valueTextRoles.includes(getRole(virtualNode))) {
    this.data({ messageKey: 'valueText' });
    return undefined;
  }

  return false;
}

export default labelContentNameMismatchEvaluate;
