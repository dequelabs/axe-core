describe('matches.nonNativeRole', () => {
  const nonNativeRole = axe.commons.matches.nonNativeRole;
  const queryFixture = axe.testUtils.queryFixture;

  it('returns true if non-native role matches', () => {
    const virtualNode = queryFixture(
      '<a href="#" id="target" role="button"></a>'
    );
    assert.isTrue(nonNativeRole(virtualNode, 'button'));
  });

  it('returns true if non-native role matches array', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="link"></button>'
    );
    assert.isTrue(nonNativeRole(virtualNode, ['combobox', 'link']));
  });

  it('returns true for element without a native role', () => {
    const virtualNode = queryFixture('<div id="target" role="button"></div>');
    assert.isTrue(nonNativeRole(virtualNode, 'button'));
  });

  it('returns true for custom element with element internals role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target"></testutils-element'
    );
    assert.isTrue(nonNativeRole(virtualNode, 'button'));
  });

  it('returns true for custom element with element internals role and explicit role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target" role="list"></testutils-element'
    );
    assert.isTrue(nonNativeRole(virtualNode, 'list'));
  });

  it.skip('returns true if fallback role does not match the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole radio"></button>'
    );
    assert.isTrue(nonNativeRole(virtualNode, 'radio'));
  });

  it('returns false for implicit role', () => {
    const virtualNode = queryFixture('<ul id="target"></ul>');
    assert.isFalse(nonNativeRole(virtualNode, 'list'));
  });

  it('returns false if explicit role matches the native role', () => {
    const virtualNode = queryFixture('<ul id="target" role="list"></ul>');
    assert.isFalse(nonNativeRole(virtualNode, 'list'));
  });

  it.skip('returns false if fallback role matches the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole button"></button>'
    );
    assert.isFalse(nonNativeRole(virtualNode, 'button'));
  });

  it('works with SerialVirtualNode', () => {
    const serialNode = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: {
        role: 'button'
      }
    });
    assert.isTrue(nonNativeRole(serialNode, 'button'));
  });
});
