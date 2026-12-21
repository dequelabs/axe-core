describe('dom.getOverflowHiddenAncestors', () => {
  const html = axe.testUtils.html;
  const { getOverflowHiddenAncestors } = axe.commons.dom;
  const { queryFixture, flatTreeSetup } = axe.testUtils;

  const origBodyOverflow = document.body.style.overflow;
  const origHtmlOverflow = document.documentElement.style.overflow;

  afterEach(() => {
    document.body.style.overflow = origBodyOverflow;
    document.documentElement.style.overflow = origHtmlOverflow;
  });

  function ids(vNodes) {
    return vNodes.map(vNode => vNode.props.id);
  }

  function nodeNames(vNodes) {
    return vNodes.map(vNode => vNode.props.nodeName);
  }

  it('returns parent node', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden">
        <div id="target"></div>
      </div>
    `);

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode.parent]);
  });

  it('returns ancestor node', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden">
        <div>
          <div id="target"></div>
        </div>
      </div>
    `);

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode.parent.parent]);
  });

  it('returns itself', () => {
    const vNode = queryFixture(
      html`<div id="target" style="overflow: hidden"></div>`
    );

    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(actual, [vNode]);
  });

  it('returns all nodes with overflow:hidden', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: hidden">
        <div>
          <div>
            <div id="2" style="overflow: hidden">
              <div id="target" style="overflow: hidden"></div>
            </div>
          </div>
        </div>
      </div>
    `);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(ids(actual), ['target', '2', '1']);
  });

  it('ignores other overflow types', () => {
    const vNode = queryFixture(html`
      <div id="1" style="overflow: visible">
        <div>
          <div>
            <div id="2" style="overflow: hidden">
              <div id="target" style="overflow: auto"></div>
            </div>
          </div>
        </div>
      </div>
    `);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(ids(actual), ['2']);
  });

  it('ignores body with overflow: hidden when html has overflow: visible', () => {
    document.body.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    assert.deepEqual(nodeNames(getOverflowHiddenAncestors(vNode)), []);
  });

  it('ignores body itself with overflow: hidden when tree is rooted at body', () => {
    document.body.style.overflow = 'hidden';
    flatTreeSetup(document.body);
    const vNode = axe.utils.getNodeFromTree(document.body);
    assert.deepEqual(nodeNames(getOverflowHiddenAncestors(vNode)), []);
  });

  it('ignores html with overflow: hidden', () => {
    document.documentElement.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    assert.deepEqual(nodeNames(getOverflowHiddenAncestors(vNode)), []);
  });

  it('returns body with overflow: hidden when html has non-visible overflow', () => {
    document.documentElement.style.overflow = 'auto';
    document.body.style.overflow = 'hidden';
    const vNode = queryFixture(html`<div id="target"></div>`);
    const actual = getOverflowHiddenAncestors(vNode);
    assert.deepEqual(nodeNames(actual), ['body']);
    assert.strictEqual(actual[0], axe.utils.getNodeFromTree(document.body));
  });
});
