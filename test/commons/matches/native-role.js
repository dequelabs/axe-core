describe('matches.nativeRole', () => {
  const nativeRole = axe.commons.matches.nativeRole;
  const queryFixture = axe.testUtils.queryFixture;

  it('returns true if native role matches', () => {
    const virtualNode = queryFixture('<ul id="target"></ul>');
    assert.isTrue(nativeRole(virtualNode, 'list'));
  });

  it('returns true if native role matches array', () => {
    const virtualNode = queryFixture('<button id="target"></button>');
    assert.isTrue(nativeRole(virtualNode, ['combobox', 'button']));
  });

  it('returns true if explicit role matches the native role', () => {
    const virtualNode = queryFixture('<ul id="target" role="list"></ul>');
    assert.isTrue(nativeRole(virtualNode, 'list'));
  });

  it.skip('returns true if fallback role matches the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole button"></button>'
    );
    assert.isTrue(nativeRole(virtualNode, 'button'));
  });

  it('returns false if implicit role does not match', () => {
    const virtualNode = queryFixture('<button id="target"></button>');
    assert.isFalse(nativeRole(virtualNode, 'list'));
  });

  it('returns false if explicit role does not match the native role', () => {
    const virtualNode = queryFixture(
      '<a href="#" id="target" role="button"></a>'
    );
    assert.isFalse(nativeRole(virtualNode, 'link'));
  });

  it('returns false for element without a native role', () => {
    const virtualNode = queryFixture('<div id="target" role="button"></div>');
    assert.isFalse(nativeRole(virtualNode, 'button'));
  });

  it('returns false for custom element with element internals role', () => {
    const virtualNode = queryFixture(
      '<testutils-element id="target"></testutils-element'
    );
    assert.isFalse(nativeRole(virtualNode, 'button'));
  });

  it.skip('returns false if fallback role does not match the native role', () => {
    const virtualNode = queryFixture(
      '<button id="target" role="badRole radio"></button>'
    );
    assert.isFalse(nativeRole(virtualNode, 'button'));
  });

  it('works with SerialVirtualNode', () => {
    const serialNode = new axe.SerialVirtualNode({
      nodeName: 'button',
      attributes: {
        role: 'button'
      }
    });
    assert.isTrue(nativeRole(serialNode, 'button'));
  });
});
