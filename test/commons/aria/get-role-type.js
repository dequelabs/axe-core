describe('aria.getRoleType', () => {
  const queryFixture = axe.testUtils.queryFixture;
  const getRoleType = axe.commons.aria.getRoleType;

  beforeEach(() => {
    axe._load({});
    axe.configure({
      standards: {
        ariaRoles: {
          cats: {
            type: 'stuff'
          }
        }
      }
    });
  });

  afterEach(() => {
    axe.reset();
  });

  it('should return the type from the lookup table', () => {
    assert.equal(getRoleType('cats'), 'stuff');
  });

  it('should return null if role is not found in the lookup table', () => {
    assert.isNull(getRoleType('dogs'));
  });

  it('should return null when passed null', () => {
    assert.isNull(getRoleType(null));
  });

  it('should return null when passed undefined', () => {
    assert.isNull(getRoleType(undefined));
  });

  it('treats a file input as a widget even without an ARIA role', () => {
    const vNode = queryFixture('<input id="target" type="file">');
    assert.equal(getRoleType(vNode), 'widget');
    assert.equal(getRoleType(vNode.actualNode), 'widget');
  });

  it('does not treat a hidden input as a widget', () => {
    const vNode = queryFixture('<input id="target" type="hidden">');
    assert.isNull(getRoleType(vNode));
  });

  it('uses the explicit role of an input when present', () => {
    const vNode = queryFixture('<input id="target" type="file" role="cats">');
    assert.equal(getRoleType(vNode), 'stuff');
  });

  it('returns the type from the role of a virtual node', () => {
    const vNode = queryFixture('<span id="target" role="cats"></span>');
    assert.equal(getRoleType(vNode), 'stuff');
  });

  it('returns the type from the role of a DOM node', () => {
    const domNode = queryFixture(
      '<span id="target" role="cats"></span>'
    ).actualNode;
    assert.equal(getRoleType(domNode), 'stuff');
  });
});
