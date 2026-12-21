describe('dom.getClippedRect', () => {
  const html = axe.testUtils.html;
  const { getClippedRect } = axe.commons.dom;
  const { queryFixture } = axe.testUtils;

  it('returns the bounding rect when nothing clips the node', () => {
    const vNode = queryFixture(
      '<button id="target" style="width: 62px; height: 44px">x</button>'
    );
    assert.deepEqual(
      getClippedRect(vNode),
      vNode.actualNode.getBoundingClientRect()
    );
  });

  it('clips by an overflow hidden ancestor', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden; width: 100px; height: 50px">
        <button
          id="target"
          style="width: 62px; height: 44px; margin-left: 92px"
        >
          x
        </button>
      </div>
    `);
    const rect = getClippedRect(vNode);
    assert.equal(rect.width, 8);
    assert.equal(rect.height, 44);
    assert.equal(rect.left, vNode.actualNode.getBoundingClientRect().left);
  });

  it('clips by an overflow auto ancestor on the scrolling axis', () => {
    const vNode = queryFixture(html`
      <div style="overflow-y: auto; width: 100px; height: 50px">
        <button id="target" style="width: 62px; height: 44px; margin-top: 42px">
          x
        </button>
      </div>
    `);
    const rect = getClippedRect(vNode);
    assert.equal(rect.width, 62);
    assert.equal(rect.height, 8);
  });

  it('returns null when the node is fully clipped', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden; width: 100px; height: 50px">
        <button
          id="target"
          style="width: 62px; height: 44px; margin-left: 150px"
        >
          x
        </button>
      </div>
    `);
    assert.isNull(getClippedRect(vNode));
  });

  it('does not clip an absolute node whose containing block is outside the overflow ancestor', () => {
    const vNode = queryFixture(
      html`
        <div style="position: relative; width: 400px">
          <div style="overflow-x: hidden; margin-inline-end: 52px">
            <div style="display: flex; width: 600px; height: 44px">
              <button
                id="target"
                style="position: absolute; top: 0; right: 4px; width: 44px; height: 44px"
              >
                x
              </button>
            </div>
          </div>
        </div>
      `,
      '#target'
    );
    assert.deepEqual(
      getClippedRect(vNode),
      vNode.actualNode.getBoundingClientRect()
    );
  });

  it('clips an absolute node whose containing block is the overflow ancestor', () => {
    const vNode = queryFixture(html`
      <div
        style="position: relative; overflow: hidden; width: 100px; height: 50px"
      >
        <button
          id="target"
          style="position: absolute; left: 92px; top: 0; width: 62px; height: 44px"
        >
          x
        </button>
      </div>
    `);
    const rect = getClippedRect(vNode);
    assert.equal(rect.width, 8);
    assert.equal(rect.height, 44);
  });

  it('does not clip a fixed node by an overflow ancestor', () => {
    const vNode = queryFixture(html`
      <div style="overflow: hidden; width: 100px; height: 50px">
        <button
          id="target"
          style="position: fixed; left: 92px; top: 0; width: 62px; height: 44px"
        >
          x
        </button>
      </div>
    `);
    assert.deepEqual(
      getClippedRect(vNode),
      vNode.actualNode.getBoundingClientRect()
    );
  });
});
