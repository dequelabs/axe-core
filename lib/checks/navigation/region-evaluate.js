import * as dom from '../../commons/dom';
import { hasChildTextNodes } from '../../commons/dom/has-content-virtual';
import { getRole, getAriaValue } from '../../commons/aria';
import * as standards from '../../commons/standards';
import matches from '../../commons/matches';
import cache from '../../core/base/cache';
import { getNodeFromTree } from '../../core/utils';

const implicitAriaLiveRoles = ['alert', 'log', 'status'];

export default function regionEvaluate(node, options, virtualNode) {
  this.data({
    isIframe: ['iframe', 'frame'].includes(virtualNode.props.nodeName)
  });

  const regionlessNodes = cache.get('regionlessNodes', () =>
    getRegionlessNodes(options)
  );

  return !regionlessNodes.includes(virtualNode);
}

function getRegionlessNodes(options) {
  const regionlessNodes = findRegionlessElms(axe._tree[0], options)
    // Find first parent marked as having region descendant (or body) and
    // return the node right before it as the "outer" element
    .map(vNode => {
      while (
        vNode.parent &&
        !vNode.parent._hasRegionDescendant &&
        vNode.parent.actualNode !== document.body
      ) {
        vNode = vNode.parent;
      }

      return vNode;
    })
    // Remove duplicate containers
    .filter((vNode, index, array) => {
      return array.indexOf(vNode) === index;
    });
  return regionlessNodes;
}

/**
 * Find all visible elements not wrapped inside a landmark or skiplink
 */
function findRegionlessElms(virtualNode, options) {
  const node = virtualNode.actualNode;
  // End recursion if the element is...
  // - a landmark
  // - a skiplink
  // - hidden content
  if (
    getRole(virtualNode) === 'button' ||
    isRegion(virtualNode, options) ||
    ['iframe', 'frame'].includes(virtualNode.props.nodeName) ||
    isRegionSkipLink(node) ||
    !dom.isVisibleToScreenReaders(node)
  ) {
    // Mark each parent node as having region descendant
    let vNode = virtualNode;
    while (vNode) {
      vNode._hasRegionDescendant = true;
      vNode = vNode.parent;
    }
    // iframes are counted as regionless here, but parent tree should treat them as having content
    // after method makes iframes count as regions
    // this means siblings to iframes will fail, not the parent that contains an iframe and other children
    if (['iframe', 'frame'].includes(virtualNode.props.nodeName)) {
      return [virtualNode];
    }
    return [];

    // Return the node is a content element. Ignore any direct text children
    // of body so we don't report body as being outside of a landmark.
    // @see https://github.com/dequelabs/axe-core/issues/2049
  } else if (
    node !== document.body &&
    dom.hasContent(node, /* noRecursion: */ true) &&
    !isShallowlyHidden(virtualNode)
  ) {
    return [virtualNode];

    // Recursively look at all child elements
  } else {
    return virtualNode.children
      .filter(({ actualNode }) => actualNode.nodeType === 1)
      .map(vNode => findRegionlessElms(vNode, options))
      .reduce((a, b) => a.concat(b), []); // flatten the results
  }
}

/**
 * A banner can contain a page link before the skip link. In that case,
 * only exempt a forward link to the main landmark on this page.
 * @param {Element} node
 * @return {Boolean}
 */
function isRegionSkipLink(node) {
  if (dom.isSkipLink(node)) {
    return !!dom.getElementByReference(node, 'href');
  }

  if (
    node.localName !== 'a' ||
    typeof node.href !== 'string' ||
    !node.hash ||
    getRole(node) !== 'link' ||
    node.hasAttribute('download') ||
    node.href.split('#')[0] !== window.location.href.split('#')[0]
  ) {
    return false;
  }

  const context =
    node.getAttribute('target') ??
    cache.get(
      'regionBaseTarget',
      () => document.querySelector('base[target]')?.target ?? ''
    );
  if (context && context.toLowerCase() !== '_self') {
    return false;
  }

  let target;
  try {
    target = document.getElementById(decodeURIComponent(node.hash.slice(1)));
  } catch (error) {
    if (error instanceof URIError) {
      return false;
    }
    throw error;
  }

  const targetNode = getNodeFromTree(target);
  return (
    !!targetNode &&
    getRole(targetNode) === 'main' &&
    dom.isVisibleToScreenReaders(targetNode) &&
    node.compareDocumentPosition(target) === node.DOCUMENT_POSITION_FOLLOWING
  );
}

function isShallowlyHidden(virtualNode) {
  // The element itself is not visible to screen readers, but its descendants might be
  return (
    ['none', 'presentation'].includes(getRole(virtualNode)) &&
    !hasChildTextNodes(virtualNode)
  );
}

// Check if the current element is a landmark
function isRegion(virtualNode, options) {
  const role = getRole(virtualNode);
  const ariaLive = getAriaValue(virtualNode, 'aria-live').value ?? '';
  const landmarkRoles = standards.getAriaRolesByType('landmark');

  // Ignore content inside of aria-live
  if (
    ['assertive', 'polite'].includes(ariaLive) ||
    implicitAriaLiveRoles.includes(role)
  ) {
    return true;
  }

  // Check if the node matches a landmark role
  if (landmarkRoles.includes(role)) {
    return true;
  }

  // Check if node matches an option
  if (options.regionMatcher && matches(virtualNode, options.regionMatcher)) {
    return true;
  }

  return false;
}
