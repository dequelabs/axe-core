describe('target-offset tests', () => {
  const checkContext = axe.testUtils.MockCheckContext();
  const { checkSetup, getCheckEvaluate, html } = axe.testUtils;
  const checkEvaluate = getCheckEvaluate('target-offset');

  afterEach(() => {
    checkContext.reset();
  });

  it('returns true when there are no other nearby targets', () => {
    const checkArgs = checkSetup(
      `<a href="#" id="target" style="display: inline-block; width:16px; height:16px;">x</a>`
    );

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('returns true when the offset is 24px', () => {
    const checkArgs = checkSetup(
      `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 8px">x</a>` +
        `<a href="#" style="display: inline-block; width:16px; height:16px">x</a>`
    );

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('returns true when wrapped inline elements offset is 24px', () => {
    const checkArgs = checkSetup(`
      <div style="font-size: 18px; margin: 1em auto; width: 6em; line-height: 1.3;">
        <a id="target" href="/foo" class="A"> Hello hello hello</a>
        <a href="/bar" class="B">Hello hello hello</a>
      </div>
    `);

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  describe('when the offset is insufficient', () => {
    it('returns false for targets in the tab order', () => {
      const checkArgs = checkSetup(
        `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 7px">x</a>` +
          `<a href="#" style="display: inline-block; width:16px; height:16px;">x</a>`
      );

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.isUndefined(checkContext._data.messageKey);
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 22, 0.2);
    });

    it('returns undefined for targets not in the tab order', () => {
      const checkArgs = checkSetup(
        `<a href="#" id="target" tabindex="-1" style="display: inline-block; width:16px; height:16px; margin-right: 7px">x</a>` +
          `<a href="#" style="display: inline-block; width:16px; height:16px;">x</a>`
      );

      assert.isUndefined(checkEvaluate.apply(checkContext, checkArgs));
      assert.isUndefined(checkContext._data.messageKey);
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 22, 0.2);
    });

    it('returns false when wrapped inline elements offset is <24px', () => {
      const checkArgs = checkSetup(`
        <div style="font-size: 18px; margin: 1em auto; width: 6em; line-height: 1.1;">
          <a id="target" href="/foo" class="A"> Hello hello hello</a>
          <a href="/bar" class="B">Hello hello hello</a>
        </div>
      `);

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 20, 3);
    });

    it('returns false when one line of a wrapped inline elements offset is <24px', () => {
      const checkArgs = checkSetup(`
        <div style="font-size: 18px; margin: 1em auto; width: 6em; line-height: 1.3;">
          <a id="target" href="/foo" class="A"> Hello hello hello</a>
          <a style="margin-left: -30px" href="/bar" class="B">Hello hello hello</a>
        </div>
      `);

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 15.5, 5);
    });
  });

  it('ignores non-widget elements as neighbors', () => {
    const checkArgs = checkSetup(
      `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 7px">x</a>` +
        `<div style="display: inline-block; width:16px; height:16px;">x</div>`
    );

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('ignores non-focusable widget elements as neighbors', () => {
    const checkArgs = checkSetup(
      `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 7px">x</a>` +
        `<button disabled style="display: inline-block; width:16px; height:16px">x</button>`
    );

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('ignores same-destination anchors as neighbors', () => {
    const checkArgs = checkSetup(html`
      <a
        href="/foo"
        id="target"
        style="display: inline-block; width:16px; height:16px; margin-right: 7px"
        >x</a
      ><a href="/foo" style="display: inline-block; width:16px; height:16px;"
        >x</a
      >
    `);

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('ignores obscured widget elements as neighbors', () => {
    const checkArgs = checkSetup(`
      <div style="position: fixed; bottom: 0">
        <a href="#">Go to top</a>
      </div>
      <div id="target" style="position: fixed; bottom: 0; left: 0; right: 0; background: #eee">
        Cookies: <a href="#">Accept all cookies</a>
      </div>
    `);

    assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
  });

  it('sets all elements that are too close as related nodes', () => {
    const checkArgs = checkSetup(
      `<a href="#" id="left" style="display: inline-block; width:16px; height:16px;">x</a>` +
        `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 4px">x</a>` +
        `<a href="#" id="right" style="display: inline-block; width:16px; height:16px;">x</a>`
    );
    assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
    assert.equal(checkContext._data.minOffset, 24);
    assert.closeTo(checkContext._data.closestOffset, 8, 0.2);

    const relatedIds = checkContext._relatedNodes.map(node => {
      return `#${node.id}`;
    });
    assert.deepEqual(relatedIds, ['#left', '#right']);
  });

  describe('with neighbors that link to the same destination', () => {
    const card = (targetHref, coverHref = '/foo') => html`
      <div style="position: relative; width: 100px; height: 60px;">
        <a
          href="${coverHref}"
          id="cover"
          style="position: absolute; inset: 0;"
        ></a>
        <a
          href="${targetHref}"
          id="target"
          style="position: relative; z-index: 1; display: inline-block; width: 16px; height: 16px;"
          >x</a
        >
      </div>
    `;

    it('returns true when the close neighbor is a large anchor to the same destination', () => {
      const checkArgs = checkSetup(card('/foo'));
      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
      assert.deepEqual(checkContext._data, {
        closestOffset: 24,
        minOffset: 24
      });
    });

    it('returns true when the same destination is written as an absolute URL', () => {
      const checkArgs = checkSetup(card(`${location.origin}/foo`));
      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    });

    it('returns false when the large neighbor links to a different destination', () => {
      const checkArgs = checkSetup(card('/bar'));
      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.deepEqual(
        checkContext._relatedNodes.map(node => `#${node.id}`),
        ['#cover']
      );
    });

    describe('and a different-destination neighbor', () => {
      const markup = html`
        <div style="position: relative; width: 100px; height: 60px;">
          <a href="/foo" id="cover" style="position: absolute; inset: 0;"></a>
          <a
            href="/foo"
            id="small"
            style="position: relative; z-index: 1; display: inline-block; width: 16px; height: 16px; margin-right: 4px;"
            >x</a
          ><a
            href="/bar"
            id="other"
            style="position: relative; z-index: 1; display: inline-block; width: 16px; height: 16px;"
            >x</a
          >
        </div>
      `;

      it('returns false for the target, with only the different-destination neighbor related', () => {
        const checkArgs = checkSetup(markup, {}, '#small');
        assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
        assert.deepEqual(
          checkContext._relatedNodes.map(node => `#${node.id}`),
          ['#other']
        );
      });

      it('returns false for the different-destination neighbor', () => {
        const checkArgs = checkSetup(markup, {}, '#other');
        assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
        assert.deepEqual(
          checkContext._relatedNodes.map(node => `#${node.id}`),
          ['#cover', '#small']
        );
      });
    });

    it('returns true when the same-destination neighbor is in shadow DOM', () => {
      const checkArgs = checkSetup(html`
        <div style="position: relative; width: 100px; height: 60px;">
          <div style="position: absolute; inset: 0;">
            <template shadowrootmode="open">
              <a
                href="/foo"
                style="display: block; width: 100px; height: 60px;"
              ></a>
            </template>
          </div>
          <a
            href="/foo"
            id="target"
            style="position: relative; z-index: 1; display: inline-block; width: 16px; height: 16px;"
            >x</a
          >
        </div>
      `);
      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
    });
  });

  it('returns undefined if there are too many focusable widgets', () => {
    let rows = '';
    for (let i = 0; i < 100; i++) {
      rows += `
        <tr>
          <td><a href="#">A</a></td>
          <td><button>B</button></td>
          <td><button>C</button></td>
          <td><button>D</button></td>
        </tr>
      `;
    }
    const checkArgs = checkSetup(
      `<div id="target" role="tabpanel" tabindex="0" style="display:inline-block">` +
        `<table id="tab-table">${rows}</table>` +
        `</div>`
    );
    assert.isUndefined(checkEvaluate.apply(checkContext, checkArgs));
    assert.deepEqual(checkContext._data, {
      messageKey: 'tooManyRects',
      closestOffset: 0,
      minOffset: 24
    });
  });

  describe('neighbor distance', () => {
    function tinyTargets(neighborLeft, neighborTop) {
      return `
        <div style="position: relative">
          <a href="#" id="target" style="position: absolute; left: 0; top: 0; width: 2px; height: 2px"></a>
          <a href="#" style="position: absolute; left: ${neighborLeft}px; top: ${neighborTop}px; width: 2px; height: 2px"></a>
        </div>
      `;
    }

    it('returns false for an undersized neighbor less than minOffset away', () => {
      const checkArgs = checkSetup(tinyTargets(23, 0));

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.closeTo(checkContext._data.closestOffset, 22, 0.2);
    });

    it('returns false for an undersized neighbor diagonally less than minOffset away', () => {
      const checkArgs = checkSetup(tinyTargets(16, 16));

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.closeTo(checkContext._data.closestOffset, 21.2, 0.2);
    });

    it('uses the minOffset option to find neighbors', () => {
      const checkArgs = checkSetup(tinyTargets(32, 0), { minOffset: 40 });

      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.minOffset, 40);
      assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
    });

    it('returns true for an undersized neighbor minOffset away', () => {
      const checkArgs = checkSetup(tinyTargets(26, 0));

      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
      assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
    });

    it('ignores neighbors at least minOffset away, even with too many rects', () => {
      let rows = '';
      for (let i = 0; i < 100; i++) {
        rows += `
          <tr>
            <td><a href="#">A</a></td>
            <td><button>B</button></td>
            <td><button>C</button></td>
            <td><button>D</button></td>
          </tr>
        `;
      }
      const checkArgs = checkSetup(
        `<div><a href="#" id="target" style="display: inline-block; width:16px; height:16px;">x</a></div>` +
          `<div role="button" tabindex="0" style="display: inline-block; margin-top: 24px">` +
          `<table>${rows}</table>` +
          `</div>`
      );

      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
      assert.deepEqual(checkContext._data, {
        closestOffset: 24,
        minOffset: 24
      });
    });
  });

  describe('when neighbors are focusable but not tabbable', () => {
    it('returns undefined if all neighbors are not tabbable', () => {
      const checkArgs = checkSetup(
        `<a href="#" id="left" tabindex="-1" style="display: inline-block; width:16px; height:16px;">x</a>` +
          `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 4px">x</a>` +
          `<a href="#" id="right" tabindex="-1" style="display: inline-block; width:16px; height:16px;">x</a>`
      );
      assert.isUndefined(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.messageKey, 'nonTabbableNeighbor');
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 8, 0.2);

      const relatedIds = checkContext._relatedNodes.map(node => {
        return `#${node.id}`;
      });
      assert.deepEqual(relatedIds, ['#left', '#right']);
    });

    it('returns false if some but not all neighbors are not tabbable', () => {
      const checkArgs = checkSetup(
        `<a href="#" id="left" style="display: inline-block; width:16px; height:16px;">x</a>` +
          `<a href="#" id="target" style="display: inline-block; width:16px; height:16px; margin-right: 4px">x</a>` +
          `<a href="#" id="right" tabindex="-1" style="display: inline-block; width:16px; height:16px;">x</a>`
      );
      assert.isFalse(checkEvaluate.apply(checkContext, checkArgs));
      assert.isUndefined(checkContext._data.messageKey);
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 8, 0.2);

      const relatedIds = checkContext._relatedNodes.map(node => {
        return `#${node.id}`;
      });
      assert.deepEqual(relatedIds, ['#left', '#right']);
    });

    it('ignores a neighbour that only overlaps the clipped part of the target', () => {
      // Only 8px of the target is visible inside the overflow
      // container. The neighbour is laid out beside the container,
      // so it only overlaps the clipped part of the target.
      const checkArgs = checkSetup(html`
        <div style="position: relative; width: 400px">
          <div style="overflow-x: hidden; margin-inline-end: 52px">
            <div style="display: flex; width: 600px; height: 44px">
              <div style="flex: 0 0 340px"></div>
              <button
                id="target"
                style="flex: 0 0 auto; width: 62px; height: 44px"
              >
                Sort
              </button>
              <button
                id="outside"
                style="position: absolute; top: 0; right: 4px; width: 44px; height: 44px"
              >
                x
              </button>
            </div>
          </div>
        </div>
      `);
      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.minOffset, 24);
      assert.closeTo(checkContext._data.closestOffset, 24, 0.2);
    });

    it('returns true if the target is 10x the minOffset', () => {
      const checkArgs = checkSetup(
        `<a href="#" id="left" style="display: inline-block; width:16px; height:16px">x</a> ` +
          `<a href="#" id="target" style="display: inline-block; width:240px; height:240px; margin-right: 4px">x</a> ` +
          `<a href="#" id="right" style="display: inline-block; width:16px; height:16px;">x</a>`
      );
      assert.isTrue(checkEvaluate.apply(checkContext, checkArgs));
      assert.equal(checkContext._data.minOffset, 24);
      assert.equal(checkContext._data.messageKey, 'large');
    });
  });
});
