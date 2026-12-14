describe('axe.utils.parseCrossOriginStylesheet', () => {
  let dynamicDoc;
  let convertDataToStylesheet;

  beforeEach(() => {
    dynamicDoc = document.implementation.createHTMLDocument(
      'Dynamic document for testing axe.utils.parseCrossOriginStylesheet'
    );
    convertDataToStylesheet = axe.utils.getStyleSheetFactory(dynamicDoc);
  });

  afterEach(() => {
    dynamicDoc = undefined;
    convertDataToStylesheet = undefined;
  });

  it('returns cross-origin stylesheet', done => {
    const importUrl =
      'https://cdnjs.cloudflare.com/ajax/libs/skeleton/2.0.4/skeleton.css';
    const options = {
      rootNode: document,
      shadowId: undefined,
      convertDataToStylesheet: convertDataToStylesheet,
      rootIndex: 1
    };
    const priority = [1, 0];
    const importedUrls = [];
    const isCrossOriginRequest = true;

    axe.utils
      .parseCrossOriginStylesheet(
        importUrl,
        options,
        priority,
        importedUrls,
        isCrossOriginRequest
      )
      .then(data => {
        assert.isDefined(data);
        assert.isDefined(data.sheet);

        assert.equal(data.isCrossOrigin, isCrossOriginRequest);
        assert.deepEqual(data.priority, priority);

        assert.property(data.sheet, 'cssRules');
        assert.isAtLeast(data.sheet.cssRules.length, 1);

        axe.testUtils.assertStylesheet(
          data.sheet,
          '.container',
          '.container { position: relative; width: 100%; max-width: 960px; margin: 0px auto; padding: 0px 20px; box-sizing: border-box; }'
        );
        done();
      })
      .catch(err => {
        done(err);
      });
  });

  it('rejects when given url to fetch is not found', function (done) {
    this.timeout(axe.constants.preload.timeout + 1000);

    const importUrl =
      'https://make-up-a-website-that-does-not-exist.com/style.css';
    const options = {
      rootNode: document,
      shadowId: undefined,
      convertDataToStylesheet: convertDataToStylesheet,
      rootIndex: 1
    };
    const priority = [1, 0];
    const importedUrls = [];
    const isCrossOriginRequest = true;
    axe.utils
      .parseCrossOriginStylesheet(
        importUrl,
        options,
        priority,
        importedUrls,
        isCrossOriginRequest
      )
      .then(() => {
        done(
          new Error('Expected axe.utils.parseCrossOriginStylesheet to reject.')
        );
      })
      .catch(err => {
        assert.isNotNull(err);
        done();
      });
  });

  it('returns empty results when url is nullish', function (done) {
    this.timeout(axe.constants.preload.timeout + 1000);

    var importUrl = null;
    var options = {
      rootNode: document,
      shadowId: undefined,
      convertDataToStylesheet: convertDataToStylesheet,
      rootIndex: 1
    };
    var priority = [1, 0];
    var importedUrls = [];
    var isCrossOriginRequest = true;

    axe.utils
      .parseCrossOriginStylesheet(
        importUrl,
        options,
        priority,
        importedUrls,
        isCrossOriginRequest
      )
      .then(function (data) {
        assert.isUndefined(data);
        done();
      })
      .catch(function (err) {
        done(err);
      });
  });

  describe('abortRequests', () => {
    const { abortRequests } = axe._thisWillBeDeletedDoNotUse.utils;
    const originalXhr = window.XMLHttpRequest;
    let sent;

    // Never completes on its own, so only an abort or a test can settle it
    class PendingXhr extends EventTarget {
      open() {}
      send() {
        sent.push(this);
      }
      abort() {
        this.aborted = true;
        this.dispatchEvent(new Event('abort'));
        this.dispatchEvent(new ProgressEvent('loadend', { loaded: 0 }));
      }
    }

    function parse() {
      const options = {
        rootNode: document,
        convertDataToStylesheet,
        rootIndex: 1
      };
      return axe.utils.parseCrossOriginStylesheet(
        'https://example.com/styles.css',
        options,
        [1, 0],
        [],
        true
      );
    }

    beforeEach(() => {
      sent = [];
      window.XMLHttpRequest = PendingXhr;
    });

    afterEach(() => {
      window.XMLHttpRequest = originalXhr;
      axe._cache.clear();
    });

    it('cancels a request still in flight', async () => {
      const parsed = parse();
      assert.lengthOf(sent, 1);

      abortRequests();

      let rejected = false;
      await parsed.catch(() => {
        rejected = true;
      });
      assert.isTrue(rejected);
      assert.isTrue(sent[0].aborted);
    });

    it('does not abort a request that has already finished', async () => {
      const parsed = parse().catch(() => {});
      sent[0].dispatchEvent(new ProgressEvent('loadend', { loaded: 0 }));
      await parsed;

      abortRequests();

      assert.isUndefined(sent[0].aborted);
    });

    it('does nothing when no request has been made', () => {
      assert.doesNotThrow(() => abortRequests());
    });
  });
});
