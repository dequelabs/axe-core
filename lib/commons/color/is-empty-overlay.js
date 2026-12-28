import getOwnBackgroundColor from './get-own-background-color';
import getElementSpec from '../standards/get-element-spec';
import { getNodeFromTree } from '../../core/utils';
import memoize from '../../core/utils/memoize';

const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

// Elements that are not embedded content, but do have a look of their own that
// computed styles don't tell us about
const SELF_PAINTING_NODES = [
  'details',
  'dialog',
  'input',
  'meter',
  'progress',
  'select',
  'textarea'
];

// Browsers return an empty string for properties they don't support
const EMPTY_STYLES = {
  'background-image': ['none'],
  'border-top-width': ['0px'],
  'border-right-width': ['0px'],
  'border-bottom-width': ['0px'],
  'border-left-width': ['0px'],
  'border-image-source': ['none'],
  'box-shadow': ['none'],
  content: ['normal', 'none'],
  filter: ['none'],
  'backdrop-filter': ['none', ''],
  '-webkit-backdrop-filter': ['none', '']
};

/**
 * Check if an element paints nothing, and does not change how the content
 * behind it looks. Such elements are often placed on top of text to increase
 * the area that can be clicked, or to show an effect in another state.
 *
 * Returns false if there is any doubt, since ignoring an element that is
 * visible gives an incorrect color contrast result.
 *
 * @method isEmptyOverlay
 * @memberof axe.commons.color
 * @private
 * @param {Element} elm
 * @return {Boolean}
 */
export default memoize(function isEmptyOverlay(elm) {
  const vNode = getNodeFromTree(elm);
  if (
    !vNode ||
    elm.namespaceURI !== HTML_NAMESPACE ||
    SELF_PAINTING_NODES.includes(vNode.props.nodeName) ||
    getElementSpec(vNode).contentTypes?.includes('embedded') ||
    vNode.hasAttr('popover') ||
    hasContent(vNode) ||
    hasClosedShadowRoot(elm)
  ) {
    return false;
  }

  return (
    hasEmptyStyles(window.getComputedStyle(elm)) &&
    isEmptyPseudoElement(elm, '::before') &&
    isEmptyPseudoElement(elm, '::after')
  );
});

function hasContent({ children }) {
  return children.some(
    ({ props }) => props.nodeType !== 3 || /[^ \t\r\n\f]/.test(props.nodeValue)
  );
}

/**
 * Closed shadow roots can't be accessed. Only defined custom elements are
 * assumed to have one, since other elements rarely do.
 */
function hasClosedShadowRoot(elm) {
  return !elm.shadowRoot && !!window.customElements?.get(elm.localName);
}

function hasEmptyStyles(style) {
  return (
    Object.entries(EMPTY_STYLES).every(([property, values]) =>
      values.includes(style.getPropertyValue(property))
    ) &&
    hasTransparentBackground(style) &&
    !hasOutline(style) &&
    // Can have a marker
    !style.getPropertyValue('display').includes('list-item') &&
    // Always has a scrollbar
    !style.getPropertyValue('overflow').includes('scroll')
  );
}

function hasTransparentBackground(style) {
  try {
    return getOwnBackgroundColor(style).alpha === 0;
  } catch {
    return false; // The color could not be parsed
  }
}

function hasOutline(style) {
  return (
    style.getPropertyValue('outline-style') !== 'none' &&
    style.getPropertyValue('outline-width') !== '0px'
  );
}

function isEmptyPseudoElement(elm, pseudo) {
  const style = window.getComputedStyle(elm, pseudo);
  return (
    ['none', 'normal'].includes(style.getPropertyValue('content')) ||
    style.getPropertyValue('display') === 'none' ||
    style.getPropertyValue('visibility') === 'hidden' ||
    style.getPropertyValue('opacity') === '0'
  );
}
