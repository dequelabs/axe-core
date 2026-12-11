describe('axe.utils.preload', () => {
  const fixture = document.getElementById('fixture');

  beforeEach(() => {
    axe.setup(fixture);
  });

  it('returns `undefined` when `preload` option is set to false.', done => {
    const options = {
      preload: false
    };
    const actual = axe.utils.preload(options);
    actual
      .then(results => {
        assert.isUndefined(results);
        done();
      })
      .catch(error => {
        done(error);
      });
  });

  it('returns assets with `cssom`, verify result is same output from `preloadCssom` fn', done => {
    const options = {
      preload: {
        assets: ['cssom']
      }
    };
    const actual = axe.utils.preload(options);
    actual
      .then(results => {
        assert.isDefined(results);
        assert.property(results, 'cssom');

        axe.utils.preloadCssom(options).then(resultFromPreloadCssom => {
          assert.deepEqual(results.cssom, resultFromPreloadCssom);
          done();
        });
      })
      .catch(done);
  });

  describe('with cross-origin stylesheets', () => {
    const originalXhr = window.XMLHttpRequest;
    let requests;

    // Fails when the url includes "fail", otherwise never completes on its own
    class FakeXhr extends EventTarget {
      open(method, url) {
        this.url = url;
        this.aborted = false;
      }
      send() {
        requests.push(this);
        if (this.url.includes('fail')) {
          setTimeout(() => {
            this.dispatchEvent(new Event('error'));
            this.dispatchEvent(new ProgressEvent('loadend', { loaded: 0 }));
          });
        }
      }
      abort() {
        this.aborted = true;
        this.dispatchEvent(new Event('abort'));
        this.dispatchEvent(new ProgressEvent('loadend', { loaded: 0 }));
      }
    }

    function crossOriginSheet(href) {
      return {
        href,
        media: { mediaText: '' },
        get cssRules() {
          throw new Error('SecurityError');
        }
      };
    }

    function useStyleSheets(hrefs) {
      Object.defineProperty(document, 'styleSheets', {
        configurable: true,
        get: () => hrefs.map(crossOriginSheet)
      });
    }

    beforeEach(() => {
      requests = [];
      window.XMLHttpRequest = FakeXhr;
    });

    afterEach(() => {
      window.XMLHttpRequest = originalXhr;
      delete document.styleSheets;
    });

    it('cancels requests still in flight when preload times out', async () => {
      useStyleSheets(['https://example.com/pending.css']);

      let error;
      await axe.utils
        .preload({ preload: { assets: ['cssom'], timeout: 50 } })
        .catch(e => {
          error = e;
        });

      assert.match(error.message, /timed out/);
      assert.lengthOf(requests, 1);
      assert.isTrue(requests[0].aborted);
    });

    it('cancels requests still in flight when another stylesheet fails', async () => {
      useStyleSheets([
        'https://example.com/fail.css',
        'https://example.com/pending.css'
      ]);

      let rejected = false;
      await axe.utils.preload({ preload: { assets: ['cssom'] } }).catch(() => {
        rejected = true;
      });

      assert.isTrue(rejected);
      const pending = requests.find(r => r.url.includes('pending'));
      assert.isTrue(pending.aborted);
    });
  });

  describe('axe.utils.createPreloadController', () => {
    function fakeRequest() {
      const request = new EventTarget();
      request.abort = () => {
        request.aborted = true;
      };
      return request;
    }

    it('starts out not aborted', () => {
      const controller = axe.utils.createPreloadController();
      assert.isFalse(controller.isAborted());
    });

    it('aborts every tracked request', () => {
      const controller = axe.utils.createPreloadController();
      const first = fakeRequest();
      const second = fakeRequest();
      controller.track(first);
      controller.track(second);

      controller.abort();

      assert.isTrue(controller.isAborted());
      assert.isTrue(first.aborted);
      assert.isTrue(second.aborted);
    });

    it('does not abort a request that has already finished', () => {
      const controller = axe.utils.createPreloadController();
      const request = fakeRequest();
      controller.track(request);
      request.dispatchEvent(new Event('loadend'));

      controller.abort();

      assert.isUndefined(request.aborted);
    });
  });

  describe('axe.utils.shouldPreload', () => {
    it('should return true if preload configuration is valid', () => {
      const actual = axe.utils.shouldPreload({
        preload: {
          assets: ['cssom']
        }
      });
      assert.isTrue(actual);
    });

    it('should return true if preload is undefined', () => {
      const actual = axe.utils.shouldPreload({
        preload: undefined
      });
      assert.isTrue(actual);
    });

    it('should return true if preload is null', () => {
      const actual = axe.utils.shouldPreload({
        preload: null
      });
      assert.isTrue(actual);
    });

    it('should return true if preload is not set', () => {
      const actual = axe.utils.shouldPreload({});
      assert.isTrue(actual);
    });

    it('should return false if preload configuration is invalid', () => {
      const options = {
        preload: {
          errorProperty: ['cssom']
        }
      };
      const actual = axe.utils.shouldPreload(options);
      assert.isFalse(actual);
    });
  });

  describe('axe.utils.getPreloadConfig', () => {
    it('should return default assets if preload configuration is not set', () => {
      const actual = axe.utils.getPreloadConfig({}).assets;
      const expected = ['cssom', 'media'];
      assert.deepEqual(actual, expected);
    });

    it('should return default assets if preload options is set to true', () => {
      const actual = axe.utils.getPreloadConfig({}).assets;
      const expected = ['cssom', 'media'];
      assert.deepEqual(actual, expected);
    });

    it('should return default timeout value if not configured', () => {
      const actual = axe.utils.getPreloadConfig({}).timeout;
      const expected = 10000;
      assert.equal(actual, expected);
    });

    it('should throw error if requested asset type is not supported', () => {
      const options = {
        preload: {
          assets: ['some-unsupported-asset']
        }
      };
      const actual = () => {
        axe.utils.getPreloadConfig(options);
      };
      const expected = Error;
      assert.throws(actual, expected);
    });

    it('should remove any duplicate assets passed via preload configuration', () => {
      const options = {
        preload: {
          assets: ['cssom', 'cssom']
        }
      };
      const actual = axe.utils.getPreloadConfig(options);
      assert.property(actual, 'assets');
      assert.containsAllKeys(actual, ['assets', 'timeout']);
      assert.lengthOf(actual.assets, 1);
    });
  });
});
