describe('aria.getActiveDescendants', () => {
  const html = axe.testUtils.html;
  const getActiveDescendants = axe.commons.aria.getActiveDescendants;
  const fixtureSetup = axe.testUtils.fixtureSetup;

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
});
