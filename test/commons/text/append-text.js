describe('text.appendText', () => {
  const { appendText } = axe._thisWillBeDeletedDoNotUse.commons.text;
  const { queryFixture } = axe.testUtils;

  it('adds a space on both sides of the text of a block element', () => {
    const vNode = queryFixture('<div id="target">bar</div>');
    assert.equal(appendText('foo', 'bar', vNode), 'foo bar ');
  });

  it('does not add a leading space when there is no text yet', () => {
    const vNode = queryFixture('<div id="target">bar</div>');
    assert.equal(appendText('', 'bar', vNode), 'bar ');
  });

  it('does not add a leading space when the text already ends with one', () => {
    const vNode = queryFixture('<div id="target">bar</div>');
    assert.equal(appendText('foo ', 'bar', vNode), 'foo bar ');
  });

  it('does not add spaces when there is no text to append', () => {
    const vNode = queryFixture('<div id="target"></div>');
    assert.equal(appendText('foo', '', vNode), 'foo');
  });

  it('does not read the computed style when there is no text to append', () => {
    const vNode = queryFixture('<div id="target"></div>');
    const spy = sinon.spy(vNode, 'getComputedStylePropertyValue');
    appendText('foo', '', vNode);
    assert.isFalse(spy.called);
  });

  it('adds a space for br and hr elements, which have no text', () => {
    ['br', 'hr'].forEach(nodeName => {
      const vNode = queryFixture(`<${nodeName} id="target" />`);
      assert.equal(appendText('', '', vNode), ' ', nodeName);
    });
  });

  it('appends the text of a text node as is', () => {
    const vNode = queryFixture('<div id="target">bar</div>').children[0];
    assert.equal(appendText('foo', 'bar', vNode), 'foobar');
  });

  describe('with an actual node', () => {
    it('does not add spaces around phrasing elements displayed inline', () => {
      ['inline', 'contents', 'inline-flex'].forEach(display => {
        const vNode = queryFixture(
          `<span id="target" style="display: ${display}">bar</span>`
        );
        assert.equal(appendText('foo', 'bar', vNode), 'foobar', display);
      });
    });

    it('adds spaces around phrasing elements displayed as blocks', () => {
      [
        'block',
        'list-item',
        'table',
        'table-cell',
        'flex',
        'grid',
        'inline-block'
      ].forEach(display => {
        const vNode = queryFixture(
          `<span id="target" style="display: ${display}">bar</span>`
        );
        assert.equal(appendText('foo', 'bar', vNode), 'foo bar ', display);
      });
    });

    it('does not add spaces around non-phrasing elements displayed inline', () => {
      [
        '<div id="target" style="display: inline">bar</div>',
        '<p id="target" style="display: inline">bar</p>',
        '<card-title id="target">bar</card-title>'
      ].forEach(markup => {
        const vNode = queryFixture(markup);
        assert.equal(appendText('foo', 'bar', vNode), 'foobar', markup);
      });
    });

    it('adds spaces around non-phrasing elements displayed contents', () => {
      const vNode = queryFixture(
        '<div id="target" style="display: contents">bar</div>'
      );
      assert.equal(appendText('foo', 'bar', vNode), 'foo bar ');
    });

    it('adds spaces around img elements displayed inline', () => {
      const vNode = queryFixture(
        '<img id="target" alt="bar" style="display: inline" />'
      );
      assert.equal(appendText('foo', 'bar', vNode), 'foo bar ');
    });
  });

  describe('without an actual node', () => {
    it('adds spaces around non-phrasing elements', () => {
      const vNode = new axe.SerialVirtualNode({ nodeName: 'div' });
      assert.equal(appendText('foo', 'bar', vNode), 'foo bar ');
    });

    it('does not add spaces around phrasing elements', () => {
      const vNode = new axe.SerialVirtualNode({ nodeName: 'span' });
      assert.equal(appendText('foo', 'bar', vNode), 'foobar');
    });
  });
});
