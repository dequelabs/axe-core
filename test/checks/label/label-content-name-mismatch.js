describe('label-content-name-mismatch tests', () => {
  const html = axe.testUtils.html;

  const queryFixture = axe.testUtils.queryFixture;
  const queryShadowFixture = axe.testUtils.queryShadowFixture;
  const checkEvaluate = axe.testUtils.getCheckEvaluate(
    'label-content-name-mismatch'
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

  const fontApiSupport = !!document.fonts;

  afterEach(() => {
    checkContext.reset();
  });

  before(done => {
    if (!fontApiSupport) {
      done();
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

  it('ignores transparent text in the visible text', () => {
    const vNode = queryFixture(html`
      <button id="target" aria-label="Save">
        Save<span style="color: transparent">Save</span>
      </button>
    `);
    assert.isTrue(checkEvaluate(vNode.actualNode, options, vNode));
  });

  it('returns true when visible text and accessible name (`aria-label`) matches (text sanitized)', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="next page &nbsp ">next page</div>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when visible text and accessible name (`aria-label`) matches (character insensitive)', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="Next Page">next pAge</div>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when visible text and accessible name (`aria-labelledby`) matches (character insensitive & text sanitized)', () => {
    const vNode = queryFixture(html`
      <div id="target" aria-labelledby="yourLabel">UNTIL THE VeRy EnD</div>
      <div id="yourLabel">uNtIl the very end &nbsp</div>
    `);
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when visible text is contained in the accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" name="link" aria-label="Next Page in the list">Next Page</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when a visually hidden element separates the visible text', () => {
    const vNode = queryFixture(
      '<label id="uploadLabel">Upload a file</label>' +
        '<button id="target" type="button" aria-labelledby="uploadLabel uploadComma target">' +
        '<span style="display: block;">No file chosen</span>' +
        '<span id="uploadComma" style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);">, </span>' +
        '<span style="display: block;">Choose file</span>' +
        '</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns false when visible text doesn’t match accessible name', () => {
    const vNode = queryFixture(
      '<div id="target" role="link" aria-label="OK">Next</div>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns false when not all of visible text is included in accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" name="link" aria-label="the full">The full label</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns false when element has non-matching accessible name (`aria-labelledby`) and text content', () => {
    const vNode = queryFixture(html`
      <div role="button" id="target" aria-labelledby="foo">some content</div>
      <div id="foo">123</div>
    `);
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns true when visible text excluding emoji is part of accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="I would like a burger">I would like a 🍔 </button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when visible text excluding punctuations/ symbols is part of accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="next page">next page &gt;&gt;</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  (fontApiSupport ? it : it.skip)(
    'returns true when visible text excluding ligature icon is part of accessible name',
    () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="next page">next page <span style="font-family: \'Material Icons\'">delete</span></button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    }
  );

  it('returns true when visible text excluding private use unicode is part of accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Favorites"> Favorites</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns undefined (needs review) when visible text name is only an emoji', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="comet">☄️</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns undefined (needs review) when accessible name is an emoji', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="☄️">shooting star</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns undefined (needs review) for visible text is single characters (punctuation) used as icon', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="help">?</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns undefined (needs review) for unicode as accessible name and text content', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="&#x1F354">&#x1F354</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns undefined (needs review) for unicode text content', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="close">&#10060;</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns undefined (needs review) when punctuation is used as text content', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="wink">;)</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isUndefined(actual);
  });

  it('returns true when normal text content which is punctuated', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="I like football but I prefer cycling more">I like football, but I prefer cycling more.</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns false when normal puntuated text content is not contained in accessible name is punctuated', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="I like football">I like cycling more!!!</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns true when text contains <br/>', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="button label">button<br>label</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when adjacent block elements are the accessible name (`aria-labelledby`)', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-labelledby="content">' +
        '<div id="content"><p>Product</p><p>Details</p></div></a>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when adjacent block elements are the accessible name (`aria-label`)', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="Product details">' +
        '<h3>Product</h3><p>Details</p></a>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns false when adjacent block elements are joined in the accessible name', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="ProductDetails">' +
        '<p>Product</p><p>Details</p></a>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns true when phrasing elements displayed inline-block are the accessible name', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="Product details">' +
        '<span style="display: inline-block">Product</span>' +
        '<span style="display: inline-block">Details</span></a>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when the items of a flex column are the accessible name (`aria-label`)', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="Keyboard Requires vision"' +
        ' style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when the items of a flex column are the accessible name (`aria-labelledby`)', () => {
    const vNode = queryFixture(
      '<button id="target" aria-labelledby="target"' +
        ' style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns false when the items of a flex column are joined in the accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="KeyboardRequires vision"' +
        ' style="display: flex; flex-direction: column">' +
        '<span>Keyboard</span><span>Requires vision</span></button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns true when adjacent block elements in shadow DOM are the accessible name', () => {
    const vNode = queryShadowFixture(
      '<a id="target" href="#" aria-label="Product details"><span id="shadow"></span></a>',
      '<p>Product</p><p>Details</p>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('treats a lone newline in the visible text as a word separator', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="save changes">save\nchanges</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns true when aria-label and visible text match even though there is an image with alt text', function () {
    var vNode = queryFixture(
      '<button id="target" aria-label="button label"><img alt="button icon" src="button.png" />button label</button>'
    );
    var actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('returns false when aria-label and visible text do not match even though there is an image with alt text', function () {
    var vNode = queryFixture(
      '<button id="target" aria-label="button label"><img alt="button icon" src="button.png" />this is a button label</button>'
    );
    var actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  (fontApiSupport ? it : it.skip)(
    'returns true when aria-label and visible text match even though there is a ligature icon',
    function () {
      var vNode = queryFixture(
        '<button id="target" aria-label="button label"><span style="font-family: \'Material Icons\'">delete</span>button label</button>'
      );
      var actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    }
  );

  (fontApiSupport ? it : it.skip)(
    'returns false when aria-label and visible text do not match even though there is a ligature icon',
    function () {
      var vNode = queryFixture(
        '<button id="target" aria-label="button label"><span style="font-family: \'Material Icons\'">delete</span>this is a button label</button>'
      );
      var actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isFalse(actual);
    }
  );

  it('returns false when the visible words are not a contiguous run within the accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="the big red button">big button</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  it('returns true when the visible words are a contiguous run within the accessible name', () => {
    const vNode = queryFixture(
      '<button id="target" aria-label="go to next page now">next page</button>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('treats a soft hyphen as a word separator', () => {
    const vNode = queryFixture(
      '<a id="target" href="#" aria-label="nonstandard">non\u00ADstandard</a>'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isFalse(actual);
  });

  [
    ['a hyphen', 'non-standard', 'nonstandard'],
    ['an apostrophe', 'its book', "it's"],
    ['periods', 'usa', 'u.s.a'],
    ['an en dash', 'email', 'e–mail']
  ].forEach(([label, name, content]) => {
    it(`returns false when the words differ by ${label}`, () => {
      const vNode = queryFixture(
        `<a id="target" href="#" aria-label="${name}">${content}</a>`
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isFalse(actual);
    });
  });

  it('slits words in different languages if available', () => {
    const vNode = queryFixture(
      `<a id="target" href="#" aria-label="サイト内を検索">検索</a>`
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });

  it('matches the visible label against the accessible name across an open shadow DOM boundary', () => {
    const vNode = queryShadowFixture(
      '<button id="target" aria-label="save changes"><span id="shadow"></span> changes</button>',
      'save'
    );
    const actual = checkEvaluate(vNode.actualNode, options, vNode);
    assert.isTrue(actual);
  });
  describe('parenthesised content', () => {
    function evaluate(markup) {
      const vNode = queryFixture(markup);
      return checkEvaluate.call(checkContext, vNode.actualNode, options, vNode);
    }

    describe('brackets removed, text kept', () => {
      it('returns true when the visible label appears inside parentheses in the accessible name', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Notifications (3)">3</button>'
          )
        );
        assert.isNull(checkContext._data);
      });

      it('returns true when identical text has a parenthetical in the middle', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Download (PDF) report">Download (PDF) report</button>'
          )
        );
      });

      it('returns true when the accessible name adds a parenthesised suffix', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="download (pdf)">Download</button>'
          )
        );
      });

      it('returns true when identical text ends with a parenthetical', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Notifications (3)">Notifications (3)</button>'
          )
        );
      });

      it('returns true when the visible label is entirely parenthesised and in the accessible name', () => {
        assert.isTrue(
          evaluate(
            '<a id="target" href="#" aria-label="download (pdf)">(PDF)</a>'
          )
        );
      });

      it('joins the letters either side of brackets inside a word', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Delete files">Delete file(s)</button>'
          )
        );
      });

      it('returns true when the accessible name leaves out a parenthetical glued to a word', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Delete file">Delete file(s)</button>'
          )
        );
      });

      it('returns true when brackets with no space before them separate words in the accessible name', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="Inbox(3)">Inbox (3)</button>'
          )
        );
      });

      it('returns true when brackets with no space before them separate words in the visible label', () => {
        assert.isTrue(
          evaluate('<button id="target" aria-label="Inbox 3">Inbox(3)</button>')
        );
      });

      it('ignores an unmatched parenthesis', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="save changes">Save changes (</button>'
          )
        );
      });
    });

    describe('parenthetical at the end of visible text', () => {
      it('returns true when the label only matches without a trailing parenthetical', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="search by date">Search by date (YYYY-MM-DD)</button>'
          )
        );
      });

      it('returns true when the trailing parenthetical is a separate text node', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="search by date">Search by date <span>(YYYY-MM-DD)</span></button>'
          )
        );
      });

      it('returns true for nested parentheses', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="open report">Open report (latest (2026) draft)</button>'
          )
        );
      });

      it('returns true when identical text has a parenthetical glued to the last word', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="People(s)">People(s)</button>'
          )
        );
      });

      it('returns true when the label only matches without a parenthetical glued to the last word', () => {
        assert.isTrue(
          evaluate('<button id="target" aria-label="People">People(s)</button>')
        );
      });

      it('returns true for full-width parentheses', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="download">Download（PDF）</button>'
          )
        );
      });

      it('returns false when the words outside the parentheses still differ', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="search by date">Filter by date (YYYY-MM-DD)</button>'
          )
        );
      });

      it('returns false when the visible label is entirely parenthesised and not in the accessible name', () => {
        assert.isFalse(
          evaluate('<a id="target" href="#" aria-label="download">(PDF)</a>')
        );
      });
    });

    it('checks icon ligatures once per text node when the visible label has no parentheses', () => {
      const fontFamily = 'lcnm-single-pass-font';
      assert.isFalse(
        evaluate(
          `<button id="target" aria-label="Cancel" style="font-family: ${fontFamily}">Save</button>`
        )
      );
      assert.equal(axe._cache.get('fonts')[fontFamily].occurrences, 1);
    });

    it('checks icon ligatures once per text node when a parenthetical is left out', () => {
      const fontFamily = 'lcnm-parenthetical-single-pass-font';
      assert.isTrue(
        evaluate(
          `<button id="target" aria-label="Save" style="font-family: ${fontFamily}">Save (draft)</button>`
        )
      );
      assert.equal(axe._cache.get('fonts')[fontFamily].occurrences, 1);
    });

    describe('parenthetical at the start of visible text', () => {
      it('returns true when the label only matches without a leading parenthetical', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="search by date">(YYYY-MM-DD) Search by date</button>'
          )
        );
        assert.isNull(checkContext._data);
      });

      it('returns true when the leading parenthetical is a separate text node', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="download"><span>(1)</span> Download</button>'
          )
        );
      });

      it('returns true for full-width parentheses at the start', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="download">（1）Download</button>'
          )
        );
      });

      it('returns true when the label only matches without parentheticals at both ends', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="download">(1) Download (PDF)</button>'
          )
        );
      });

      it('returns false when the words after the parentheses still differ', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="download">(1) Upload</button>'
          )
        );
      });
    });

    describe('parenthetical at the start of the accessible name', () => {
      it('returns undefined when the accessible name adds a parenthesised prefix', () => {
        assert.isUndefined(
          evaluate(
            '<button id="target" aria-label="(yy-mm-dd) date">date</button>'
          )
        );
        assert.deepEqual(checkContext._data, {
          messageKey: 'leadingParenthetical'
        });
      });

      it('returns undefined when identical text starts with a parenthetical', () => {
        assert.isUndefined(
          evaluate(
            '<button id="target" aria-label="(yy-mm-dd) date">(yy-mm-dd) date</button>'
          )
        );
        assert.deepEqual(checkContext._data, {
          messageKey: 'leadingParenthetical'
        });
      });

      it('returns undefined when the parenthetical is at the start of the accessible name and the end of the visible label', () => {
        assert.isUndefined(
          evaluate(
            '<button id="target" aria-label="(yy-mm-dd) date">date (yy-mm-dd)</button>'
          )
        );
        assert.deepEqual(checkContext._data, {
          messageKey: 'leadingParenthetical'
        });
      });

      it('returns undefined for full-width parentheses at the start of the accessible name', () => {
        assert.isUndefined(
          evaluate(
            '<button id="target" aria-label="（1）download">Download</button>'
          )
        );
        assert.deepEqual(checkContext._data, {
          messageKey: 'leadingParenthetical'
        });
      });

      it('returns false when the visible label is not in the accessible name', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="(yy-mm-dd) date">Search</button>'
          )
        );
      });

      it('returns true when the parenthetical is not at the start of the accessible name', () => {
        assert.isTrue(
          evaluate(
            '<button id="target" aria-label="date (yy-mm-dd)">date</button>'
          )
        );
        assert.isNull(checkContext._data);
      });
    });

    describe('parenthetical in the middle of the label', () => {
      it('returns false when the parenthetical is in its own element', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Delete items">Delete <span>(3)</span> items</button>'
          )
        );
      });

      it('returns false when an element in the middle of the label starts with a parenthetical', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Download report">Download <span>(PDF) report</span></button>'
          )
        );
      });

      it('returns false when an element in the middle of the label ends with a parenthetical', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Download report"><span>Download (PDF)</span> report</button>'
          )
        );
      });

      it('returns false when the accessible name has a parenthetical the visible label leaves out', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Delete (3) items">Delete items</button>'
          )
        );
      });

      it('returns false when the visible label has a parenthetical the accessible name leaves out', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Delete items">Delete (3) items</button>'
          )
        );
      });

      it('returns false when the visible label is not inside parentheses in the accessible name', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Notifications (3)">4</button>'
          )
        );
      });

      it('returns false when the visible words appear inside parentheses but out of order', () => {
        assert.isFalse(
          evaluate(
            '<button id="target" aria-label="Inbox (3 unread)">unread 3</button>'
          )
        );
      });
    });
  });
  describe('language-independent normalization', () => {
    it('ignores CJK and full-width punctuation', () => {
      const vNode = queryFixture(
        '<a id="target" href="#" aria-label="範例公司官網，另開新視窗">範例公司官網（另開新視窗）</a>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('ignores an ideographic full stop', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="新しいウィンドウで開きます">新しいウィンドウで開きます。</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('matches full-width letters and digits to their ASCII forms', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="model abc123">Ｍｏｄｅｌ ＡＢＣ１２３</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('matches precomposed and decomposed accented letters', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="cafe\u0301 menu">Café</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    ['¿Hola?', '¡Hola!', '«Hola»', 'Hola°', 'Hola×'].forEach(content => {
      it(`ignores the punctuation or symbols in ${content}`, () => {
        const vNode = queryFixture(
          `<button id="target" aria-label="hola">${content}</button>`
        );
        const actual = checkEvaluate(vNode.actualNode, options, vNode);
        assert.isTrue(actual);
      });
    });

    ['™', '℠', '℡', '№', '℃', 'ⓐ', '⑴', '₨'].forEach(symbol => {
      it(`ignores ${symbol} even though NFKD turns it into letters`, () => {
        const vNode = queryFixture(
          `<button id="target" aria-label="acme widget">Acme Widget${symbol}</button>`
        );
        const actual = checkEvaluate(vNode.actualNode, options, vNode);
        assert.isTrue(actual);
      });
    });

    it('ignores ™ in an aria-hidden superscript', () => {
      const vNode = queryFixture(
        '<a id="target" href="#" aria-label="Acme Widget"><em>Acme Widget<sup aria-hidden="true">™</sup></em></a>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('ignores № before a number', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="order 5">Order №5</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('ignores numbers that are symbols', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="items">⓫ items</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    ['①', '❶', '1\uFE0F\u20E3'].forEach(number => {
      it(`passes when ${number} is written as a digit in the name`, () => {
        const vNode = queryFixture(
          `<div role="link" id="target" aria-label="1 notification">${number} notification</div>`
        );
        const actual = checkEvaluate(vNode.actualNode, options, vNode);
        assert.isTrue(actual);
      });
    });

    it('treats a keycap emoji as non-text content', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="next">1\uFE0F\u20E3 next</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('treats a combining mark as a word separator', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="naïve">ve</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });

    it('correctly casefolds Turkish İ character', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="Verilerimi indir">İndir</button>'
      );
      const actual = checkEvaluate(vNode.actualNode, options, vNode);
      assert.isTrue(actual);
    });
  });

  describe('options.valueTextRoles', () => {
    valueTextOptions.valueTextRoles.forEach(role => {
      it(`returns undefined when a ${role} has visible text outside its accessible name`, () => {
        const vNode = queryFixture(
          `<div id="labelFor${role}">Notifications</div>` +
            `<div id="target" role="${role}" aria-labelledby="labelFor${role}">` +
            '<span>[On]</span><span>Off</span></div>'
        );
        const actual = checkEvaluate.call(
          checkContext,
          vNode.actualNode,
          valueTextOptions,
          vNode
        );
        assert.isUndefined(actual);
        assert.deepEqual(checkContext._data, { messageKey: 'valueText' });
      });
    });

    it('returns true when a switch has its visible text inside the accessible name', () => {
      const vNode = queryFixture(
        '<div id="target" role="switch" aria-label="notifications on">notifications</div>'
      );
      const actual = checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      );
      assert.isTrue(actual);
      assert.isNull(checkContext._data);
    });

    it('returns undefined when a switch has shadow DOM text outside its accessible name', () => {
      const vNode = queryShadowFixture(
        '<div id="target" role="switch" aria-label="notifications">' +
          '<span id="shadow"></span></div>',
        '<span>[On]</span><span>Off</span>'
      );
      const actual = checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      );
      assert.isUndefined(actual);
      assert.deepEqual(checkContext._data, { messageKey: 'valueText' });
    });

    it('returns false for a role outside the configured list', () => {
      const vNode = queryFixture(
        '<button id="target" aria-label="notifications">[On] Off</button>'
      );
      const actual = checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        valueTextOptions,
        vNode
      );
      assert.isFalse(actual);
    });

    it('returns false for a switch when the option is empty', () => {
      const vNode = queryFixture(
        '<div id="labelForEmpty">Notifications</div>' +
          '<div id="target" role="switch" aria-labelledby="labelForEmpty">' +
          '<span>[On]</span><span>Off</span></div>'
      );
      const actual = checkEvaluate.call(
        checkContext,
        vNode.actualNode,
        { valueTextRoles: [] },
        vNode
      );
      assert.isFalse(actual);
    });
  });

  describe('nested widget content', () => {
    const treeHtml = html`
      <ul role="tree">
        <li id="target" role="treeitem" aria-label="Documents">
          <span>Documents</span>
          <ul role="group">
            <li role="treeitem">Reports</li>
          </ul>
        </li>
      </ul>
    `;

    it('returns true for a treeitem whose nested group holds child treeitems', () => {
      const vNode = queryFixture(treeHtml);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('returns false for the same treeitem when excludedDescendantRoleTypesFromLabel is empty', () => {
      const vNode = queryFixture(treeHtml);
      assert.isFalse(
        checkEvaluate.call(
          checkContext,
          vNode.actualNode,
          { excludedDescendantRoleTypesFromLabel: [] },
          vNode
        )
      );
    });

    it("returns false when a treeitem's own text is not in its name", () => {
      const vNode = queryFixture(html`
        <ul role="tree">
          <li id="target" role="treeitem" aria-label="Folders">
            <span>Documents</span>
            <ul role="group">
              <li role="treeitem">Report</li>
            </ul>
          </li>
        </ul>
      `);
      assert.isFalse(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('returns true when no visible text remains outside the nested group', () => {
      const vNode = queryFixture(html`
        <ul role="tree">
          <li id="target" role="treeitem" aria-label="Docs">
            <ul role="group">
              <li role="treeitem">Report</li>
            </ul>
          </li>
        </ul>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('ignores the text of a button inside a gridcell', () => {
      const vNode = queryFixture(html`
        <div role="grid">
          <div role="row">
            <div id="target" role="gridcell" aria-label="Row 1">
              Row 1
              <button>Edit</button>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('ignores the text of a submenu inside a menuitem', () => {
      const vNode = queryFixture(html`
        <ul role="menu">
          <li id="target" role="menuitem" aria-label="File">
            File
            <ul role="menu">
              <li role="menuitem">New</li>
            </ul>
          </li>
        </ul>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('ignores the options of a native select inside a widget', () => {
      const vNode = queryFixture(html`
        <div id="target" role="button" aria-label="Size">
          Size
          <select>
            <option>Small</option>
            <option>Large</option>
          </select>
        </div>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('still counts the text of a nested group that holds no widgets', () => {
      const vNode = queryFixture(html`
        <ul role="tree">
          <li id="target" role="treeitem" aria-label="Documents">
            Documents
            <ul role="group">
              <li>Loose text</li>
            </ul>
          </li>
        </ul>
      `);
      assert.isFalse(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('still counts the text of a nested list in a treeitem', () => {
      const vNode = queryFixture(html`
        <ul role="tree">
          <li id="target" role="treeitem" aria-label="Documents">
            Documents
            <div role="list"><div role="listitem">Extra</div></div>
          </li>
        </ul>
      `);
      assert.isFalse(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('still counts the text of an unnamed region in a treeitem', () => {
      const vNode = queryFixture(html`
        <ul role="tree">
          <li id="target" role="treeitem" aria-label="Documents">
            Documents
            <div role="region">Extra</div>
          </li>
        </ul>
      `);
      assert.isFalse(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('returns true when a widget holding only whitespace separates the words of the name', () => {
      const vNode = queryFixture(html`
        <a id="target" href="#" aria-label="Save report"
          >Save<span role="button"> </span>report</a
        >
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('ignores the text of a link nested inside a link', () => {
      const vNode = queryFixture(html`
        <div id="target" role="link" aria-label="Download report">
          Download report
          <a href="#">Help</a>
        </div>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });

    it('ignores the text of a button nested inside a button', () => {
      const vNode = queryFixture(html`
        <div id="target" role="button" aria-label="Save">
          Save
          <button>Options</button>
        </div>
      `);
      assert.isTrue(
        checkEvaluate.call(checkContext, vNode.actualNode, options, vNode)
      );
    });
  });
});
