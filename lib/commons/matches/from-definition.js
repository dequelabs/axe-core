import attributes from './attributes';
import condition from './condition';
import explicitRole from './explicit-role';
import hasAccessibleName from './has-accessible-name';
import hasAriaValue from './has-aria-value';
import hasChild from './has-child';
import hasLabelControl from './has-label-control';
import hasListParent from './has-list-parent';
import hasNonNativeRole from './has-non-native-role';
import implicitRole from './implicit-role';
import inSectioningContent from './in-sectioning-content';
import isSummaryForDetails from './is-summary-for-details';
import nativeRole from './native-role';
import nodeName from './node-name';
import nonNativeRole from './non-native-role';
import properties from './properties';
import semanticRole from './semantic-role';
import { nodeLookup, matches } from '../../core/utils';

const matchers = {
  attributes,
  condition,
  explicitRole,
  hasAccessibleName,
  hasAriaValue,
  hasChild,
  hasLabelControl,
  hasListParent,
  hasNonNativeRole,
  implicitRole,
  inSectioningContent,
  isSummaryForDetails,
  nativeRole,
  nodeName,
  nonNativeRole,
  properties,
  semanticRole
};

/**
 * Check if a virtual node matches some definition
 *
 * Note: matches.fromDefinition(vNode, definition) can be indirectly used through
 * matches(vNode, definition)
 *
 * Example:
 * ```js
 * matches.fromDefinition(vNode, {
 *   nodeName: ['div', 'span']
 *   attributes: {
 *     'aria-live': 'assertive'
 *   }
 * })
 * ```
 *
 * @deprecated HTMLElement is deprecated, use VirtualNode instead
 *
 * @private
 * @param {HTMLElement|VirtualNode} vNode
 * @param {Object|Array<Object>} definition
 * @returns {Boolean}
 */
function fromDefinition(vNode, definition) {
  vNode = nodeLookup(vNode).vNode;

  if (Array.isArray(definition)) {
    return definition.some(definitionItem =>
      fromDefinition(vNode, definitionItem)
    );
  }
  if (typeof definition === 'string') {
    return matches(vNode, definition);
  }

  return Object.keys(definition).every(matcherName => {
    if (!matchers[matcherName]) {
      throw new Error(`Unknown matcher type "${matcherName}"`);
    }
    // Find the specific matches method to.
    // matches.attributes, matches.nodeName, matches.properties, etc.
    const matchMethod = matchers[matcherName];

    // Find the matcher that goes into the matches method.
    // 'div', /^div$/, (str) => str === 'div', etc.
    const matcher = definition[matcherName];
    return matchMethod(vNode, matcher);
  });
}

export default fromDefinition;
