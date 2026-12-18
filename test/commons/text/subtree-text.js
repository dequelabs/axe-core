describe('text.subtreeText', () => {
  const fixtureSetup = axe.testUtils.fixtureSetup;
  const subtreeText = axe.commons.text.subtreeText;

  it('concatinated the accessible name for child elements', () => {
    fixtureSetup('<span>foo</span> <span>bar</span> <span>baz</span>');
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(
      axe.commons.text.sanitize(subtreeText(fixture)),
      'foo bar baz'
    );
  });

  it('uses generated text when a button has no text children', () => {
    const button = axe.testUtils.queryFixture(`
      <style>
        #target::before { content: "Open " }
        #target::after { content: "settings" }
      </style>
      <button id="target"></button>
    `);

    assert.equal(subtreeText(button), 'Open settings');
    assert.equal(
      axe.commons.text.accessibleTextVirtual(button),
      'Open settings'
    );
  });

  it('ignores generated text that is not displayed', () => {
    const button = axe.testUtils.queryFixture(`
      <style>
        #target::before { display: none; content: "Hidden" }
        #target::after { visibility: hidden; content: "Hidden" }
      </style>
      <button id="target"></button>
    `);

    assert.equal(subtreeText(button), '');
  });

  it('returns `` when the element is not named from contents', () => {
    fixtureSetup('<main>foo bar baz</main>');
    const main = axe.commons.dom.queryDom(axe._tree, 'main')[0];
    assert.equal(subtreeText(main), '');
  });

  it('adds spacing around "block-like" elements', () => {
    fixtureSetup(
      `<div>foo</div>` +
        `<h1>bar</h1>` +
        `<p>baz</p>` +
        `<blockquote>fizz</blockquote>` +
        `<pre>buzz</pre>`
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar baz fizz buzz ');
  });

  it('does not add spacing around "inline-like" elements', () => {
    fixtureSetup(`<a>foo</a><b>bar</b><i>baz</i><s>fizz</s><u>buzz</u>`);
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobarbazfizzbuzz');
  });

  it('adds spacing around phrasing elements displayed as blocks', () => {
    fixtureSetup(
      '<span style="display: block">foo</span>' +
        '<b style="display: list-item">bar</b>' +
        '<i style="display: table-cell">baz</i>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar baz ');
  });

  it('adds spacing around the items of a flex column', () => {
    fixtureSetup(
      '<button style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></button>'
    );
    const button = axe.commons.dom.queryDom(axe._tree, 'button')[0];
    assert.equal(subtreeText(button), 'Keyboard Requires vision ');
  });

  it('adds spacing around phrasing elements displayed inline-block', () => {
    fixtureSetup(
      '<span style="display: inline-block">foo</span>' +
        '<span style="display: inline-block">bar</span>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foo bar ');
  });

  it('does not add spacing around phrasing elements displayed inline-flex', () => {
    fixtureSetup(
      '<span style="display: inline-flex">foo</span>' +
        '<span style="display: inline-flex">bar</span>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobar');
  });

  it('does not add spacing around non-phrasing elements displayed inline', () => {
    fixtureSetup(
      '<div style="display: inline">foo</div>' +
        '<div style="display: inline">bar</div>'
    );
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(subtreeText(fixture), 'foobar');
  });

  it('adds spacing around br and hr elements', () => {
    fixtureSetup('foo<br>bar<hr>baz');
    const fixture = axe.commons.dom.queryDom(axe._tree, '#fixture')[0];
    assert.equal(
      axe.commons.text.sanitize(subtreeText(fixture)),
      'foo bar baz'
    );
  });

  it('returns `` for embedded content', () => {
    const fixture = fixtureSetup(
      `<video>foo</video>` +
        `<audio>foo</audio>` +
        `<canvas>foo</canvas>` +
        `<iframe>foo</iframe>` +
        `<svg>foo</svg>`
    );
    const children = fixture.children;
    assert.lengthOf(children, 5);
    children.forEach(embeddedContent => {
      assert.equal(subtreeText(embeddedContent), '');
    });
  });

  describe('name from author', () => {
    it('returns `` with default context', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = {};
      assert.equal(subtreeText(div, context), '');
    });

    it('returns content with { inLabelledByContext: true }', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = { inLabelledByContext: true };
      assert.equal(subtreeText(div, context), 'foo');
    });

    it('returns content with { subtreeDescendant: true }', () => {
      fixtureSetup('<main>foo</main>');
      const div = axe.commons.dom.queryDom(axe._tree, 'main')[0];
      const context = { subtreeDescendant: true };
      assert.equal(subtreeText(div, context), 'foo');
    });

    it('returns `` for roles that have a value, even with inLabelledByContext and subtreeDescendant', () => {
      fixtureSetup('<select><option>foo</option</select>');
      const div = axe.commons.dom.queryDom(axe._tree, 'select')[0];
      const context = { inLabelledByContext: true, subtreeDescendant: true };
      assert.equal(subtreeText(div, context), '');
    });
  });

  describe('context.processed', () => {
    beforeEach(() => {
      fixtureSetup('<h1>foo</h1>');
    });

    it('appends the element to context.processed to prevent duplication', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const text = h1.children[0];
      const context = { processed: [] };
      subtreeText(h1, context);
      assert.deepEqual(context.processed, [h1, text]);
    });

    it('sets context.processed when it is undefined', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const text = h1.children[0];
      const emptyContext = {};
      subtreeText(h1, emptyContext);
      assert.deepEqual(emptyContext.processed, [h1, text]);
    });

    it('returns `` when the element is in the `processed` array', () => {
      const h1 = axe.commons.dom.queryDom(axe._tree, 'h1')[0];
      const context = {
        processed: [h1]
      };
      assert.equal(subtreeText(h1, context), '');
    });
  });
});
