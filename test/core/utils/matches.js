describe('utils.matches', () => {
  const matches = axe.utils.matches;
  const { queryFixture, queryShadowFixture, html, fixture } = axe.testUtils;
  const convertSelector = axe._thisWillBeDeletedDoNotUse.utils.convertSelector;

  describe('tag', () => {
    it('returns true if tag matches', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isTrue(matches(virtualNode, 'h1'));
    });

    it('returns false if the tag does not match', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isFalse(matches(virtualNode, 'div'));
    });

    it('is case sensitive for XHTML', () => {
      const virtualNode = queryFixture('<H1 id="target">foo</H1>');
      delete virtualNode._cache.props;
      virtualNode._isXHTML = true;
      assert.isFalse(matches(virtualNode, 'h1'));
    });

    it('is case insensitive for HTML, but not for XHTML', () => {
      const virtualNode = queryFixture('<H1 id="target">foo</H1>');
      delete virtualNode._cache.props;
      virtualNode._isXHTML = true;
      assert.isFalse(matches(virtualNode, 'h1'));
    });
  });

  describe('classes', () => {
    it('returns true if all classes match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, '.foo.bar.baz'));
    });

    it('returns false if some classes do not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isFalse(matches(virtualNode, '.foo.bar.bazz'));
    });

    it('returns false if any classes are missing', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '.foo.bar.baz'));
    });
  });

  describe('attributes', () => {
    it('returns true if attribute exists', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo]'));
    });

    it('returns true if attribute matches', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=baz]'));
    });

    it('returns true if all attributes match', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo="baz"][bar="foo"][baz="bar"]'));
    });

    it('returns false if some attributes do not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" bar="foo" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo="baz"][bar="foo"][baz="baz"]'));
    });

    it('returns false if any attributes are missing', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="baz" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo="baz"][bar="foo"][baz="bar"]'));
    });

    it('returns true if attribute starts with value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo^="baz"]'));
    });

    it('returns true if attribute ends with value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo$="hone"]'));
    });

    it('returns true if attribute contains value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bazaphone" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo*="baz"]'));
    });

    it('returns true if attribute has value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bar baz" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo~="baz"]'));
    });

    it('returns true if attribute matches having an empty value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="" bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=""]'));
    });

    it('returns true if attribute matches not having value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo=""]'));
    });

    it('returns false if attribute should not have value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo="bar baz" bar="foo" baz="bar"></span>'
      );
      assert.isFalse(matches(virtualNode, '[foo=""]'));
    });

    it('should return true if attribute exists without value', () => {
      const virtualNode = queryFixture(
        '<span id="target" foo bar="foo" baz="bar"></span>'
      );
      assert.isTrue(matches(virtualNode, '[foo]'));
    });

    it('returns true if attribute equals value or starts with it followed by a hyphen', () => {
      const virtualNode = queryFixture(
        '<span id="target" lang="en-US"></span>'
      );
      assert.isTrue(matches(virtualNode, '[lang|="en"]'));
    });

    it('returns true if attribute exactly equals a `|=` value', () => {
      const virtualNode = queryFixture('<span id="target" lang="en"></span>');
      assert.isTrue(matches(virtualNode, '[lang|="en"]'));
    });

    it('returns false if attribute only starts with a `|=` value', () => {
      const virtualNode = queryFixture(
        '<span id="target" lang="english"></span>'
      );
      assert.isFalse(matches(virtualNode, '[lang|="en"]'));
    });

    describe('case sensitivity modifier', () => {
      it('matches mixed-case values when the `i` flag is present', () => {
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        assert.isTrue(matches(virtualNode, 'input[type="submit" i]'));
      });

      it('matches mixed-case values when the `I` flag is present', () => {
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        assert.isTrue(matches(virtualNode, 'input[type="submit" I]'));
      });

      it('is case insensitive for mixed-case HTML input types', () => {
        ['buTTON', 'ResET', 'ImAGE'].forEach(type => {
          const virtualNode = queryFixture(
            `<input id="target" type="${type}" />`
          );
          assert.isTrue(
            matches(virtualNode, `input[type="${type.toLowerCase()}" i]`)
          );
        });
      });

      it('is case insensitive for HTML input type in open Shadow DOM', () => {
        const virtualNode = queryShadowFixture(
          '<div id="shadow"></div>',
          '<input id="target" type="buTTON" />'
        );
        assert.isTrue(matches(virtualNode, 'input[type="button" i]'));
      });

      it('applies the `i` flag to other operators', () => {
        const virtualNode = queryFixture(
          '<span id="target" foo="ONE two THREE"></span>'
        );
        assert.isTrue(matches(virtualNode, '[foo~="two" i]'));
        assert.isTrue(matches(virtualNode, '[foo^="one" i]'));
        assert.isTrue(matches(virtualNode, '[foo$="three" i]'));
        assert.isTrue(matches(virtualNode, '[foo*="ne tw" i]'));
      });

      it('applies the `i` flag to the `|=` operator', () => {
        const virtualNode = queryFixture(
          '<span id="target" lang="EN-us"></span>'
        );
        assert.isTrue(matches(virtualNode, '[lang|="en" i]'));
      });

      it('uses ASCII case-insensitivity, not Unicode case folding', () => {
        const virtualNode = queryFixture(
          '<span id="target" foo="CAFÉ"></span>'
        );
        assert.isFalse(matches(virtualNode, '[foo="café" i]'));
        assert.isFalse(matches(virtualNode, '[foo^="café" i]'));
        assert.isFalse(matches(virtualNode, '[foo*="café" i]'));
        assert.isFalse(matches(virtualNode, '[foo$="café" i]'));
        assert.isFalse(matches(virtualNode, '[foo~="café" i]'));

        const ascii = queryFixture('<span id="target" foo="CAFE"></span>');
        assert.isTrue(matches(ascii, '[foo="cafe" i]'));
        assert.isTrue(matches(ascii, '[foo^="ca" i]'));
        assert.isTrue(matches(ascii, '[foo*="af" i]'));
        assert.isTrue(matches(ascii, '[foo$="fe" i]'));
        assert.isTrue(matches(ascii, '[foo~="cafe" i]'));
      });

      it('applies the `i` flag to `type` on non-input elements', () => {
        const virtualNode = queryFixture('<ol id="target" type="A"></ol>');
        assert.isTrue(matches(virtualNode, 'ol[type="a" i]'));
      });

      it('matches case-insensitively in XHTML when the `i` flag is present', () => {
        // the `i` flag forces case-insensitive matching even where the
        // document language makes attribute values case-sensitive
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        virtualNode._isXHTML = true;
        assert.isTrue(matches(virtualNode, 'input[type="submit" i]'));
      });

      it('is case sensitive when no flag is present', () => {
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        assert.isFalse(matches(virtualNode, 'input[type="submit"]'));
      });

      it('is case sensitive when the `s` flag is present', () => {
        const virtualNode = queryFixture('<input id="target" type="SUBMIT" />');
        assert.isFalse(matches(virtualNode, 'input[type="submit" s]'));
      });

      it('is case sensitive for type on non-input elements', () => {
        const virtualNode = queryFixture('<ol id="target" type="A"></ol>');
        assert.isFalse(matches(virtualNode, 'ol[type="a"]'));
      });

      it('is case sensitive for other attribute values', () => {
        const virtualNode = queryFixture('<span id="target" foo="BAR"></span>');
        assert.isFalse(matches(virtualNode, '[foo="bar"]'));
      });
    });
  });

  describe('id', () => {
    it('returns true if id matches', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isTrue(matches(virtualNode, '#target'));
    });

    it('returns true for id inside shadow DOM', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#target'));
    });

    it('returns false if the id does not match', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.isFalse(matches(virtualNode, '#notTarget'));
    });
  });

  describe('pseudos', () => {
    it('throws error if pseudo is not implemented', () => {
      const virtualNode = queryFixture('<h1 id="target">foo</h1>');
      assert.throws(() => {
        matches(virtualNode, 'h1:empty');
      });
      assert.throws(() => {
        matches(virtualNode, 'h1::before');
      });
    });

    describe(':not', () => {
      it('returns true if :not matches using tag', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(span)'));
      });

      it('returns true if :not matches using class', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(.foo)'));
      });

      it('returns true if :not matches using attribute', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not([class])'));
      });

      it('returns true if :not matches using id', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not(#foo)'));
      });

      it('returns true if :not matches none of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:not([role=heading], span)'));
      });

      it('returns false if :not matches element', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:not([id])'));
      });

      it('returns false if :not matches one of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:not([role=heading], [id])'));
      });
    });

    describe(':is', () => {
      it('returns true if :is matches using tag', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, ':is(h1)'));
      });

      it('returns true if :is matches using class', () => {
        const virtualNode = queryFixture(
          '<h1 id="target" class="foo">foo</h1>'
        );
        assert.isTrue(matches(virtualNode, 'h1:is(.foo)'));
      });

      it('returns true if :is matches using attribute', () => {
        const virtualNode = queryFixture(
          '<h1 id="target" class="foo">foo</h1>'
        );
        assert.isTrue(matches(virtualNode, 'h1:is([class])'));
      });

      it('returns true if :is matches using id', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, 'h1:is(#target)'));
      });

      it('returns true if :is matches one of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isTrue(matches(virtualNode, ':is([role=heading], h1)'));
      });

      it('returns true if :is matches complex selector', () => {
        const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
        assert.isTrue(matches(virtualNode, 'h1:is(div > #target)'));
      });

      it('returns false if :is does not match element', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(matches(virtualNode, 'h1:is([class])'));
      });

      it('returns false if :is matches none of the selectors', () => {
        const virtualNode = queryFixture('<h1 id="target">foo</h1>');
        assert.isFalse(
          matches(virtualNode, 'h1:is([class], span, #foo, .bar)')
        );
      });
    });
  });

  describe('complex', () => {
    it('returns true for complex selector', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, 'span.foo[id="target"]:not(div)'));
    });

    it('returns false if any part of the selector does not match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isFalse(matches(virtualNode, 'span.foo[id="target"]:not(span)'));
    });

    it('returns true if a comma-separated list of selectors match', () => {
      const virtualNode = queryFixture(
        '<span id="target" class="foo bar baz"></span>'
      );
      assert.isTrue(matches(virtualNode, 'div, p, span'));
    });
  });

  describe('combinator', () => {
    it('returns true if parent selector matches', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isTrue(matches(virtualNode, 'div > h1'));
    });

    it('returns true if nested parent selector matches', () => {
      const virtualNode = queryFixture(
        '<main><div><h1 id="target">foo</h1></div><main>'
      );
      assert.isTrue(matches(virtualNode, 'main > div > h1'));
    });

    it('returns true if hierarchical selector matches', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isTrue(matches(virtualNode, 'div h1'));
    });

    it('returns true if nested hierarchical selector matches', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isTrue(matches(virtualNode, 'div tr h1'));
    });

    it('returns true if mixed parent and hierarchical selector matches', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isTrue(matches(virtualNode, 'div tr > td h1'));
    });

    it('returns true if ancestor hierarchical matches when parent does not', () => {
      const virtualNode = queryFixture(
        '<div><span><span><p id="target"></p></span></span></div>'
      );
      assert.isTrue(matches(virtualNode, 'div > span p'));
    });

    it('returns true if great ancestor hierarchical matches when parent does not', () => {
      const virtualNode = queryFixture(
        '<div><span><span><span><span><span><p id="target"></p></span></span></span></span></span></div>'
      );
      assert.isTrue(matches(virtualNode, 'div > span p'));
    });

    it('returns true if multiple direct child selectors match after an ancestor selector', () => {
      const virtualNode = queryFixture(
        '<main><div><span><span><span><p id="target"></p></span></span></span></div></main>'
      );
      assert.isTrue(matches(virtualNode, 'main div > span > span p'));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#host h1'));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM when a duplicate id exists inside shadow DOM', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div id="host">
            <template shadowrootmode="open">
              <div id="host">
                <h1 id="target">foo</h1>
              </div>
            </template>
          </div>
        </main>
      `);
      assert.isTrue(matches(virtualNode, '#host h1'));
      assert.isTrue(matches(virtualNode, 'main > #host h1'));
      assert.isTrue(matches(virtualNode, 'main #host h1'));
    });

    it('returns true for id inside shadow DOM when crossing shadow DOM boundary', () => {
      const virtualNode = queryFixture(
        '<div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div>'
      );
      assert.isTrue(matches(virtualNode, '#host #target'));
      assert.isTrue(matches(virtualNode, 'div #target'));
    });

    it('returns true for id inside shadow DOM when crossing shadow DOM boundary at any level', () => {
      const virtualNode = queryFixture(html`
        <div id="host">
          <template shadowrootmode="open">
            <div id="host2">
              <template shadowrootmode="open">
                <h1 id="target"></h1>
              </template>
            </div>
          </template>
        </div>
      `);
      assert.isTrue(matches(virtualNode, '#host #host2 h1'));
      assert.isTrue(matches(virtualNode, 'div #host2 h1'));
      assert.isTrue(matches(virtualNode, 'div div #target'));
    });

    it('returns true for id of light DOM element', () => {
      const virtualNode = queryFixture(
        '<div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div>'
      );
      assert.isTrue(matches(virtualNode, 'div #target'));
    });

    it('returns true for light DOM element', () => {
      const virtualNode = queryFixture(
        '<div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div>'
      );
      assert.isTrue(matches(virtualNode, 'div h1'));
    });

    it('returns false if parent selector does not match', () => {
      const virtualNode = queryFixture(
        '<section><div><h1 id="target">foo</h1></div></section>'
      );
      assert.isFalse(matches(virtualNode, 'p > h1'));
    });

    it('returns false if nested parent selector does not match', () => {
      const virtualNode = queryFixture(
        '<main><div><h1 id="target">foo</h1></div><main>'
      );
      assert.isFalse(matches(virtualNode, 'span > div > h1'));
    });

    it('returns false if hierarchical selector does not match', () => {
      const virtualNode = queryFixture('<div><h1 id="target">foo</h1></div>');
      assert.isFalse(matches(virtualNode, 'span h1'));
    });

    it('returns false if nested hierarchical selector does not match', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isFalse(matches(virtualNode, 'div span h1'));
    });

    it('returns false if mixed parent and hierarchical selector does not match', () => {
      const virtualNode = queryFixture(
        '<div><table><tr><td><h1 id="target">foo</h1></td></tr></table></div>'
      );
      assert.isFalse(matches(virtualNode, 'div span > td h1'));
    });

    it('returns false if multiple direct children do not match', () => {
      const virtualNode = queryFixture(
        '<main><div><span><span><p id="target"></p></span></span></div></main>'
      );
      assert.isFalse(matches(virtualNode, 'main > div > span > p'));
    });

    it('throws error if combinator is not implemented', () => {
      const virtualNode = queryFixture('<div></div><h1 id="target">foo</h1>');
      assert.throws(() => {
        matches(virtualNode, 'div + h1');
      });
      assert.throws(() => {
        matches(virtualNode, 'div ~ h1');
      });
    });
  });

  describe('anchor', () => {
    it('returns true when selector matches descendant of anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'span h1', anchor));
    });

    it('returns true when selector would match the anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'div h1', anchor));
    });

    it('returns true when selector would match ancestor of anchor', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('div'));
      assert.isTrue(matches(virtualNode, 'section h1', anchor));
    });

    it('returns true for id selector in same shadow DOM', () => {
      const virtualNode = queryFixture(
        '<section><div><span><h1 id="target">foo</h1></span></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isTrue(matches(virtualNode, 'div #target', anchor));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM', () => {
      const virtualNode = queryFixture(
        '<main><div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isTrue(matches(virtualNode, '#host h1', anchor));
    });

    it('returns true for id outside shadow DOM selecting shadow DOM when a duplicate id exists inside shadow DOM', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div>
            <div id="host">
              <template shadowrootmode="open">
                <div id="host">
                  <h1 id="target">foo</h1>
                </div>
              </template>
            </div>
          </div>
        </main>
      `);
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isTrue(matches(virtualNode, '#host h1', anchor));
      assert.isTrue(matches(virtualNode, 'div > #host h1', anchor));
      assert.isTrue(matches(virtualNode, 'div #host h1', anchor));
    });

    it('returns false for id selector in different shadow DOM', () => {
      const virtualNode = queryFixture(
        '<section><div><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isFalse(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id inside shadow DOM when crossing shadow DOM boundary', () => {
      const virtualNode = queryFixture(
        '<main><div id="host"><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isFalse(matches(virtualNode, '#host #target', anchor));
      assert.isFalse(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id inside shadow DOM when crossing shadow DOM boundary at any level', () => {
      const virtualNode = queryFixture(html`
        <main>
          <div id="host">
            <template shadowrootmode="open">
              <div id="host2">
                <template shadowrootmode="open">
                  <h1 id="target"></h1>
                </template>
              </div>
            </template>
          </div>
        </main>
      `);
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isFalse(matches(virtualNode, '#host #host2 h1', anchor));
      assert.isFalse(matches(virtualNode, 'div #host2 h1', anchor));
      assert.isFalse(matches(virtualNode, 'div div #target', anchor));
    });

    it('returns false for id of light DOM element', () => {
      // this is because we add the light DOM element to the shadow DOM element and assign it a shadowID
      const virtualNode = queryFixture(
        '<main><div><template shadowrootmode="open"><slot></slot></template><h1 id="target">foo</h1></div></main>'
      );
      const anchor = axe.utils.getNodeFromTree(fixture.querySelector('main'));
      assert.isFalse(matches(virtualNode, 'div #target', anchor));
    });

    it('returns false for id in shadow DOM using pseudo selector', () => {
      const virtualNode = queryFixture(
        '<section><div><template shadowrootmode="open"><h1 id="target">foo</h1></template></div></section>'
      );
      const anchor = axe.utils.getNodeFromTree(
        fixture.querySelector('section')
      );
      assert.isFalse(matches(virtualNode, 'div :is(#target)', anchor));
    });
  });

  describe('convertSelector', () => {
    it('should set type to attrExist for attribute selector', () => {
      const expression = convertSelector('[disabled]');
      assert.equal(expression[0][0].attributes[0].type, 'attrExist');
    });

    it('should set type to attrValue for attribute value selector', () => {
      const expression = convertSelector('[aria-pressed="true"]');
      assert.equal(expression[0][0].attributes[0].type, 'attrValue');
    });

    it('should set type to attrValue for empty attribute value selector', () => {
      const expression = convertSelector('[aria-pressed=""]');
      assert.equal(expression[0][0].attributes[0].type, 'attrValue');
    });
  });
});
