describe('dom.visibility-methods', () => {
  const html = axe.testUtils.html;
  const { queryFixture, shadowCheckSetup } = axe.testUtils;
  const {
    nativelyHidden,
    displayHidden,
    visibilityHidden,
    contentVisibiltyHidden,
    ariaHidden,
    opacityHidden,
    scrollHidden,
    overflowHidden,
    clipHidden,
    areaHidden,
    detailsHidden
  } = axe._thisWillBeDeletedDoNotUse.commons.dom;
  const contentVisibilitySupported = CSS.supports('content-visibility: hidden');

  describe('nativelyHidden', () => {
    const nativelyHiddenElements = ['style', 'script', 'noscript', 'template'];

    it('should return true for hidden elements', () => {
      nativelyHiddenElements.forEach(nodeName => {
        const vNode = new axe.VirtualNode(document.createElement(nodeName));
        assert.isTrue(nativelyHidden(vNode), (nodeName = ' is not hidden'));
      });
    });

    it('should return false for visible elements', () => {
      Object.keys(axe._audit.standards.htmlElms)
        .filter(nodeName => {
          return !nativelyHiddenElements.includes(nodeName);
        })
        .forEach(nodeName => {
          const vNode = new axe.VirtualNode(document.createElement(nodeName));
          assert.isFalse(nativelyHidden(vNode), `${nodeName} is not visible`);
        });
    });
  });

  describe('displayHidden', () => {
    it('should return true for element with "display:none`', () => {
      const vNode = queryFixture(
        '<div id="target" style="display: none;"></div>'
      );
      assert.isTrue(displayHidden(vNode));
    });

    it('should return false for element with "display:block`', () => {
      const vNode = queryFixture(
        '<div id="target" style="display: block;"></div>'
      );
      assert.isFalse(displayHidden(vNode));
    });

    it('should return false for element without display', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(displayHidden(vNode));
    });

    it('should return false for area element', () => {
      const vNode = queryFixture(html`
        <map name="test">
          <area id="target" href="#" />
        </map>
        <img usemap="#test" src="img.png" />
      `);
      assert.isFalse(displayHidden(vNode));
    });
  });

  describe('visibilityHidden', () => {
    it('should return true for element with "visibility:hidden`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: hidden;"></div>'
      );
      assert.isTrue(visibilityHidden(vNode));
    });

    it('should return true for element with "visibility:collapse`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: collapse;"></div>'
      );
      assert.isTrue(visibilityHidden(vNode));
    });

    it('should return false for element with "visibility:visible`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: visible;"></div>'
      );
      assert.isFalse(visibilityHidden(vNode));
    });

    it('should return false for element without visibility', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(visibilityHidden(vNode));
    });

    it('should return false for if passed "isAncestor:true`', () => {
      const vNode = queryFixture(
        '<div id="target" style="visibility: hidden;"></div>'
      );
      assert.isFalse(visibilityHidden(vNode, { isAncestor: true }));
    });
  });

  (contentVisibilitySupported ? describe : describe.skip)(
    'contentVisibiltyHidden',
    () => {
      it('should return true for element with "content-visibility:hidden` ancestor', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: hidden;"></div>'
        );
        assert.isTrue(contentVisibiltyHidden(vNode, { isAncestor: true }));
      });

      it('should return false for element with "content-visibility: visible` ancestor', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: visible;"></div>'
        );
        assert.isFalse(contentVisibiltyHidden(vNode, { isAncestor: true }));
      });

      it('should return false for element without content-visibility', () => {
        const vNode = queryFixture('<div id="target"></div>');
        assert.isFalse(contentVisibiltyHidden(vNode));
      });

      it('should return false for element with "content-visibility: hidden"', () => {
        const vNode = queryFixture(
          '<div id="target" style="content-visibility: hidden;"></div>'
        );
        assert.isFalse(contentVisibiltyHidden(vNode, { isAncestor: false }));
      });
    }
  );

  describe('ariaHidden', () => {
    it('should return true for element with "aria-hidden=true`', () => {
      const vNode = queryFixture('<div id="target" aria-hidden="true"></div>');
      assert.isTrue(ariaHidden(vNode));
    });

    it('should return false for element with "aria-hidden=false`', () => {
      const vNode = queryFixture('<div id="target" aria-hidden="false"></div>');
      assert.isFalse(ariaHidden(vNode));
    });

    it('should return false for element without aria-hidden', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(ariaHidden(vNode));
    });

    it('should return true for element with ElementInternals ariaHidden=true', () => {
      const vNode = queryFixture(
        html`<testutils-element
          id="target"
          with-aria-hidden="true"
        ></testutils-element>`
      );
      assert.isTrue(ariaHidden(vNode));
    });
  });

  describe('opacityHidden', () => {
    it('should return true for element with "opacity:0`', () => {
      const vNode = queryFixture('<div id="target" style="opacity: 0;"></div>');
      assert.isTrue(opacityHidden(vNode));
    });

    it('should return false for element with "opacity:0.1`', () => {
      const vNode = queryFixture(
        '<div id="target" style="opacity: 0.1;"></div>'
      );
      assert.isFalse(opacityHidden(vNode));
    });

    it('should return false for element without opacity', () => {
      const vNode = queryFixture('<div id="target"></div>');
      assert.isFalse(opacityHidden(vNode));
    });
  });

  describe('scrollHidden', () => {
    it('should return true for element with scroll and "width:0`', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-x: scroll; width: 0">scroll hidden</div>'
      );
      assert.isTrue(scrollHidden(vNode));
    });

    it('should return true for element with scroll and "height:0`', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-y: scroll; height: 0">scroll hidden</div>'
      );
      assert.isTrue(scrollHidden(vNode));
    });

    it('should return false for element with scroll and width > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-x: scroll;">scroll hidden</div>'
      );
      assert.isFalse(scrollHidden(vNode));
    });

    it('should return false for element with scroll and height > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow-y: scroll;">scroll hidden</div>'
      );
      assert.isFalse(scrollHidden(vNode));
    });

    it('should return false for element without scroll', () => {
      const vNode = queryFixture('<div id="target">scroll hidden</div>');
      assert.isFalse(scrollHidden(vNode));
    });
  });

  describe('overflowHidden', () => {
    const origBodyOverflow = document.body.style.overflow;
    const origBodyHeight = document.body.style.height;
    const origBodyPosition = document.body.style.position;
    const origHtmlOverflow = document.documentElement.style.overflow;
    const origHtmlHeight = document.documentElement.style.height;

    afterEach(() => {
      document.body.style.overflow = origBodyOverflow;
      document.body.style.height = origBodyHeight;
      document.body.style.position = origBodyPosition;
      document.documentElement.style.overflow = origHtmlOverflow;
      document.documentElement.style.height = origHtmlHeight;
    });

    it('should return true for element with "overflow:hidden" and small width', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; width: 1px;">Hello world</div>'
      );
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element with "overflow:hidden" and small height', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; height: 1px;">Hello world</div>'
      );
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for parent with "overflow: hidden" and element outside parent rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px;">Hello world</div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow: hidden" and element outside ancestor rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div>
            <div>
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for multiple ancestors with "overflow: hidden" and element outside one ancestor rect', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div>
            <div style="overflow: hidden; width: 500px">
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for element barely inside "overflow: hidden" parent using floating point', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50.5px;">
          <div id="target" style="margin-left: 50px;">Hello world</div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return false for element with "overflow:hidden" and width larger than 1px', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; width: 2px;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element with "overflow:hidden" and height larger than 1px', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden; height: 2px;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element with just "overflow:hidden"', () => {
      const vNode = queryFixture(
        '<div id="target" style="overflow: hidden;">Hello world</div>'
      );
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for element without "overflow:hidden"', () => {
      const vNode = queryFixture('<div id="target">Hello world</div>');
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for multiple ancestors with "overflow: hidden" and element is inside all ancestor rects', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 101px;">
          <div>
            <div style="overflow: hidden; width: 500px">
              <div id="target" style="margin-left: 100px;">Hello world</div>
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px; position: fixed">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden; position:relative" and element with "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px; position: relative">
          <div id="target" style="margin-left: 100px; position: fixed">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div id="target" style="margin-left: 100px; position: absolute">
            Hello world
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden; position:relative" and element with "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px; position: relative">
          <div id="target" style="margin-left: 100px; position: absolute">
            Hello world
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:relative"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: relative">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return true for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:sticky"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: sticky">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:absolute"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: absolute">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor in-between uses "position:fixed"', () => {
      const vNode = queryFixture(html`
        <div style="overflow: hidden; width: 50px;">
          <div style="position: fixed">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false for ancestor with "overflow:hidden" and element with "position:absolute" if ancestor of overflow node uses position other than static', () => {
      const vNode = queryFixture(html`
        <div style="position: relative">
          <div style="overflow: hidden; width: 50px;">
            <div id="target" style="margin-left: 100px; position: absolute">
              Hello world
            </div>
          </div>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false when body has "overflow:hidden" and element is outside body rect', () => {
      document.body.style.overflow = 'hidden';
      document.body.style.height = '20px';
      const vNode = queryFixture(html`
        <div style="position: relative; top: 200px;">
          <button id="target">Error</button>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false when positioned body has "overflow:hidden" and absolute element is outside body rect', () => {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'relative';
      document.body.style.height = '20px';
      const vNode = queryFixture(html`
        <div id="target" style="position: absolute; top: 100px;">Error</div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return false when html has "overflow:hidden" and element is outside html rect', () => {
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.style.height = '20px';
      const vNode = queryFixture(html`
        <div style="position: relative; top: 200px;">
          <button id="target">Error</button>
        </div>
      `);
      assert.isFalse(overflowHidden(vNode));
    });

    it('should return true when html has "overflow:auto", body has "overflow:hidden", and element is outside body rect', () => {
      document.documentElement.style.overflow = 'auto';
      document.body.style.overflow = 'hidden';
      document.body.style.height = '20px';
      const vNode = queryFixture(html`
        <div style="position: relative; top: 200px;">
          <div id="target">Hidden</div>
        </div>
      `);
      assert.isTrue(overflowHidden(vNode));
    });
  });

  describe('clipHidden', () => {
    it('should return true for element with clip-path and inset >= 50%', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: inset(50%);">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip-path and inset < 50%', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: inset(49%);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return true for element with clip-path and circle=0', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: circle(0);">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip-path and circle > 0', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip-path: circle(1%);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return true for element with clip and "position:absolute`', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for element with clip and "position:fixed"', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: fixed">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for element with clip using commas', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px, 1px, 1px, 1px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return true for poorly hidden clip rects', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(5px 1px 1px 5px); position: absolute">Hello world</div>'
      );
      assert.isTrue(clipHidden(vNode));
    });

    it('should return false for element with clip and "position:relative"', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px); position: relative">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element with clip and without position', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(1px 1px 1px 1px);">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element without clip or clip-path', () => {
      const vNode = queryFixture('<div id="target">Hello world</div>');
      assert.isFalse(clipHidden(vNode));
    });

    it('should return false for element with visible clip', () => {
      const vNode = queryFixture(
        '<div id="target" style="clip: rect(5px 6px 7px 8px); position: relative">Hello world</div>'
      );
      assert.isFalse(clipHidden(vNode));
    });
  });

  describe('areaHidden', () => {
    it('should return true for element without map parent', () => {
      const vNode = queryFixture('<area id="target" />');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true for map without a name', () => {
      const vNode = queryFixture('<map><area id="target" /></map>');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if map is in shadowDOM', () => {
      const vNode = shadowCheckSetup(
        '<map name="foo"><div id="shadow"></div></map>',
        '<area id="target" />'
      )[2];
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if img does not use map', () => {
      const vNode = queryFixture('<map name="foo"><area id="target" /></map>');
      assert.isTrue(areaHidden(vNode));
    });

    it('should return true if img uses map but is hidden', () => {
      const vNode = queryFixture(
        '<map name="foo"><area id="target" /></map><img usemap="#foo" />'
      );
      assert.isTrue(
        areaHidden(vNode, () => {
          return false;
        })
      );
    });

    it('should return false if img uses map and is visible', () => {
      const vNode = queryFixture(
        '<map name="foo"><area id="target" /></map><img usemap="#foo" />'
      );
      assert.isFalse(
        areaHidden(vNode, () => {
          return true;
        })
      );
    });
  });

  describe('detailsHidden', () => {
    it('should return true for closed details parent', () => {
      const vNode = queryFixture(html`
        <details>
          <summary>Hello World</summary>
          <p id="target">Hidden</p>
        </details>
      `);

      assert.isTrue(detailsHidden(vNode));
    });

    it('should return false for closed details', () => {
      const vNode = queryFixture(html`
        <details id="target">
          <summary>Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for summary in closed details', () => {
      const vNode = queryFixture(html`
        <details>
          <summary id="target">Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for summary in open details', () => {
      const vNode = queryFixture(html`
        <details open>
          <summary id="target">Hello World</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode, { isAncestor: false }));
    });

    it('should return false for open details parent', () => {
      const vNode = queryFixture(html`
        <details open>
          <summary>Hello World</summary>
          <p id="target">Hidden</p>
        </details>
      `);

      assert.isFalse(detailsHidden(vNode));
    });

    it('should return true for not first summary in closed details', () => {
      const vNode = queryFixture(html`
        <details>
          <summary>Hello World</summary>
          <summary id="target">Not a summary</summary>
          <p>Hidden</p>
        </details>
      `);

      assert.isTrue(detailsHidden(vNode));
    });

    it('should return false for element not in details', () => {
      const vNode = queryFixture(html`
        <div>
          <div id="target">Hello World</div>
        </div>
      `);

      assert.isFalse(detailsHidden(vNode));
    });
  });
});
