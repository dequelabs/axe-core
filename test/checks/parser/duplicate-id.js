describe('duplicate-id', () => {
  const html = axe.testUtils.html;
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    checkContext.reset();
  });

  it('should return true if there is only one element with an ID', () => {
    fixtureSetup('<div id="target"></div>');
    const node = document.querySelector('#fixture #target');
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, { id: node.id });
    assert.deepEqual(checkContext._relatedNodes, []);
  });

  it('should include mixedHidden in the duplicate-id-aria fail message', () => {
    assert.equal(
      axe.utils.getCheckMessage('duplicate-id-aria', 'fail', {
        id: 'foo',
        messageKey: 'mixedHidden'
      }),
      'Document has multiple elements referenced with ARIA with the same id attribute: foo. Some of these elements are hidden, but hidden elements still count as duplicates'
    );
  });

  it('should keep the default duplicate-id-aria fail message', () => {
    assert.equal(
      axe.utils.getCheckMessage('duplicate-id-aria', 'fail', { id: 'foo' }),
      'Document has multiple elements referenced with ARIA with the same id attribute: foo'
    );
  });

  it('should return false if there are multiple elements with an ID', () => {
    fixtureSetup('<div id="target"></div><div id="target"></div>');
    const node = document.querySelector('#fixture #target');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, { id: node.id });
    assert.deepEqual(checkContext._relatedNodes, [node.nextSibling]);
  });

  it('should use mixedHidden when some duplicates are hidden', () => {
    fixtureSetup(html`
      <div id="target" hidden>Hello</div>
      <div id="target">Goodbye</div>
    `);
    const node = document.querySelector('#fixture #target');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id-aria')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, {
      id: 'target',
      messageKey: 'mixedHidden'
    });
  });

  it('should not use mixedHidden when all duplicates are visible', () => {
    fixtureSetup(html`
      <div id="target">Hello</div>
      <div id="target">Goodbye</div>
    `);
    const node = document.querySelector('#fixture #target');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id-aria')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, { id: 'target' });
  });

  it('should not use mixedHidden when all duplicates are hidden', () => {
    fixtureSetup(html`
      <div id="target" hidden>Hello</div>
      <div id="target" style="display: none">Goodbye</div>
    `);
    const node = document.querySelector('#fixture #target');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id-aria')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.deepEqual(checkContext._data, { id: 'target' });
  });

  it('should return remove duplicates', () => {
    assert.deepEqual(
      checks['duplicate-id'].after([
        { data: 'a' },
        { data: 'b' },
        { data: 'b' }
      ]),
      [{ data: 'a' }, { data: 'b' }]
    );
  });

  it('should remove duplicates when data is an object with id', () => {
    assert.deepEqual(
      checks['duplicate-id'].after([
        { data: { id: 'a' } },
        { data: { id: 'b', messageKey: 'mixedHidden' } },
        { data: { id: 'b' } }
      ]),
      [{ data: { id: 'a' } }, { data: { id: 'b', messageKey: 'mixedHidden' } }]
    );
  });

  it('should ignore empty ids', () => {
    fixtureSetup(
      '<div data-testelm="1" id=""></div><div data-testelm="2"  id=""></div>'
    );
    const node = document.querySelector('#fixture [data-testelm="1"]');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
  });

  it('should allow overwrote ids', () => {
    fixtureSetup(html`
      <form data-testelm="1" id="target">
        <label
          >mylabel
          <input name="id" />
        </label>
      </form>
    `);
    const node = document.querySelector('#fixture [data-testelm="1"]');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
  });

  it('should find duplicate IDs in the same shadow DOM', () => {
    const fixture = document.getElementById('fixture');
    const div = document.createElement('div');
    div.id = 'host';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span><p id="target">text</p>';
    fixture.innerHTML = '';
    fixture.appendChild(div);
    axe.teardown();
    axe.setup();

    const node = shadow.querySelector('span');
    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 1);
    assert.deepEqual(checkContext._relatedNodes, [shadow.querySelector('p')]);
  });

  it('should ignore duplicate IDs if they are in different document roots', () => {
    const fixture = document.getElementById('fixture');
    const node = document.createElement('div');
    node.id = 'target';
    const shadow = node.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span>';
    fixture.innerHTML = '';
    fixture.appendChild(node);
    axe.teardown();
    axe.setup();

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 0);
  });

  it('should ignore same IDs outside shadow trees', () => {
    const fixture = document.getElementById('fixture');
    const div = document.createElement('div');
    div.id = 'target';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"></span>';
    fixture.innerHTML = '';
    fixture.appendChild(div);
    axe.teardown();
    axe.setup();

    const node = shadow.querySelector('#target');
    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 0);
  });

  it('should compare slotted content with the light DOM', () => {
    const fixture = document.getElementById('fixture');
    const node = document.createElement('div');
    node.id = 'target';
    node.innerHTML = '<p id="target">text</p>';
    const shadow = node.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<span id="target"><slot></slot></span>';
    fixture.innerHTML = '';
    fixture.appendChild(node);
    axe.teardown();
    axe.setup();

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('duplicate-id')
        .call(checkContext, node, undefined, axe.utils.getNodeFromTree(node))
    );
    assert.lengthOf(checkContext._relatedNodes, 1);
    assert.deepEqual(checkContext._relatedNodes, [node.querySelector('p')]);
  });
});
