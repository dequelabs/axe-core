describe('aria.getActiveDescendants', () => {
  const html = axe.testUtils.html;
  const getActiveDescendants = axe.commons.aria.getActiveDescendants;
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const fixture = document.getElementById('fixture');

  function idPairs() {
    return getActiveDescendants().map(({ owner, activeDescendant }) => [
      owner.props.id,
      activeDescendant.props.id
    ]);
  }

  it('returns an empty array when nothing uses aria-activedescendant', () => {
    fixtureSetup(html`<input id="owner" />`);
    assert.deepEqual(getActiveDescendants(), []);
  });

  it('pairs a valid owner with the active descendant it references', () => {
    fixtureSetup(html`
      <input id="owner" aria-activedescendant="opt1" />
      <div id="opt1">Apple</div>
    `);
    assert.deepEqual(idPairs(), [['owner', 'opt1']]);
  });

  it('ignores owners that are not focusable', () => {
    fixtureSetup(html`
      <div id="owner" aria-activedescendant="opt1"></div>
      <div id="opt1">Apple</div>
    `);
    assert.deepEqual(getActiveDescendants(), []);
  });

  it('ignores owners whose role does not allow aria-activedescendant', () => {
    fixtureSetup(html`
      <button id="owner" aria-activedescendant="opt1">Read more</button>
      <div id="opt1">Apple</div>
    `);
    assert.deepEqual(getActiveDescendants(), []);
  });

  it('includes an owner that references its own content', () => {
    fixtureSetup(html`
      <ul id="owner" role="menu" tabindex="-1" aria-activedescendant="opt1">
        <li id="opt1" role="menuitem">Apple</li>
      </ul>
    `);
    assert.deepEqual(idPairs(), [['owner', 'opt1']]);
  });

  it('ignores owners that reference an element that does not exist', () => {
    fixtureSetup(html` <input id="owner" aria-activedescendant="missing" /> `);
    assert.deepEqual(getActiveDescendants(), []);
  });

  it('ignores an owner that references itself', () => {
    fixtureSetup(html`
      <ul id="owner" role="menu" tabindex="-1" aria-activedescendant="owner">
        <li role="menuitem">Apple</li>
      </ul>
    `);
    assert.deepEqual(getActiveDescendants(), []);
  });

  it('caches the result for the duration of the run', () => {
    fixtureSetup(html`
      <input id="owner" aria-activedescendant="opt1" />
      <div id="opt1">Apple</div>
    `);
    assert.strictEqual(getActiveDescendants(), getActiveDescendants());
  });

  describe('reference resolution', () => {
    it('pairs an owner and active descendant in the same shadow root', () => {
      fixtureSetup(
        html`
          <div>
            <template shadowrootmode="open">
              <input id="owner" aria-activedescendant="opt1" />
              <div id="opt1">Apple</div>
            </template>
          </div>
        `,
        { shadow: true }
      );
      assert.deepEqual(idPairs(), [['owner', 'opt1']]);
    });

    it('does not pair an owner in the light DOM with an ID inside a shadow root', () => {
      fixtureSetup(
        html`
          <input id="owner" aria-activedescendant="opt1" />
          <div>
            <template shadowrootmode="open">
              <div id="opt1">Apple</div>
            </template>
          </div>
        `,
        { shadow: true }
      );
      assert.deepEqual(getActiveDescendants(), []);
    });

    it('does not pair an owner in a shadow root with an ID in the light DOM', () => {
      fixtureSetup(
        html`
          <div id="opt1">Apple</div>
          <div>
            <template shadowrootmode="open">
              <input id="owner" aria-activedescendant="opt1" />
            </template>
          </div>
        `,
        { shadow: true }
      );
      assert.deepEqual(getActiveDescendants(), []);
    });

    it('pairs an owner set through the ariaActiveDescendantElement property', () => {
      fixtureSetup(html`
        <input id="owner" />
        <div id="opt1">Apple</div>
      `);
      fixture.querySelector('#owner').ariaActiveDescendantElement =
        fixture.querySelector('#opt1');
      assert.deepEqual(idPairs(), [['owner', 'opt1']]);
    });

    it('pairs an owner set through ElementInternals', () => {
      fixtureSetup(html`
        <div id="opt1">Apple</div>
        <testutils-element
          id="owner"
          with-role="combobox"
          with-aria-activedescendant="opt1"
          tabindex="0"
        ></testutils-element>
      `);
      assert.deepEqual(idPairs(), [['owner', 'opt1']]);
    });

    it('does not split a single idref value on spaces', () => {
      fixtureSetup(html`
        <input id="owner" aria-activedescendant="opt1 opt2" />
        <div id="opt1">Apple</div>
        <div id="opt2">Banana</div>
      `);
      assert.deepEqual(getActiveDescendants(), []);
    });
  });
});
