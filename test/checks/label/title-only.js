describe('title-only', () => {
  const checkSetup = axe.testUtils.checkSetup;
  const html = axe.testUtils.html;
  const checkEvaluate = axe.testUtils.getCheckEvaluate('title-only');
  const fixture = document.getElementById('fixture');

  afterEach(() => {
    fixture.innerHTML = '';
    axe._tree = undefined;
  });

  it('should return true if an element only has a title', () => {
    const node = document.createElement('input');
    node.type = 'text';
    node.title = 'Duplicate';

    fixture.appendChild(node);

    axe.testUtils.flatTreeSetup(fixture);

    assert.isTrue(
      axe.testUtils.getCheckEvaluate('title-only')(
        node,
        undefined,
        axe.utils.getNodeFromTree(node)
      )
    );
    node.setAttribute('aria-label', 'woop');
    assert.isFalse(
      axe.testUtils.getCheckEvaluate('title-only')(
        node,
        undefined,
        axe.utils.getNodeFromTree(node)
      )
    );
  });

  it('should return true if an element only has aria-describedby', () => {
    const node = document.createElement('input');
    node.type = 'text';
    node.setAttribute('aria-describedby', 'dby');
    const dby = document.createElement('div');
    dby.id = 'dby';
    dby.innerHTML = 'woop';

    fixture.appendChild(node);
    fixture.appendChild(dby);

    axe.testUtils.flatTreeSetup(fixture);

    assert.isTrue(
      axe.testUtils.getCheckEvaluate('title-only')(
        node,
        undefined,
        axe.utils.getNodeFromTree(node)
      )
    );
    node.setAttribute('aria-label', 'woop');
    assert.isFalse(
      axe.testUtils.getCheckEvaluate('title-only')(
        node,
        undefined,
        axe.utils.getNodeFromTree(node)
      )
    );
  });

  it('should return false if aria-describedby is empty and there is no title or label', () => {
    const node = document.createElement('input');
    node.type = 'text';
    node.setAttribute('aria-describedby', '');

    fixture.appendChild(node);

    axe.testUtils.flatTreeSetup(fixture);

    assert.isFalse(
      checkEvaluate(node, undefined, axe.utils.getNodeFromTree(node))
    );
  });

  it('reports a missing label accurately for title and aria-describedby', async () => {
    fixture.innerHTML = html`
      <input id="title-only" title="Name" />
      <input id="description-only" aria-describedby="description" />
      <span id="description">Description</span>
    `;

    const { violations } = await axe.run(fixture, {
      runOnly: ['label-title-only']
    });
    assert.lengthOf(violations, 1);
    assert.sameMembers(
      violations[0].nodes.map(node => node.target[0]),
      ['#title-only', '#description-only']
    );
    for (const node of violations[0].nodes) {
      assert.include(
        node.failureSummary,
        'Form element uses only title or aria-describedby instead of a label'
      );
    }
  });

  describe('ElementInternals', () => {
    it('should return true if an element only has elementInternals aria-describedby', () => {
      const params = checkSetup(html`
        <div id="dby">description</div>
        <testutils-element
          id="target"
          with-aria-describedby="dby"
        ></testutils-element>
      `);
      assert.isTrue(checkEvaluate.apply(null, params));
    });
  });
});
