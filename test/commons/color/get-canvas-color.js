describe('color.getCanvasColor', () => {
  const { getCanvasColor, Color } = axe.commons.color;
  const html = document.documentElement;
  const fixture = document.getElementById('fixture');

  // each browser has its own color for a dark canvas
  function getExpectedColor(colorScheme) {
    fixture.innerHTML = `<div style="color-scheme: ${colorScheme}; background: Canvas"></div>`;
    const { backgroundColor } = getComputedStyle(fixture.firstElementChild);
    return new Color().parseString(backgroundColor).toHexString();
  }

  beforeEach(() => {
    axe._cache.clear();
  });

  afterEach(() => {
    html.style.colorScheme = '';
    html.style.transition = '';
    delete html.animate;
    axe._cache.clear();
  });

  it('returns white with a light color scheme', () => {
    html.style.colorScheme = 'light';
    assert.equal(getCanvasColor().toHexString(), '#ffffff');
  });

  it('returns the color of the browser with a dark color scheme', () => {
    const expected = getExpectedColor('dark');
    assert.notEqual(expected, '#ffffff');

    html.style.colorScheme = 'dark';
    assert.equal(getCanvasColor().toHexString(), expected);
  });

  it('uses the color scheme of the html element instead of the body', () => {
    html.style.colorScheme = 'light';
    document.body.style.colorScheme = 'dark';
    const canvasColor = getCanvasColor().toHexString();
    document.body.style.colorScheme = '';

    assert.equal(canvasColor, '#ffffff');
  });

  it('is not affected by transitions', () => {
    const expected = getExpectedColor('dark');
    html.style.colorScheme = 'dark';
    html.style.transition = 'all 5s';
    assert.equal(getCanvasColor().toHexString(), expected);
  });

  it('returns a new color each time', () => {
    html.style.colorScheme = 'light';
    getCanvasColor().red = 1;
    assert.equal(getCanvasColor().toHexString(), '#ffffff');
  });

  it('does not change the DOM or leave an animation behind', () => {
    const observer = new MutationObserver(() => {});
    observer.observe(document, {
      attributes: true,
      childList: true,
      subtree: true
    });
    getCanvasColor();
    const mutations = observer.takeRecords();
    observer.disconnect();

    assert.isEmpty(mutations);
    assert.isEmpty(html.getAnimations());
  });

  it('returns white if animations are not supported', () => {
    html.style.colorScheme = 'dark';
    html.animate = undefined;
    assert.equal(getCanvasColor().toHexString(), '#ffffff');
  });
});
