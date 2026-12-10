describe('text.visible', () => {
  const html = axe.testUtils.html;

  const fixture = document.getElementById('fixture');
  const visibleVirtual = axe.commons.text.visibleVirtual;
  const fontApiSupport = !!document.fonts;

  before(done => {
    if (!fontApiSupport) {
      done();
      return;
    }
    const materialFont = new FontFace(
      'Material Icons',
      'url(https://fonts.gstatic.com/s/materialicons/v48/flUhRq6tzZclQEJ-Vdg-IuiaDsNcIhQ8tQ.woff2)'
    );
    materialFont.load().then(() => {
      document.fonts.add(materialFont);
      done();
    });
  });

  afterEach(() => {
    document.getElementById('fixture').innerHTML = '';
  });

  describe('non-screen-reader', () => {
    it('should not return elements with visibility: hidden', () => {
      fixture.innerHTML = 'Hello<span style="visibility: hidden;">Hi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    ['transparent', 'rgba(0, 0, 0, 0)', 'rgb(0 0 0 / 0%)'].forEach(color => {
      it(`should exclude text with color: ${color}`, () => {
        fixture.innerHTML = `Hello<span style="color: ${color}">Hi</span>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello');
      });
    });

    it('should include descendants that override transparent color', () => {
      fixture.innerHTML = html`
        <span style="color: transparent"
          >Hidden<span>Inherited</span
          ><span style="color: black">Visible</span></span
        >
      `;
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Visible');
    });

    it('should include partially transparent text', () => {
      fixture.innerHTML =
        '<span style="color: rgba(0, 0, 0, 0.5)">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include transparent text painted by a shadow', () => {
      fixture.innerHTML =
        '<span style="color: transparent; text-shadow: 0 0 0 black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include transparent text with a visible fill', () => {
      fixture.innerHTML =
        '<span style="color: transparent; -webkit-text-fill-color: black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include transparent text painted by a stroke', () => {
      fixture.innerHTML =
        '<span style="color: transparent; -webkit-text-stroke: 1px black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should exclude text with a transparent fill', () => {
      fixture.innerHTML =
        '<span style="color: black; -webkit-text-fill-color: transparent">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), '');
    });

    it('should exclude text with transparent shadows and stroke', () => {
      fixture.innerHTML =
        '<span style="color: transparent; text-shadow: 0 0 0 transparent; -webkit-text-stroke: 1px transparent">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), '');
    });

    it('should include transparent text with an offset shadow', () => {
      fixture.innerHTML =
        '<span style="color: transparent; text-shadow: 2px 2px 0 black">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should include text painted by a clipped background', () => {
      fixture.innerHTML =
        '<span style="color: transparent; background: linear-gradient(black, blue); background-clip: text">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    ['', 'background-color: transparent;'].forEach(background => {
      it(`should exclude clipped text without background paint: ${background || 'none'}`, () => {
        fixture.innerHTML = `<span style="color: transparent; background-clip: text; ${background}">Hello</span>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), '');
      });
    });

    it('should include text painted by a clipped background color', () => {
      fixture.innerHTML =
        '<span style="color: transparent; background-color: black; background-clip: text">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    ['text-shadow: 0 0 0 black', '-webkit-text-stroke: 1px black'].forEach(
      paint => {
        it(`should include clipped text painted by ${paint}`, () => {
          fixture.innerHTML = `<span style="color: transparent; background-clip: text; ${paint}">Hello</span>`;
          const tree = axe.utils.getFlattenedTree(fixture);
          assert.equal(visibleVirtual(tree[0]), 'Hello');
        });
      }
    );

    it('should include SVG text painted by its fill', () => {
      fixture.innerHTML = html`
        <svg width="200" height="40">
          <text x="0" y="20" style="color: transparent; fill: black">
            Hello
          </text>
        </svg>
      `;
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should handle implicitly recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'HelloHi');
    });

    it('should handle explicitly recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], null, false), 'HelloHi');
    });

    it('should handle non-recursive calls', () => {
      fixture.innerHTML = 'Hello<span><span>Hi</span></span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], null, true), 'Hello');
    });

    it('should know how visibility works', () => {
      fixture.innerHTML = html`
        Hello
        <span style="visibility: hidden;">
          <span style="visibility: visible;">Hi</span>
        </span>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should not return elements with display: none', () => {
      fixture.innerHTML =
        'Hello<span style="display: none;"><span>Hi</span></span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should trim the result', () => {
      fixture.innerHTML =
        '   &nbsp;\u00A0    Hello  &nbsp;\r\n   Hi     \n \n &nbsp; \n   ';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should ignore script and style tags', () => {
      fixture.innerHTML = html`
        <script>
          // hello
        </script>
        <style>
          /*hello */
        </style>
        Hello
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should not take into account position of parents', () => {
      fixture.innerHTML = html`
        <div style="position: absolute; top: -9999px;">
          <div style="position: absolute; top: 10000px;">Hello</div>
        </div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello');
    });

    it('should correctly handle slotted elements', () => {
      function createContentSlotted() {
        const group = document.createElement('div');
        group.innerHTML = '<div id="target">Stuff<slot></slot></div>';
        return group;
      }
      function makeShadowTree(node) {
        const root = node.attachShadow({ mode: 'open' });
        const div = document.createElement('div');
        root.appendChild(div);
        div.appendChild(createContentSlotted());
      }
      fixture.innerHTML = '<div><a>hello</a></div>';
      makeShadowTree(fixture.firstChild);
      const tree = axe.utils.getFlattenedTree(fixture.firstChild);
      assert.equal(visibleVirtual(tree[0]), 'Stuffhello');
    });

    it('should treat <br> elements as a space', () => {
      fixture.innerHTML = '<button>button<br>label</button>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'button label');
    });

    it('should keep a whitespace-only element as a word separator', () => {
      fixture.innerHTML =
        '<a><span>Download</span><span> </span><span>specification</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Download specification');
    });

    ['color', '-webkit-text-fill-color'].forEach(property => {
      it(`should keep a word separator with transparent ${property}`, () => {
        fixture.innerHTML = `<span>Hello</span><span style="${property}: transparent"> </span><span>world</span>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Hello world');
      });
    });

    ['display: none', 'visibility: hidden'].forEach(style => {
      it(`should exclude a transparent word separator with ${style}`, () => {
        fixture.innerHTML = `<span>Hello</span><span style="color: transparent; ${style}"> </span><span>world</span>`;
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(visibleVirtual(tree[0]), 'Helloworld');
      });
    });

    it('should keep whitespace at the edge of a child element', () => {
      fixture.innerHTML = '<a><span>Hello </span><span>world</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello world');
    });

    it('should collapse whitespace between elements', () => {
      fixture.innerHTML =
        '<span>Hello   &nbsp;\u00A0</span><span>  &nbsp;\r\n   </span>' +
        '<span>     \n \n &nbsp; \nHi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Hello Hi');
    });

    it('should separate the text of adjacent block elements', () => {
      fixture.innerHTML = '<a><p>Product</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of a block element from inline text', () => {
      fixture.innerHTML = '<a><span>Product</span><div>Details</div>Page</a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details Page');
    });

    it('should separate the text of nested block elements', () => {
      fixture.innerHTML =
        '<a><div><h3>Product</h3></div><span><p>Details</p></span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of list items and table cells', () => {
      fixture.innerHTML =
        '<ul><li>Product</li><li>Details</li></ul>' +
        '<table><tr><td>Product</td><td>Details</td></tr></table>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details Product Details');
    });

    it('should not separate the text of phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><span style="display: inline">A</span>' +
        '<span style="display: contents">C</span>' +
        '<span style="display: inline-flex">T</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ACT');
    });

    it('should not separate the text of non-phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><div style="display: inline">A</div>' +
        '<div style="display: inline">C</div>' +
        '<div style="display: inline">T</div></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ACT');
    });

    it('should separate the text of phrasing elements displayed inline-block', () => {
      fixture.innerHTML =
        '<a><span style="display: inline-block">Product</span>' +
        '<span style="display: inline-block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should treat <hr> elements as a space', () => {
      fixture.innerHTML = '<a>Product<hr>Details</a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of phrasing elements displayed as blocks', () => {
      fixture.innerHTML =
        '<a><span style="display: block">Product</span>' +
        '<span style="display: block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of flex items in a column', () => {
      fixture.innerHTML =
        '<a style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Keyboard Requires vision');
    });

    it('should not separate text around a block element with no visible text', () => {
      fixture.innerHTML =
        '<a><span>Product</span><div></div>' +
        '<div style="display: none">Hidden</div><span>Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'ProductDetails');
    });

    it('should separate the text of block elements with hidden siblings', () => {
      fixture.innerHTML =
        '<a><p>Product</p><p style="visibility: hidden">Hidden</p>' +
        '<p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0]), 'Product Details');
    });

    it('should separate the text of block elements in shadow DOM', () => {
      const vNode = axe.testUtils.queryShadowFixture(
        '<a id="target"><span id="shadow"></span></a>',
        '<p>Product</p><p>Details</p>'
      );
      assert.equal(visibleVirtual(vNode), 'Product Details');
    });

    it('should separate the text of slotted block elements', () => {
      const vNode = axe.testUtils.queryShadowFixture(
        '<a id="target"><span id="shadow"><p>Product</p><p>Details</p></span></a>',
        '<span><slot></slot></span>'
      );
      assert.equal(visibleVirtual(vNode), 'Product Details');
    });

    it('should separate the text of block elements without an actual node', () => {
      const link = new axe.SerialVirtualNode({ nodeName: 'a' });
      link.children = ['Product', 'Details'].map(word => {
        const paragraph = new axe.SerialVirtualNode({ nodeName: 'p' });
        const text = new axe.SerialVirtualNode({
          nodeName: '#text',
          nodeType: 3,
          nodeValue: word
        });
        paragraph.parent = link;
        paragraph.children = [text];
        text.parent = paragraph;
        return paragraph;
      });
      assert.equal(visibleVirtual(link), 'Product Details');
    });

    it('should not separate the text of phrasing elements without an actual node', () => {
      const link = new axe.SerialVirtualNode({ nodeName: 'a' });
      link.children = ['Product', 'Details'].map(word => {
        const span = new axe.SerialVirtualNode({ nodeName: 'span' });
        const text = new axe.SerialVirtualNode({
          nodeName: '#text',
          nodeType: 3,
          nodeValue: word
        });
        span.parent = link;
        span.children = [text];
        text.parent = span;
        return span;
      });
      assert.equal(visibleVirtual(link), 'ProductDetails');
    });

    it('should not separate the text of block elements when not recursing', () => {
      fixture.innerHTML = 'Product<p>Hidden</p>Details';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], false, true), 'ProductDetails');
    });
  });

  describe('screen reader', () => {
    it('should include clipped text without background paint for screen readers', () => {
      fixture.innerHTML =
        '<span style="color: transparent; background-clip: text">Hello</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should include transparent text for screen readers and accessible names', () => {
      fixture.innerHTML = '<button style="color: transparent">Hello</button>';
      const tree = axe.testUtils.flatTreeSetup(fixture);
      const button = fixture.querySelector('button');
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
      assert.equal(axe.commons.text.accessibleText(button), 'Hello');
    });

    it('should not return elements with visibility: hidden', () => {
      fixture.innerHTML = 'Hello<span style="visibility: hidden;">Hi</span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should know how visibility works', () => {
      fixture.innerHTML = html`
        Hello
        <span style="visibility: hidden;">
          <span style="visibility: visible;">Hi</span>
        </span>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should not return elements with display: none', () => {
      fixture.innerHTML =
        'Hello<span style="display: none;"><span>Hi</span></span>';

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should trim the result', () => {
      fixture.innerHTML =
        '   &nbsp;\u00A0    Hello  &nbsp;\r\n   Hi     \n \n &nbsp; \n   ';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should keep a whitespace-only element as a word separator', () => {
      fixture.innerHTML =
        '<a><span>Download</span><span> </span><span>specification</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Download specification');
    });

    it('should keep whitespace at the edge of a child element', () => {
      fixture.innerHTML = '<a><span>Hello </span><span>world</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello world');
    });

    it('should collapse whitespace between elements', () => {
      fixture.innerHTML =
        '<span>Hello   &nbsp;\u00A0</span><span>  &nbsp;\r\n   </span>' +
        '<span>     \n \n &nbsp; \nHi</span>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello Hi');
    });

    it('should separate the text of adjacent block elements', () => {
      fixture.innerHTML = '<a><p>Product</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should not separate the text of phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><span style="display: inline">A</span>' +
        '<span style="display: contents">C</span>' +
        '<span style="display: inline-flex">T</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'ACT');
    });

    it('should not separate the text of non-phrasing elements displayed inline', () => {
      fixture.innerHTML =
        '<a><div style="display: inline">A</div>' +
        '<div style="display: inline">C</div>' +
        '<div style="display: inline">T</div></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'ACT');
    });

    it('should separate the text of phrasing elements displayed as blocks', () => {
      fixture.innerHTML =
        '<a><span style="display: block">Product</span>' +
        '<span style="display: block">Details</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should separate the text of flex items in a column', () => {
      fixture.innerHTML =
        '<a style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Keyboard Requires vision');
    });

    it('should separate the text of block elements around aria-hidden content', () => {
      fixture.innerHTML =
        '<a><p>Product</p><p aria-hidden="true">Hidden</p><p>Details</p></a>';
      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Product Details');
    });

    it('should ignore script and style tags', () => {
      fixture.innerHTML = html`
        <script>
          // hello
        </script>
        <style>
          /*hello */
        </style>
        Hello
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should not consider offscreen text as hidden (position)', () => {
      fixture.innerHTML = html`
        <div style="position: absolute; top: -9999px;">
          <div>Hello</div>
        </div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });

    it('should not consider offscreen text as hidden (text-indent)', () => {
      fixture.innerHTML = html`
        <div style="text-indent: -9999px;">Hello</div>
      `;

      const tree = axe.utils.getFlattenedTree(fixture);
      assert.equal(visibleVirtual(tree[0], true), 'Hello');
    });
  });

  describe('options', () => {
    (fontApiSupport ? it : it.skip)(
      'should exclude icon ligature text when ignoreIconLigature is true',
      () => {
        fixture.innerHTML =
          '<button>next page <span style="font-family: \'Material Icons\'">delete</span></button>';
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(
          visibleVirtual(tree[0], false, false, {
            ignoreIconLigature: true,
            pixelThreshold: 0.1,
            occurrenceThreshold: 3
          }),
          'next page'
        );
      }
    );

    (fontApiSupport ? it : it.skip)(
      'should not exclude icon ligature text when ignoreIconLigature is false',
      () => {
        fixture.innerHTML =
          '<button>next page <span style="font-family: \'Material Icons\'">delete</span></button>';
        const tree = axe.utils.getFlattenedTree(fixture);
        assert.equal(
          visibleVirtual(tree[0], false, false, {
            ignoreIconLigature: false,
            pixelThreshold: 0.1,
            occurrenceThreshold: 3
          }),
          'next page delete'
        );
      }
    );
  });

  describe('options.excludedDescendantRoleTypesFromLabel', () => {
    const queryFixture = axe.testUtils.queryFixture;
    const excludedDescendantRoleTypesFromLabel = ['widget', 'composite'];

    it('omits the text of descendants whose role type is excluded', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('omits the whole subtree of an excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <ul role="menu">
            <li><span>Report</span></li>
          </ul>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('keeps descendant text when excludedDescendantRoleTypesFromLabel is not set', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(visibleVirtual(vNode), 'Documents Edit');
    });

    it('keeps descendant text when the element itself does not have an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <span role="button">Edit</span>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents Edit'
      );
    });

    it('keeps the text of excluded role types nested deeper inside an element without an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target">
          <span>Documents</span>
          <div><span role="button">Edit</span></div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents Edit'
      );
    });

    it('omits excluded descendants nested below other elements', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Documents</span>
          <div>
            <ul role="group">
              <li role="treeitem">Report</li>
            </ul>
          </div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Documents'
      );
    });

    it('omits native controls by their implicit role', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Size
          <select>
            <option>Small</option>
          </select>
          <button>Go</button>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Size'
      );
    });

    it('does not exclude the element itself when its role type is excluded', () => {
      const vNode = queryFixture(html`
        <div id="target" role="button">Save</div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save'
      );
    });

    it('omits descendants whose fallback role list resolves to an excluded role type', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <div role="foo button">First</div>
          <div role="button foo">Second</div>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs'
      );
    });

    it('keeps the text of a group that holds no widgets', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <div role="group">Set</div>
          <fieldset>Field</fieldset>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs Set Field'
      );
    });

    it('keeps the body of a details element but omits its summary, a button', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          <span>Docs</span>
          <details open>
            <summary>Sum</summary>
            Body
          </details>
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Docs Body'
      );
    });

    it('adds a word break for a displayed excluded descendant holding whitespace', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Save<span role="button"> </span>report
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save report'
      );
    });

    it('adds a word break for a displayed empty excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">Save<span role="button"></span>report</div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Save report'
      );
    });

    it('adds no word break for a hidden excluded descendant', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link">
          Save<span role="button" style="display:none"> </span>report
        </div>
      `);
      assert.equal(
        visibleVirtual(vNode, false, false, {
          excludedDescendantRoleTypesFromLabel
        }),
        'Savereport'
      );
    });
  });
});
