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

  it('can resolve an ID inside a detached element tree', () => {
    const vNode = queryFixture(html`
      <div>
        <label id="target" for="contact.email"></label>
        <input id="contact.email" />
      </div>
    `);
    vNode.actualNode.parentNode.remove();

    assert.isTrue(hasLabelControl(vNode, true));
  });

  it('ignores a control assigned to a slot inside a label', () => {
    const vNode = queryFixture(html`
      <div>
        <template shadowrootmode="open">
          <label id="target"><slot></slot></label>
        </template>
        <input />
      </div>
    `);

    assert.isTrue(hasLabelControl(vNode, false));
  });

  it('includes a light DOM control even when it has no slot', () => {
    const vNode = queryFixture(html`
      <label id="target">
        <span>
          <template shadowrootmode="open">No slot</template>
          <input />
        </span>
      </label>
    `);

    assert.isTrue(hasLabelControl(vNode, true));
  });
});
