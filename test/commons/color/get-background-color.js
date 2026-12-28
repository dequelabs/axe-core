describe('color.getBackgroundColor', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');

  const shadowSupported = axe.testUtils.shadowSupport.v1;

  /**
   * Assert that two Colors are close-to-equal.
   * @param {axe.commons.color.Color[]} actual
   * @param {axe.commons.color.Color[]} expected
   * @param {number} threshold How much each RGB value may differ by
   * @param {number} alphaThreshold How much the alpha channel may differ by
   */
  function assertColorsClose(
    actual,
    expected,
    threshold = 0.5,
    alphaThreshold = 0.1
  ) {
    assert.closeTo(actual.red, expected.red, threshold, 'red');
    assert.closeTo(actual.green, expected.green, threshold, 'green');
    assert.closeTo(actual.blue, expected.blue, threshold, 'blue');
    assert.closeTo(actual.alpha, expected.alpha, alphaThreshold, 'alpha');
  }

  beforeEach(() => {
    // This normalizes the default mocha behavior of setting a different background
    // based on prefers-color-scheme settings.
    document.body.style.background = '#fff';
    document.documentElement.style.background = 'unset';
  });

  afterEach(() => {
    axe.commons.color.incompleteData.clear();
    axe._tree = undefined;
  });

  it('should return the blended color if it has no background set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div id="target" style="height: 20px; width: 15px;"></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(128, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should return the blended color if it is transparent and positioned', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px; height: 100px; 
      width: 90px; background-color: #000080;"
      >
        <div
          id="pos"
          style="position: absolute; top: 50px; left: 40px; height: 40px; 
      width: 30px; background-color: #800000;"
        ></div>
        <div
          id="parent"
          style="position: absolute; top: 0px; left: 0px; height: 40px; 
      width: 30px; background-color: #ffffff"
        >
          <div
            id="target"
            style="position: absolute; top: 60px; left: 45px; height: 20px; 
      width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const pos = fixture.querySelector('#pos');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, pos]);
  });

  it('should do alpha blending from the back forward', () => {
    fixture.innerHTML = html`
      <div
        id="under"
        style="height: 20px; width: 15px; background-color: #800000;"
      >
        <div
          id="transparent"
          style="height: 20px; width: 15px; background-color: rgba(0, 0, 0, 0);"
        >
          <div
            id="target"
            style="height: 20px; width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const under = fixture.querySelector('#under');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, under]);
  });

  it('should only look at what is underneath original element when blended and positioned', () => {
    fixture.innerHTML = html`
      <div
        style="position: absolute; top: 0px; left: 0px; height: 100px; 
      width: 90px; background-color: #000080;"
      >
        <div
          id="under"
          style="position: absolute; top: 50px; left: 40px; height: 40px; 
      width: 30px; background-color: #800000;"
        ></div>
        <div
          id="pos"
          style="position: absolute; top: 0px; left: 0px; height: 90px; 
      width: 70px; background-color: rgba(0, 0, 0, 0);"
        ></div>
        <div
          id="parent"
          style="position: absolute; top: 0px; left: 0px; height: 40px; 
      width: 30px; background-color: #ffffff"
        >
          <div
            id="target"
            style="position: absolute; top: 60px; left: 45px; height: 20px; 
      width: 15px; background-color: rgba(0, 128, 0, 0.5);"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const under = fixture.querySelector('#under');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, under]);
  });

  it('should return the proper blended color if it has alpha set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: rgba(0, 128, 0, 0.5);"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [target, parent]);
  });

  it('should return the blended color if it has opacity set', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; opacity: 0.5; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(64, 64, 0, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [target, parent]);
  });

  it('should apply opacity after blending', () => {
    fixture.innerHTML = html` <div
      id="parent"
      style="height: 40px; width: 30px; background-color: rgba(128,0,0,1); opacity: 0.8;"
    >
      <div
        id="target"
        style="height: 20px; width: 15px; background-color: rgba(0,255,0,0.5);"
      ></div>
    </div>`;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(102, 153, 51, 1);
    assert.deepEqual(actual, expected);
  });

  it('should apply opacity from an ancestor not in the element stack', () => {
    fixture.innerHTML = html` <div style="opacity: 0.8;">
      <div
        id="parent"
        style="position: absolute; height: 40px; width: 30px; background-color: rgba(128,0,0,1);"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: rgba(0,255,0,0.5);"
        ></div>
      </div>
    </div>`;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(102, 153, 51, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null if containing parent has a background image and is non-opaque', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px;
      background-color: #800000; background-image: url(image.png);"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green; opacity: 0.5;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [target, parent]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should return body color if transparency goes all the way up to document', () => {
    fixture.innerHTML = '<div id="target" style="height: 10px; width: 30px;">';
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null if there is a background image', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: #800000;">
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green; background-image: url(image.png);"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    assert.isNull(actual);
    assert.deepEqual(bgNodes, [target]);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should return null if something non-opaque is obscuring it', () => {
    fixture.innerHTML = html`
      <div style="width:100%; height: 100px; background: #000"></div>
      <div
        id="target"
        style="position: relative; top: -50px; z-index:-1;color:#fff;"
      >
        Hello
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should return null if something non-opaque is obscuring it, scrolled out of view', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow: auto; position: relative;">
        <div
          style="background: rgba(0, 255, 255, 0.7); 
          margin-bottom: -1em; height: 1em; position:relative;"
        ></div>
        <div id="target">foo</div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target')
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should return an actual if something opaque is obscuring it', () => {
    fixture.innerHTML = html`
      <div
        style="width:100%; height: 100px; background: rgba(0, 0, 0, 0.5)"
      ></div>
      <div
        id="target"
        style="position: relative; top: -50px; z-index:-1;color:#fff;"
      >
        Hello
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should return the bgcolor if it is solid', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: red;">
        <div
          id="target"
          style="height: 20px; width: 15px; background-color: green;"
        ></div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 128, 0, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [target]);
  });

  it('should return a bgcolor for a multiline inline element fully covering the background', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div
          style="background-color:rgba(0,0,0,1);position:absolute;width:300px;height:200px;"
        ></div>
        <p style="position: relative;z-index:1;">
          Text oh heyyyy <a href="#" id="target">and here's <br />a link</a>
        </p>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNotNull(actual);
    assert.equal(Math.round(actual.blue), 0);
    assert.equal(Math.round(actual.red), 0);
    assert.equal(Math.round(actual.green), 0);
  });

  it('should return null if a multiline inline element does not fully cover background', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div
          style="background-color:rgba(0,0,0,1);position:absolute;width:300px;height:20px;"
        ></div>
        <p style="position: relative;z-index:1;">
          Text oh heyyyy <a href="#" id="target">and here's <br />a link</a>
        </p>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNull(actual);
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscuring'
    );
  });

  it('should return an actual if an absolutely positioned element does not cover background', () => {
    fixture.innerHTML = html`
      <div style="background-color:black; height:20px; position:relative;">
        <div style="color:#333; position:absolute; top:21px;" id="target">
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    const expected = new axe.commons.color.Color(255, 255, 255);
    assertColorsClose(actual, expected);
  });

  it('should return null if an absolutely positioned element partially obsures background', () => {
    fixture.innerHTML = html`
      <div style="height:40px; position:relative;">
        <div style="background-color:black; height:20px;"></div>
        <div
          style="color:#333; position:absolute; margin-top:-11px;"
          id="target"
        >
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );
    assert.isNull(actual);
    assert.equal(
      axe.commons.color.incompleteData.get('bgColor'),
      'elmPartiallyObscured'
    );
  });

  describe('with an element on top of the target', () => {
    const { getBackgroundColor, incompleteData, Color } = axe.commons.color;

    /**
     * Get the background color of a text with an element on top of it
     * @param {string} overlay HTML of the element
     * @param {string} css Styles for the `.overlay` class
     */
    function getColorBelow(overlay, css = '') {
      axe.testUtils.fixtureSetup(
        html`
          <style>
            .overlay {
              position: absolute;
              inset: 0;
              ${css}
            }
          </style>
          <div style="position: relative; background: #00f; color: #fff">
            <span id="target">Hello</span>
            ${overlay}
          </div>
        `,
        { shadow: true }
      );
      return getBackgroundColor(document.getElementById('target'));
    }

    function assertIgnored(...args) {
      const actual = getColorBelow(...args);
      assert.isNotNull(actual, incompleteData.get('bgColor'));
      assertColorsClose(actual, new Color(0, 0, 255, 1));
    }

    function assertOverlap(...args) {
      assert.isNull(getColorBelow(...args));
      assert.equal(incompleteData.get('bgColor'), 'bgOverlap');
    }

    const emptyOverlays = {
      'an empty element': ['<div class="overlay"></div>'],
      'an element with only whitespace and comments': [
        '<div class="overlay">\n  <!-- comment -->\n</div>'
      ],
      'an empty link': ['<a class="overlay" href="#" aria-hidden="true"></a>'],
      'an undefined custom element': [
        '<my-overlay class="overlay"></my-overlay>'
      ],
      'several empty elements': [
        '<div class="overlay"></div><div class="overlay"></div>'
      ],
      'an element that covers part of the text': [
        '<div class="overlay"></div>',
        'right: auto; width: 10px;'
      ],
      'an outline without a style': [
        '<div class="overlay"></div>',
        'outline: 3px none red;'
      ],
      'a pseudo element with opacity: 0': [
        '<div class="overlay"></div><style>.overlay::before { content: ""; position: absolute; inset: 0; background: red; opacity: 0; }</style>'
      ],
      'a pseudo element with display: none': [
        '<div class="overlay"></div><style>.overlay::after { content: "x"; display: none; }</style>'
      ]
    };
    for (const [name, args] of Object.entries(emptyOverlays)) {
      it(`ignores ${name}`, () => {
        assertIgnored(...args);
      });
    }

    const visibleStyles = {
      'a background color': 'background: rgba(255, 0, 0, 0.1);',
      'a gradient': 'background: linear-gradient(red, blue);',
      'a border': 'border-bottom: 1px solid red;',
      'a border image':
        'border: 0 solid; border-image: linear-gradient(red, blue) 1 / 5px;',
      'an outline': 'outline: 1px dashed red;',
      'a box-shadow': 'box-shadow: inset 0 0 0 99px red;',
      'a filter': 'filter: drop-shadow(0 0 5px red);',
      'a backdrop-filter': 'backdrop-filter: invert(1);',
      'a scrollbar': 'overflow-y: scroll;',
      'a list marker': 'display: list-item; list-style: inside disc;'
    };
    for (const [name, css] of Object.entries(visibleStyles)) {
      it(`returns null for an element with ${name}`, () => {
        assertOverlap('<div class="overlay"></div>', css);
      });
    }

    const visibleElements = {
      'an element with text': '<div class="overlay">x</div>',
      'an element with a child element':
        '<div class="overlay"><span></span></div>',
      'an element with ::before':
        '<div class="overlay"></div><style>.overlay::before { content: "x"; }</style>',
      'an element with ::after':
        '<div class="overlay"></div><style>.overlay::after { content: ""; background: red; }</style>',
      'a canvas': '<canvas class="overlay"></canvas>',
      'an image':
        '<img class="overlay" style="width: 100%; height: 100%" alt="" />',
      'an input':
        '<input class="overlay" style="border: 0; background: none" value="x" />',
      'an SVG': '<svg class="overlay"></svg>',
      'details without a summary': '<details class="overlay"></details>',
      'a dialog':
        '<dialog open class="overlay" style="margin: 0; border: 0; background: none"></dialog>'
    };
    for (const [name, overlay] of Object.entries(visibleElements)) {
      it(`returns null for ${name}`, () => {
        assertOverlap(overlay);
      });
    }

    it('returns null for a custom element with a closed shadow root', () => {
      if (!customElements.get('closed-overlay')) {
        customElements.define(
          'closed-overlay',
          class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: 'closed' }).innerHTML = 'x';
            }
          }
        );
      }
      assertOverlap('<closed-overlay class="overlay"></closed-overlay>');
    });

    it('returns null for an element with content in an open shadow root', () => {
      assertOverlap(
        '<div class="overlay"><template shadowrootmode="open">x</template></div>'
      );
    });
  });

  it('should count a TR as a background element for TD', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <td style="color:#007acc" id="target">Cell content</td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TR as a background element for TH', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <th style="color:#007acc" id="target">Header content</th>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TR as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tr style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a THEAD as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <thead style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </thead>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TBODY as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tbody style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tbody>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should count a TFOOT as a background element for a child element', () => {
    fixture.innerHTML = html`
      <div style="background-color:#007acc;">
        <table style="width:100%">
          <tfoot style="background-color:#f3f3f3; height:40px;" id="parent">
            <td>
              <span style="color:#007acc" id="target">Cell content</span>
            </td>
          </tfoot>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it("should ignore TR elements that don't overlap", () => {
    fixture.innerHTML = html`
      <table style="position:relative; width:100%;">
        <tr
          style="background-color:black; height:10px; width:100%;"
          id="parent"
        >
          <td style="position:absolute; top: 14px;" id="target">Content</td>
        </tr>
      </table>
    `;
    const bgNodes = [];
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
    assert.notEqual(bgNodes, [parent]);
  });

  it('should count an implicit label as a background element', () => {
    fixture.innerHTML = html`
      <label id="target" style="background-color: #000;"
        >My label
        <input type="text" />
      </label>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('handles nested inline elements in the middle of a text', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow:auto; background: cyan">
        <br />
        <b id="target"
          >Text
          <i style="display: inline-block">
            <s><img width="100" height="16" /></s> </i
        ></b>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return null for inline elements with position:absolute', () => {
    fixture.innerHTML = html`
      <div style="height: 1em; overflow:auto; position: relative">
        <br />
        <b id="target">
          <img style="width:100px; height:16px; position:absolute" /> Text
        </b>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgOverlap');
    assert.isNull(actual);
  });

  it('should ignore inline ancestors of non-overlapping elements', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <label style="background-color:black;" id="parent"
          >Label
          <input style="position:absolute; top:20px;" id="target" />
        </label>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
    assert.notEqual(bgNodes, [parent]);
  });

  it('should handle multiple ancestors of the same name', () => {
    fixture.innerHTML = html`
      <div style="background-color: #007acc;">
        <table style="width: 100%;">
          <tr style="background-color: #fff;">
            <td>
              <table style="width:100%">
                <tr style="background-color: #f3f3f3; height:40px;" id="parent">
                  <td style="display: table-cell; color:#007acc" id="target">
                    Cell content
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `;
    const target = fixture.querySelector('#target'),
      parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(243, 243, 243, 1);
    assert.deepEqual(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should use hierarchical DOM traversal if possible', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white;"
      >
        <div
          id="target"
          style="height: 20px; width: 25px; z-index: 25; position:relative;"
        ></div>
      </div>
      <div
        id="shifted"
        style="position: relative; top: -10px; height: 40px; width: 35px; 
       background-color: black; z-index: 15;"
      ></div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should ignore 0-height elements', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
      background-color: white; position: relative; z-index: 5"
      >
        <div float="left" style="height: 0px; background-color: black">
          <div
            id="target"
            style="height: 20px; width: 25px; z-index: 25;"
          ></div>
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('should use visual traversal when needed', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px; width: 25px; z-index: 25;"
        ></div>
        <div
          id="shifted"
          style="position: relative; top: -30px; height: 40px; width: 35px; 
       background-color: black; z-index: 15;"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const shifted = fixture.querySelector('#shifted');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, false);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assert.deepEqual(bgNodes, [shifted]);

    assertColorsClose(actual, expected);
  });

  it('should return null when encountering background images during visual traversal', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px;
      	 width: 25px; z-index: 25; background:rgba(0,125,0,0.5);"
        ></div>
        <div
          id="shifted"
          style="position: absolute; top: 0px; height: 40px; 
          background-image: url(foobar.png);
      	 width: 35px; z-index: 15;"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const outcome = axe.commons.color.getBackgroundColor(
      target,
      bgNodes,
      false
    );
    assert.isNull(outcome);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'bgImage');
  });

  it('should return null when encountering image nodes during visual traversal', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; 
       background-color: white; position: relative; z-index: 5"
      >
        <div
          id="shifted"
          style="position: absolute; top: -10px; height: 40px; 
      	 width: 35px; z-index: 15;"
        >
          <img src="some-img.png" width="35" height="40" />
        </div>
        <div
          id="target"
          style="position: relative; top: 1px; height: 20px;
      	 width: 25px; z-index: 25; background:rgba(0,125,0,0.5);"
        ></div>
      </div>
    `;

    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const outcome = axe.commons.color.getBackgroundColor(
      target,
      bgNodes,
      false
    );
    assert.isNull(outcome);
    assert.equal(axe.commons.color.incompleteData.get('bgColor'), 'imgNode');
  });

  it('returns elements with negative z-index', () => {
    fixture.innerHTML = html`
      <div
        id="sibling"
        style="z-index:-1; position:absolute; width:100%; height:2em; background: #000"
      ></div>
      <div id="target">Some text</div>
    `;

    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assertColorsClose(actual, expected);
  });

  it('returns negative z-index elements when body has a background', () => {
    fixture.innerHTML = html`
      <div
        id="sibling"
        style="z-index:-1; position:absolute; width:100%; height:2em; background: #000"
      ></div>
      <div id="target">Some text</div>
    `;

    document.body.style.background = '#FFF';
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    const expected = new axe.commons.color.Color(0, 0, 0, 1);

    assertColorsClose(actual, expected);
  });

  it('should return null for negative z-index element when html and body have a background', () => {
    fixture.innerHTML = html`
      <div style="width: 200px; height: 200px;"></div>
      <div
        id="target"
        style="z-index:-1; position:absolute; top: 100px; width:100%; height:2em; background: #000"
      ></div>
    `;

    document.documentElement.style.background = '#0F0';
    document.body.style.background = '#FFF';
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(
      document.getElementById('target'),
      []
    );

    assert.isNull(actual);
  });

  it('should return background color for inline elements that do not fit the viewport', () => {
    let body = '';
    for (var i = 0; i < 300; i++) {
      body += 'foo<br />';
    }
    fixture.innerHTML = html`<em>${body}</em>`;
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(fixture, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assertColorsClose(actual, expected);
  });

  it('should return the body bgColor when content does not overlap', () => {
    fixture.innerHTML = html`
      <div style="height: 20px; width: 30px; background-color: red;">
        <div
          id="target"
          style="height:20px; top: 25px; width: 45px; position:absolute;"
        >
          Text
        </div>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return the html canvas inherited from body bgColor when element content does not overlap with body', () => {
    fixture.innerHTML =
      '<div id="target" style="position: relative; top: 2px; height: 10px;">Text</div>';

    // size body element so that target element is positioned outside of background
    const originalHeight = document.body.style.height;
    const originalMargin = document.body.style.margin;
    document.body.style.height = '1px';
    document.body.style.background = '#000';
    document.body.style.margin = 0;

    try {
      axe.testUtils.flatTreeSetup(fixture);
      var target = fixture.querySelector('#target');
      var actual = axe.commons.color.getBackgroundColor(target, []);
      var expected = new axe.commons.color.Color(0, 0, 0, 1);
      assert.deepEqual(actual, expected);
    } finally {
      document.body.style.height = originalHeight;
      document.body.style.margin = originalMargin;
    }
  });

  it('should return the html canvas bgColor when element content does not overlap with body', () => {
    fixture.innerHTML =
      '<div id="target" style="position: relative; top: 2px;">Text</div>';

    // size body element so that target element is positioned outside of background
    const originalHeight = document.body.style.height;
    document.body.style.height = '1px';
    document.body.style.background = '#0f0';
    document.documentElement.style.background = '#f00';

    try {
      axe.testUtils.flatTreeSetup(fixture);
      var target = fixture.querySelector('#target');
      var actual = axe.commons.color.getBackgroundColor(target, []);
      var expected = new axe.commons.color.Color(255, 0, 0, 1);
      assert.deepEqual(actual, expected);
    } finally {
      document.body.style.height = originalHeight;
    }
  });

  it('should apply mix-blend-mode', () => {
    fixture.innerHTML = html`
      <div style="background-color: rgba(255, 255, 255, 1)">
        <div style="background-color: rgba(0, 128, 0, 0.25)">
          <div
            id="target"
            style="background-color: rgba(255, 0, 0, 0.5); mix-blend-mode: exclusion;"
          >
            exclusion1
          </div>
        </div>
      </div>
    `;

    axe.testUtils.flatTreeSetup(fixture);
    const target = fixture.querySelector('#target');
    const actual = axe.commons.color.getBackgroundColor(target, []);

    assert.closeTo(actual.red, 128, 0);
    assert.closeTo(actual.green, 223, 0);
    assert.closeTo(actual.blue, 191, 0);
    assert.closeTo(actual.alpha, 1, 0);
  });

  it('finds colors in shadow boundaries', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML = html`
      <div style="background-color: black;">
        <span id="shadowTarget" style="color: #ccc;">Text</span>
      </div>
    `;
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);

    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<span id="shadowTarget" style="color:#ccc;">Text</span>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, [], false);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('should count an implicit label as a background element inside shadow dom', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div><label id="target" style="background-color:#000;">Text<input type="text"></label></div>';

    const target = shadow.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for absolutely positioned elements across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black; height:20px; position:relative;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div id="shadowTarget" style="color:#333; height:20px; position:absolute; top:20px;">Text</div>';
    axe.testUtils.flatTreeSetup(fixture);

    const target = shadow.querySelector('#shadowTarget');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(255, 255, 255, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds a color for absolutely positioned content when background is in shadow dom', () => {
    fixture.innerHTML = html`
      <div id="elm1" style="width:10em; height:0; position:absolute;"></div>
      <div id="elm2" style="color:green; position:absolute;">Text</div>
    `;

    const elm1 = document.querySelector('#elm1');
    const shadow1 = elm1.attachShadow({ mode: 'open' });
    shadow1.innerHTML =
      '<div style="background:rgba(0,0,0,1); height:10em;"></div>';
    const elm2 = document.querySelector('#elm2');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(elm2, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('finds colors for content rendered across multiple shadow boundaries', () => {
    fixture.innerHTML = html`
      <div style="position:relative;">
        <div id="elm1" style="width:10em;"></div>
        <div id="elm2"></div>
      </div>
    `;

    const elm1 = document.querySelector('#elm1');
    const shadow1 = elm1.attachShadow({ mode: 'open' });
    shadow1.innerHTML =
      '<div style="background:rgba(0,0,0,1); height:10em;"></div>';
    const elm2 = document.querySelector('#elm2');
    const shadow2 = elm2.attachShadow({ mode: 'open' });
    shadow2.innerHTML = html`
      <div
        id="elm3"
        style="background:rgba(255,255,255,0.5);color:green;height:10em;top:0;position:absolute;"
      >
        Text
      </div>
    `;

    const elm3 = shadow2.querySelector('#elm3');
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(elm3, []);
    const expected = new axe.commons.color.Color(128, 128, 128, 1);
    assertColorsClose(actual, expected, 2, 0);
  });

  it('finds colors for multiline elements across shadow boundaries', () => {
    fixture.innerHTML =
      '<div id="container" style="background-color:black; height:40px;"></div>';
    const container = fixture.querySelector('#container');
    const shadow = container.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<div id="shadowTarget" style="color:#333;">Text<br>More text</div>';
    axe.testUtils.flatTreeSetup(fixture);
    const target = shadow.querySelector('#shadowTarget');
    const actual = axe.commons.color.getBackgroundColor(target, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  (shadowSupported ? xit : xit)(
    'returns null for multiline elements not fully covering parents across shadow boundaries',
    () => {
      fixture.innerHTML =
        '<div id="container" style="background-color:black; height:20px;"></div>';
      const container = fixture.querySelector('#container');
      const shadow = container.attachShadow({ mode: 'open' });
      shadow.innerHTML =
        '<div id="shadowTarget" style="color:#333;">Text<br>More text</div>';
      axe.testUtils.flatTreeSetup(fixture);
      const target = shadow.querySelector('#shadowTarget');
      const actual = axe.commons.color.getBackgroundColor(target, []);
      assert.isNull(actual);
    }
  );

  it('returns a color for slotted content', () => {
    fixture.innerHTML = '<div id="container"></div>';
    const div = fixture.querySelector('#container');
    div.innerHTML = '<a href="">Link</a>';
    const shadow = div.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<p style="background-color: #000;"><slot></slot></p>';
    axe.testUtils.flatTreeSetup(fixture);
    const linkElm = div.querySelector('a');
    const actual = axe.commons.color.getBackgroundColor(linkElm, []);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('should return the text-shadow mixed in with the background', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 1em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('ignores thin text-shadows', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #000;"
      >
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 0.05em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);
    const expected = new axe.commons.color.Color(0, 0, 0, 1);
    assert.deepEqual(actual, expected);
  });

  it('filters small shadows, while keeping larger ones', () => {
    fixture.innerHTML = html`
      <div
        id="parent"
        style="height: 40px; width: 30px; background-color: #800000;"
      >
        <div
          id="target"
          style="
    height: 20px; 
    width: 15px; 
    text-shadow: red 0 0 1em, black 1px 1px 0;"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const parent = fixture.querySelector('#parent');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
    assert.deepEqual(bgNodes, [parent]);
  });

  it('ignores text-shadows thinner than shadowOutlineEmMax', () => {
    fixture.innerHTML = html`
      <div style="height: 40px; width: 30px; background-color: #800000;">
        <div
          id="target"
          style="height: 20px; width: 15px; text-shadow: red 0 0 1em, green 0 0 0.5em"
        >
          foo
        </div>
      </div>
    `;
    const target = fixture.querySelector('#target');
    const bgNodes = [];
    axe.testUtils.flatTreeSetup(fixture);
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, 1);

    // is 128 without the shadow
    const expected = new axe.commons.color.Color(145, 0, 0, 1);
    assertColorsClose(actual, expected);
  });

  it('calculates background of a textarea', () => {
    fixture.innerHTML =
      '<textarea id="target" style="background: red">Hello</textarea>';
    const target = fixture.querySelector('#target');
    axe.testUtils.flatTreeSetup(fixture);
    const bgNodes = [];
    const actual = axe.commons.color.getBackgroundColor(target, bgNodes, 1);

    const expected = new axe.commons.color.Color(255, 0, 0, 1);
    assertColorsClose(actual, expected);
  });

  describe('body and document', () => {
    it('returns the body background', () => {
      fixture.innerHTML = '<div id="target">elm</div>';
      document.body.style.background = '#F00';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(255, 0, 0, 1);
      assertColorsClose(actual, expected);
    });

    it('returns the body background even when the body is MUCH larger than the screen', () => {
      fixture.innerHTML = '<div id="target" style="height:20000px;">elm</div>';
      document.body.style.background = '#F00';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(255, 0, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the html background', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.setAttribute('style', 'background: unset');

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      document.body.removeAttribute('style');
      const expected = new axe.commons.color.Color(0, 255, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the html background when body does not cover the element', () => {
      fixture.innerHTML =
        '<div id="target" style="position: absolute; top: 1000px;">elm<input></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = '#00F';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 255, 0, 1);

      assertColorsClose(actual, expected);
    });

    it('returns the body background when body does cover the element', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = '#00F';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 0, 255, 1);

      assertColorsClose(actual, expected);
    });

    it('returns both the html and body background if the body has alpha', () => {
      fixture.innerHTML = '<div id="target"><label>elm<input></label></div>';
      document.documentElement.style.background = '#0F0';
      document.body.style.background = 'rgba(0, 0, 255, 0.5)';

      axe.testUtils.flatTreeSetup(fixture);
      const actual = axe.commons.color.getBackgroundColor(
        document.getElementById('target'),
        []
      );
      const expected = new axe.commons.color.Color(0, 128, 128, 1);

      assertColorsClose(actual, expected);
    });
  });
});
