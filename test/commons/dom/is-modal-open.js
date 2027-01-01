describe('dom.isModalOpen', () => {
  const html = axe.testUtils.html;

  const fixtureSetup = axe.testUtils.fixtureSetup;
  const isModalOpen = axe.commons.dom.isModalOpen;
  const dialogElSupport =
    typeof document.createElement('dialog').open !== 'undefined';

  it('returns true if there is a visible element with role=dialog', () => {
    fixtureSetup('<div role="dialog">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  it('returns true if there is a visible element with aria-modal=true', () => {
    fixtureSetup('<div aria-modal="true">Modal</div>');
    assert.isTrue(isModalOpen());
  });

  (dialogElSupport ? it : xit)(
    'returns true if there is a visible dialog element',
    () => {
      fixtureSetup('<dialog open><div>Modal</div></dialog>');
      assert.isTrue(isModalOpen());
    }
  );

  it('returns true if there is a visible absolutely positioned element with >= 75% width/height', () => {
    fixtureSetup(
      '<div style="position: absolute; top: 0; bottom: 0; left: 0; right: 0">Modal</div>'
    );
    assert.isTrue(isModalOpen());
  });

  it('returns true if there is a visible absolutely positioned element with >= 75% width/height and is not the top most element', () => {
    fixtureSetup(html`
      <div
        style="position: fixed; top: 0; bottom: 0; width: 100%; height: 100%; z-index: 99999; background: rgba(0,0,0,0.5);"
      >
        <div
          style="display: flex; align-items: center; justify-content: center; height: 100%;"
        >
          <div style="padding: 2rem; border: 1px solid; background: white;">
            Modal
          </div>
        </div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true if modal opens like a drawer', () => {
    fixtureSetup(html`
      <div
        style="position: fixed; top: 0; bottom: 0; width: 100%; height: 100%; z-index: 99999; background: rgba(0,0,0,0.5);"
      >
        <div style="width: 25%; height: 100%;">
          <div
            style="padding: 2rem; border-right: 1px solid; background: white; height: 100%;"
          >
            Modal
          </div>
        </div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns undefined for a fixed background behind a short page', () => {
    fixtureSetup(html`
      <style>
        body {
          margin: 0;
          height: 5vh;
        }
      </style>
      <div
        style="position: fixed; inset: 0; z-index: -1; background: black;"
      ></div>
      <div>Page content</div>
    `);
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined for an overlay inside a negative stacking context', () => {
    fixtureSetup(html`
      <div style="position: relative; z-index: -1;">
        <div style="position: fixed; inset: 0; z-index: 1;"></div>
      </div>
      <div style="height: 300vh;">Page content</div>
    `);
    assert.isUndefined(isModalOpen());
  });

  it('returns true for a negative z-index backdrop inside a foreground modal', () => {
    fixtureSetup(html`
      <div style="position: fixed; z-index: 1;">
        <div style="position: fixed; inset: 0; z-index: -1;"></div>
        <button>Close</button>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true for a backdrop in a translated container above the page', () => {
    fixtureSetup(html`
      <button style="position: absolute;">Page content</button>
      <div style="translate: 0; width: 100vw; height: 100vh;">
        <div style="position: fixed; inset: 0; z-index: -1;"></div>
        <button>Close</button>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true when a display: contents wrapper has a negative z-index', () => {
    fixtureSetup(html`
      <button>Page content</button>
      <div style="display: contents; position: relative; z-index: -1;">
        <div style="position: fixed; inset: 0; z-index: 1;">Modal</div>
      </div>
    `);
    assert.isTrue(isModalOpen());
  });

  it('returns true for a backdrop below a form named body', () => {
    fixtureSetup(html`
      <div style="position: fixed; inset: 0; z-index: 1;"></div>
      <form name="body" style="position: fixed; inset: 35%; z-index: 2;">
        <button>Close</button>
      </form>
    `);
    assert.isTrue(isModalOpen());
  });

  ['visibility: visible', 'visibility: hidden', 'pointer-events: none'].forEach(
    bodyStyle => {
      it(`returns true for a backdrop below body::before when body has ${bodyStyle}`, () => {
        fixtureSetup(html`
          <style>
            body {
              min-height: 100vh;
              ${bodyStyle};
            }
            body::before {
              content: 'Preview';
              position: fixed;
              inset: 10%;
              z-index: 2;
              visibility: visible;
              pointer-events: auto;
            }
          </style>
          <div
            style="position: fixed; inset: 0; z-index: 1; visibility: visible; pointer-events: auto;"
          >
            Modal
          </div>
        `);
        assert.isTrue(isModalOpen());
      });
    }
  );

  it('returns undefined if there is no modal', () => {
    fixtureSetup('<div>Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if there is a hidden element with role=dialog', () => {
    fixtureSetup('<div role="dialog" style="display: none">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  it('returns undefined if there is a hidden element with aria-modal=true', () => {
    fixtureSetup('<div aria-modal="true" style="display: none">Modal</div>');
    assert.isUndefined(isModalOpen());
  });

  (dialogElSupport ? it : xit)(
    'returns undefined if there is a hidden dialog element',
    () => {
      fixtureSetup('<dialog><div>Modal</div></dialog>');
      assert.isUndefined(isModalOpen());
    }
  );

  it('returns undefined if there is a visible absolutely positioned element with < 75% width/height', () => {
    fixtureSetup(
      '<div style="position: fixed; top: 0; bottom: 0; width: 50%; height: 50%; margin: 0 auto; transform: translateY(-50%);>Modal</div>'
    );
    assert.isUndefined(isModalOpen());
  });
});
