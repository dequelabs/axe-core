describe('aria-allowed-role virtual-rule', () => {
  afterEach(() => {
    axe.reset();
  });

  it('should pass for allowed role', () => {
    const results = axe.runVirtualRule('aria-allowed-role', {
      nodeName: 'div',
      attributes: {
        role: 'checkbox',
        'aria-checked': true
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for unallowed role', () => {
    const results = axe.runVirtualRule('aria-allowed-role', {
      nodeName: 'dd',
      attributes: {
        role: 'link'
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });

  it('throws when an explicit label target cannot be resolved', () => {
    const label = new axe.SerialVirtualNode({
      nodeName: 'label',
      attributes: { for: 'field', role: 'button' }
    });

    assert.throws(() => {
      axe.runVirtualRule('aria-allowed-role', label, { debug: true });
    }, 'Cannot resolve explicit label reference for non-DOM nodes');
  });

  it('fails a disallowed role on a label with a serialized button', () => {
    const label = new axe.SerialVirtualNode({
      nodeName: 'label',
      attributes: { role: 'link' }
    });
    const button = new axe.SerialVirtualNode({ nodeName: 'button' });
    label.children = [button];
    button.parent = label;

    const results = axe.runVirtualRule('aria-allowed-role', label);

    assert.lengthOf(results.violations, 1);
  });

  it('should pass for element with ignored option', () => {
    axe.configure({
      checks: [
        {
          id: 'aria-allowed-role',
          options: {
            ignoredTags: ['dd']
          }
        }
      ]
    });

    const results = axe.runVirtualRule('aria-allowed-role', {
      nodeName: 'dd',
      attributes: {
        role: 'link'
      }
    });

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should incomplete for hidden element', () => {
    const results = axe.runVirtualRule('aria-allowed-role', {
      nodeName: 'dd',
      attributes: {
        'aria-hidden': true,
        role: 'link'
      }
    });

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 1);
  });

  it('should incomplete for hidden element parent', () => {
    const vNode = new axe.SerialVirtualNode({
      nodeName: 'dd',
      attributes: {
        role: 'link'
      }
    });
    const parent = new axe.SerialVirtualNode({
      nodeName: 'div',
      attributes: {
        'aria-hidden': true
      }
    });
    parent.children = [vNode];
    vNode.parent = parent;

    const results = axe.runVirtualRule('aria-allowed-role', vNode);

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 1);
  });

  it('should pass for any role on li when the parent is not a list', () => {
    const ul = new axe.SerialVirtualNode({
      nodeName: 'ul',
      attributes: { role: 'presentation' }
    });
    const li = new axe.SerialVirtualNode({
      nodeName: 'li',
      attributes: { role: 'tabpanel' }
    });
    ul.children = [li];
    li.parent = ul;

    const results = axe.runVirtualRule('aria-allowed-role', li);

    assert.lengthOf(results.passes, 1);
    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
  });

  it('should fail for an unallowed role on li inside a list', () => {
    const ul = new axe.SerialVirtualNode({ nodeName: 'ul' });
    const li = new axe.SerialVirtualNode({
      nodeName: 'li',
      attributes: { role: 'tabpanel' }
    });
    ul.children = [li];
    li.parent = ul;

    const results = axe.runVirtualRule('aria-allowed-role', li);

    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.incomplete, 0);
  });
});
