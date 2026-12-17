describe('label-content-name-exact tests', () => {
  const html = axe.testUtils.html;
  const queryFixture = axe.testUtils.queryFixture;
  const queryShadowFixture = axe.testUtils.queryShadowFixture;
  const checkEvaluate = axe.testUtils.getCheckEvaluate(
    'label-content-name-exact'
  );
  const options = undefined;
  const checkContext = new axe.testUtils.MockCheckContext();
  const valueTextOptions = {
    valueTextRoles: [
      'switch',
      'checkbox',
      'radio',
      'menuitemcheckbox',
      'menuitemradio'
    ]
  };

  afterEach(() => {
    checkContext.reset();
  });

  it('returns true when visible text and accessible name (`aria-label`) match (text sanitized)', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="next page &nbsp ">next page</div>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when visible text and accessible name (`aria-label`) match (case insensitive)', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="Next Page">next pAge</div>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when visible text and accessible name (`aria-labelledby`) match', () => {
    const vNode = queryFixture(html`
      <div id="target" role="button" aria-labelledby="yourLabel">
        UNTIL THE VeRy EnD
      </div>
      <div id="yourLabel">uNtIl the very end &nbsp</div>
    `);
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores parenthetical content in visible text', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="search by date">Search by date (YYYY-MM-DD)</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores parenthetical content in accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="download (pdf)">Download</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores nested parentheticals and full-width parentheses', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Save">Save (draft (v2))</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores punctuation and symbols when comparing tokens', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="hola">¿Hola?</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores non-BMP emoji and trademark symbols', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="Acme Widget">Acme Widget<sup aria-hidden="true">™</sup></a>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('ignores transparent text in the visible text', () => {
    const vNode = queryFixture(html`
      <button id="target" aria-label="Save">
        Save<span style="color: transparent">Save</span>
      </button>
    `);
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when visible text consists only of parentheticals', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="download (pdf)">(PDF)</a>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when visible text is empty', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Close"><span style="display:none">Close</span></button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true for exact match inside Shadow DOM', () => {
    const vNode = queryShadowFixture(
      '<div id="shadow"></div>',
      '<button id="target" aria-label="Submit Form">Submit Form</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns false when accessible name has extra trailing words', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Next Page in the list">Next Page</button>'
    );
    assert.isFalse(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns false when accessible name has extra leading words', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Go to Next Page">Next Page</button>'
    );
    assert.isFalse(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns false when accessible name has extra leading and trailing words', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="Open Settings menu">Settings</a>'
    );
    assert.isFalse(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns false for non-exact match inside Shadow DOM', () => {
    const vNode = queryShadowFixture(
      '<div id="shadow"></div>',
      '<button id="target" aria-label="Submit Order Form">Submit</button>'
    );
    assert.isFalse(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns false when aria-labelledby adds extra words beyond visible text', () => {
    const vNode = queryFixture(html`
      <span id="extra">Learn more about</span>
      <button id="target" aria-labelledby="extra target">Pricing</button>
    `);
    assert.isFalse(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when label-content-name-mismatch already fails (unrelated accessible name)', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="OK">Next</div>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when label-content-name-mismatch already fails (partial visible text in accessible name)', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="the full">The full label</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns true when label-content-name-mismatch already fails (non-contiguous words)', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Next great Page">Next Page</button>'
    );
    assert.isTrue(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns undefined when visible text is not human interpretable', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Close">×</button>'
    );
    assert.isUndefined(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns undefined when accessible name is not human interpretable', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="???">Help</button>'
    );
    assert.isUndefined(
      checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
    );
  });

  it('returns undefined with valueText messageKey for valueTextRoles when accessible name has extra words', () => {
    const vNode = queryFixture(
      '<button id="target" role="switch" aria-checked="true" aria-label="Dark mode On">On</button>'
    );
    assert.isUndefined(
      checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      )
    );
    assert.deepEqual(checkContext._data, { messageKey: 'valueText' });
  });

  it('returns true for valueTextRoles when visible text and accessible name match exactly', () => {
    const vNode = queryFixture(
      '<button id="target" role="switch" aria-checked="true" aria-label="Dark mode">Dark mode</button>'
    );
    assert.isTrue(
      checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      )
    );
    assert.isNull(checkContext._data);
  });

  it('returns true for valueTextRoles when label-content-name-mismatch handles the mismatch', () => {
    const vNode = queryFixture(
      '<button id="target" role="switch" aria-checked="true" aria-label="Notifications">On</button>'
    );
    assert.isTrue(
      checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      )
    );
    assert.isNull(checkContext._data);
  });

  it('excludes descendant widget roles when configured in options', () => {
    const vNode = queryFixture(html`
      <ul role="tree">
        <li id="target" role="treeitem" aria-label="Documents">
          <span>Documents</span>
          <ul role="group">
            <li role="treeitem">Reports</li>
          </ul>
        </li>
      </ul>
    `);
    assert.isTrue(
      checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        { excludedDescendantRoleTypesFromLabel: ['widget', 'composite'] },
        vNode
      )
    );
  });
});
