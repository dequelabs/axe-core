describe('matches.hasListParent', () => {
  const hasListParent = axe.commons.matches.hasListParent;
  const { html, queryFixture } = axe.testUtils;

  it('is true inside a list with an implicit role', () => {
    const vNode = queryFixture(html`
      <ul>
        <li id="target"></li>
      </ul>
    `);

    assert.isTrue(hasListParent(vNode, true));
  });

  it('is true inside an element with role="list"', () => {
    const vNode = queryFixture(html`
      <div role="list"><li id="target"></li></div>
    `);

    assert.isTrue(hasListParent(vNode, true));
  });

  it('is true inside a menu element', () => {
    const vNode = queryFixture(html` <menu><li id="target"></li></menu> `);

    assert.isTrue(hasListParent(vNode, true));
  });

  it('is false inside a list with role="presentation"', () => {
    const vNode = queryFixture(html`
      <ul role="presentation">
        <li id="target"></li>
      </ul>
    `);

    assert.isTrue(hasListParent(vNode, false));
  });

  it('is false inside a list with role="none"', () => {
    const vNode = queryFixture(html`
      <ol role="none">
        <li id="target"></li>
      </ol>
    `);

    assert.isTrue(hasListParent(vNode, false));
  });

  it('is true when a global ARIA attribute overrides role="presentation"', () => {
    const vNode = queryFixture(html`
      <ul role="presentation" aria-label="Slides">
        <li id="target"></li>
      </ul>
    `);

    assert.isTrue(hasListParent(vNode, true));
  });

  it('is false when the parent is not a list', () => {
    const vNode = queryFixture(html` <div><li id="target"></li></div> `);

    assert.isTrue(hasListParent(vNode, false));
  });

  it('is false when the node has no parent', () => {
    const vNode = new axe.SerialVirtualNode({ nodeName: 'li' });

    assert.isTrue(hasListParent(vNode, false));
  });
});
