/**
 * Determine whether a custom element participates in forms.
 * @param {VirtualNode} vNode
 * @returns {Boolean}
 */
export default function isFormAssociated(vNode) {
  const { actualNode, props } = vNode;
  if (!props.nodeName.includes('-')) {
    return false;
  }

  if (!actualNode && vNode.elementInternals) {
    return !!vNode.elementInternals.labels;
  }

  const registry =
    actualNode && 'customElementRegistry' in actualNode
      ? actualNode.customElementRegistry
      : (actualNode?.ownerDocument.defaultView ?? window).customElements;
  return !!registry?.get(props.nodeName)?.formAssociated;
}
