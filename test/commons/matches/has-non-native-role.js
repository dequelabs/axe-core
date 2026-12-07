describe('matches.hasNonNativeRole', () => {
  const hasNonNativeRole = axe.commons.matches.hasNonNativeRole;
  const queryFixture = axe.testUtils.queryFixture;

  it('returns true if non-native role matches', () => {
    const virtualNode = queryFixture(
      '<a href="#" id="target" role="button"></a>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true if non-native role matches array', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="link"></button>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for element without a native role', () => {
    const virtualNode = queryFixture('<div id="target" role="button"></div>');
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns true for custom element with element internals role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target"></testutils-element'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it.skip('returns true if fallback role does not match the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole radio"></button>'
    );
    assert.isTrue(hasNonNativeRole(virtualNode, true));
  });

  it('returns false for implicit role', () => {
    const virtualNode = queryFixture('<ul id="target"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it('returns false if explicit role matches the native role', () => {
    const virtualNode = queryFixture('<ul id="target" role="list"></ul>');
    assert.isFalse(hasNonNativeRole(virtualNode, true));
  });

  it.skip('returns false if fallback role matches the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole button"></button>'
    );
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
