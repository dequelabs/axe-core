describe('matches.hasLabelControl', () => {
  const hasLabelControl = axe.commons.matches.hasLabelControl;
  const { html, queryFixture } = axe.testUtils;

  it('resolves the target even when the control property is overridden', () => {
    const vNode = queryFixture(html`
      <label id="target" for="field"></label>
      <input id="field" />
    `);
    Object.defineProperty(vNode.actualNode, 'control', { value: null });

    assert.isTrue(hasLabelControl(vNode, true));
  });

  it('does not fall back to a descendant or a later duplicate ID', () => {
    const vNode = queryFixture(html`
      <label id="target" for="field"><input /></label>
      <div id="field"></div>
      <input id="field" />
    `);

    assert.isTrue(hasLabelControl(vNode, false));
  });

  it('finds a labelable descendant after a hidden input', () => {
    const vNode = queryFixture(html`
      <label id="target">
        <input type="hidden" />
        <span><output></output></span>
      </label>
    `);

    assert.isTrue(hasLabelControl(vNode, true));
  });

  it('looks up the ID within the root of the label', () => {
    const vNode = queryFixture(html`
      <input id="field" />
      <div>
        <template shadowrootmode="open">
          <label id="target" for="field"></label>
        </template>
      </div>
    `);

    assert.isTrue(hasLabelControl(vNode, false));
  });

  it('matches the entire for attribute as one ID', () => {
    const vNode = queryFixture(html`
      <label id="target" for="first second"></label>
      <input id="first" />
    `);

    assert.isTrue(hasLabelControl(vNode, false));
  });

  it('finds an exact ID containing a space', () => {
    const vNode = queryFixture(html`
      <label id="target" for="first second"></label>
      <input id="first" />
      <input id="first second" />
    `);

    assert.isTrue(hasLabelControl(vNode, true));
  });

  it('includes a control assigned to a slot inside a label', () => {
    const vNode = queryFixture(html`
      <div>
        <template shadowrootmode="open">
          <label id="target"><slot></slot></label>
        </template>
        <input />
      </div>
    `);

    assert.isTrue(hasLabelControl(vNode, true));
  });

  it('ignores a light DOM control outside the flattened tree', () => {
    const vNode = queryFixture(html`
      <label id="target">
        <span>
          <template shadowrootmode="open">No slot</template>
          <input />
        </span>
      </label>
    `);

    assert.isTrue(hasLabelControl(vNode, false));
  });
});
