describe('forms.isFormAssociated', () => {
  const { isFormAssociated } = axe.commons.forms;
  const { queryFixture } = axe.testUtils;

  it('uses the definition even when internals are unavailable', () => {
    const vNode = queryFixture(
      '<testutils-form-element id="target"></testutils-form-element>'
    );
    vNode.elementInternals = undefined;

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses the definition for a custom element that is not form-associated', () => {
    const vNode = queryFixture(
      '<testutils-element id="target"></testutils-element>'
    );

    assert.isFalse(isFormAssociated(vNode));
  });

  ('customElementRegistry' in Element.prototype ? it : it.skip)(
    'uses a scoped definition when the document has a different definition',
    () => {
      const registry = new CustomElementRegistry();
      registry.define(
        'testutils-element',
        class extends HTMLElement {
          static formAssociated = true;
        }
      );
      const node = document.createElement('testutils-element', {
        customElementRegistry: registry
      });

      assert.isTrue(isFormAssociated(new axe.VirtualNode(node)));
    }
  );

  it('uses serialized labels when no definition is available', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'custom-input' });
    vNode.elementInternals = { labels: [document.createElement('label')] };

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses serialized internals over an unrelated local definition', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'testutils-element' });
    vNode.elementInternals = { labels: [document.createElement('label')] };

    assert.isTrue(isFormAssociated(vNode));
  });

  it('uses a known definition when serialized internals are unavailable', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'testutils-form-element'
    });

    assert.isTrue(isFormAssociated(vNode));
  });

  it('returns false for an undefined element without serialized labels', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'custom-input' });

    assert.isFalse(isFormAssociated(vNode));
  });
});
