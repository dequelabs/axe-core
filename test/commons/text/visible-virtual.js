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
  });

  describe('options.ignoreEdgeParentheticals', () => {
    function visible(markup, options) {
      fixture.innerHTML = markup;
      const tree = axe.utils.getFlattenedTree(fixture);
      return visibleVirtual(tree[0], false, false, options);
    }
    const options = { ignoreEdgeParentheticals: true };

    it('keeps parentheticals when the option is not set', () => {
      assert.equal(
        visible('Search by date (YYYY-MM-DD)'),
        'Search by date (YYYY-MM-DD)'
      );
    });

    it('removes a parenthetical at the end of a text node', () => {
      assert.equal(
        visible('Search by date (YYYY-MM-DD)', options),
        'Search by date'
      );
    });

    it('removes a parenthetical that ends a text node in the middle of the text', () => {
      assert.equal(
        visible('Delete <span>(3)</span> items', options),
        'Delete items'
      );
    });

    it('keeps the whitespace after a removed parenthetical', () => {
      assert.equal(visible('Delete(3) <b>items</b>', options), 'Delete items');
    });

    it('removes a parenthetical followed by trailing whitespace', () => {
      assert.equal(visible('Save (x)  ', options), 'Save');
    });

    it('keeps a parenthetical in the middle of a text node', () => {
      assert.equal(visible('Delete (3) items', options), 'Delete (3) items');
    });

    it('removes nested parentheses as one parenthetical', () => {
      assert.equal(
        visible('Open report (latest (2026) draft)', options),
        'Open report'
      );
    });

    it('removes full-width parentheses', () => {
      assert.equal(visible('Download（PDF）', options), 'Download');
    });

    it('keeps an unmatched closing parenthesis', () => {
      assert.equal(visible('Save changes)', options), 'Save changes)');
    });

    it('removes a parenthetical at the start of a text node', () => {
      assert.equal(visible('(1) Download', options), 'Download');
    });

    it('removes a parenthetical that starts a text node in the middle of the text', () => {
      assert.equal(
        visible('Download <span>(PDF) report</span>', options),
        'Download report'
      );
    });

    it('removes a parenthetical preceded by leading whitespace', () => {
      assert.equal(visible('  (1) Download', options), 'Download');
    });

    it('keeps the whitespace before a removed leading parenthetical', () => {
      assert.equal(visible('<b>Save</b> (x)changes', options), 'Save changes');
    });

    it('removes nested parentheses at the start as one parenthetical', () => {
      assert.equal(visible('((a) b) Download', options), 'Download');
    });

    it('removes full-width parentheses at the start', () => {
      assert.equal(visible('（1）Download', options), 'Download');
    });

    it('removes a parenthetical at both the start and the end', () => {
      assert.equal(visible('(1) Download (PDF)', options), 'Download');
    });

    it('keeps an unmatched opening parenthesis', () => {
      assert.equal(visible('(Save changes', options), '(Save changes');
    });
  });

  describe('screen reader', () => {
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
