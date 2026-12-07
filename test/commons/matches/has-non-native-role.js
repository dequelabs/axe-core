describe('matches.hasNonNativeRole', () => {
  const hasNonNativeRole = axe.commons.matches.hasNonNativeRole;
  const queryFixture = axe.testUtils.queryFixture;

  it('returns true if explicit roles does not match implicit one', () => {
    const virtualNode = queryFixture(
      '<a href="#" id="target" role="button"></a>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for invalid explicit role', () => {
    const virtualNode = queryFixture(
      '<a href="#" id="target" role="invalid"></a>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for element without a native role and an explicit one', () => {
    const virtualNode = queryFixture('<div id="target" role="button"></div>');
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for custom element with element internals role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target"></testutils-element'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for fallback roles', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badrole radio"></button>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true if element has multiple explicit roles even if semantic role matches native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="button radio"></button>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true if element has multiple element internal roles even if semantic role matches native role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target" with-role="button list"></testutils-element'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns false for implicit role', () => {
    const virtualNode = queryFixture('<ul id="target"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it('returns false for multiple roles that all match implicit one', () => {
    const virtualNode = queryFixture('<ul id="target" role="list list"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it('returns false for multiple roles that all match implicit one (case insensitive)', () => {
    const virtualNode = queryFixture('<ul id="target" role="list LIST"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it('returns false if explicit role matches the native role', () => {
    const virtualNode = queryFixture('<ul id="target" role="list"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it('works with SerialVirtualNode', () => {
    const serialNode = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: {
        role: 'button'
      }
    });
    assert.isTrue(hasNonNativeRole(serialNode, true));
  });
});
