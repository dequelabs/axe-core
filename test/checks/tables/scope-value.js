describe('scope-value', () => {
  const fixture = document.getElementById('fixture');
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(() => {
    fixture.innerHTML = '';
    checkContext.reset();
  });

  it('should return true if scope is "col"', () => {
    fixture.innerHTML = '<table><tr><td scope="col"></td></tr></table>';
    const node = fixture.querySelector('td');

    assert.isTrue(
      axe.testUtils.getCheckEvaluate('scope-value')(
        node,
        undefined,
        new axe.VirtualNode(node)
      )
    );
  });

  it('should return true if scope is "row"', () => {
    fixture.innerHTML = '<table><tr><td scope="row"></td></tr></table>';
    const node = fixture.querySelector('td');

    assert.isTrue(
      axe.testUtils.getCheckEvaluate('scope-value')(
        node,
        undefined,
        new axe.VirtualNode(node)
      )
    );
  });

  it('should return false otherwise', () => {
    fixture.innerHTML =
      '<table><tr><td scope="hahahahanothx"></td></tr></table>';
    const node = fixture.querySelector('td');

    assert.isFalse(
      axe.testUtils.getCheckEvaluate('scope-value')(
        node,
        undefined,
        new axe.VirtualNode(node)
      )
    );
  });

  for (const scope of ['COL', 'Col', 'ROW', 'Row', 'RowGroup', 'COLGROUP']) {
    it(`should return false and set a messageKey if scope is "${scope}"`, () => {
      fixture.innerHTML = `<table><tr><th scope="${scope}"></th></tr></table>`;
      const node = fixture.querySelector('th');

      assert.isFalse(
        axe.testUtils
          .getCheckEvaluate('scope-value')
          .call(checkContext, node, undefined, new axe.VirtualNode(node))
      );
      assert.deepEqual(checkContext._data, { messageKey: 'notLowercase' });
    });
  }

  it('should not set a messageKey if scope is not a keyword in any case', () => {
    fixture.innerHTML = '<table><tr><th scope="Whatever"></th></tr></table>';
    const node = fixture.querySelector('th');

    assert.isFalse(
      axe.testUtils
        .getCheckEvaluate('scope-value')
        .call(checkContext, node, undefined, new axe.VirtualNode(node))
    );
    assert.isNull(checkContext._data);
  });

  it('should not lowercase scope before comparing it with options.values', () => {
    fixture.innerHTML = '<table><tr><th scope="Custom"></th></tr></table>';
    const node = fixture.querySelector('th');

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('scope-value')
        .call(
          checkContext,
          node,
          { values: ['Custom'] },
          new axe.VirtualNode(node)
        )
    );
  });

  it('should support options.values', () => {
    fixture.innerHTML =
      '<table><tr><td scope="hahahahanothx"></td></tr></table>';
    const node = fixture.querySelector('td');

    assert.isTrue(
      axe.testUtils.getCheckEvaluate('scope-value')(
        node,
        {
          values: ['hahahahanothx']
        },
        new axe.VirtualNode(node)
      )
    );
  });
});
