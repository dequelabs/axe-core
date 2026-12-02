describe('text.visibleLabelText', () => {
  const queryFixture = axe.testUtils.queryFixture;
  const visibleLabelText = axe.commons.text.visibleLabelText;

  it('joins explicit and implicit labels in document order without duplicates', () => {
    const vNode = queryFixture(
      '<label for="target">First</label><label for="target">Last <input id="target"></label>'
    );
    assert.equal(visibleLabelText(vNode), 'First Last');
  });

  it('does not use a wrapping label associated with a different control', () => {
    const vNode = queryFixture(
      '<label for="other">Other <input id="target"></label><input id="other">'
    );
    assert.equal(visibleLabelText(vNode), '');
  });

  it('ignores hidden labels and hidden label text', () => {
    const vNode = queryFixture(
      '<label for="target" hidden>Secret</label><label for="target">Name <span hidden>secret</span></label><input id="target">'
    );
    assert.equal(visibleLabelText(vNode), 'Name');
  });

  it('resolves labels from form-associated custom element internals', () => {
    const vNode = queryFixture(
      '<label for="target">Name</label><testutils-form-element id="target"></testutils-form-element>'
    );
    assert.equal(visibleLabelText(vNode), 'Name');
  });

  it('ignores a label targeting a non-form-associated custom element', () => {
    const vNode = queryFixture(
      '<label for="target">Name</label><testutils-element id="target" no-role></testutils-element>'
    );
    assert.equal(visibleLabelText(vNode), '');
  });

  it('reads label text slotted into an open shadow tree', () => {
    const vNode = axe.testUtils.queryShadowFixture(
      '<div id="shadow"><span slot="text">Name</span></div>',
      '<label for="target"><slot name="text"></slot></label><input id="target">'
    );
    assert.equal(visibleLabelText(vNode), 'Name');
  });
});
