const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { assert } = require('chai');
const { JSDOM } = require('jsdom');
const { markAll } = require('../lib/lock');

describe('convert-integration-fixture', () => {
  let refusal, convert, pin, check, runConvert, runCheck;
  before(async () => {
    ({ refusal, convert, pin, check, runConvert, runCheck } =
      await import('../../../../build/convert-integration-fixture.mjs'));
  });

  const docOf = source => new JSDOM(source).window.document;

  async function rejection(promise) {
    try {
      await promise;
    } catch (err) {
      return err.message;
    }
    throw new Error('should have thrown');
  }

  describe('refusal', () => {
    const plain = html => ({
      test: { rule: 'list', passes: [['#a']] },
      html,
      siblings: 1
    });

    it('accepts a plain fixture', () => {
      assert.isNull(refusal(plain('<ul id="a"><li>x</li></ul>')));
    });

    it('accepts empty scripts, as some fixtures put in lists', () => {
      assert.isNull(refusal(plain('<ul id="a"><script> </script></ul>')));
    });

    it('accepts a <title> inside an svg', () => {
      assert.isNull(refusal(plain('<svg id="a"><title>x</title></svg>')));
    });

    it('accepts an id repeated inside <template> content', () => {
      assert.isNull(
        refusal(plain('<p id="a"></p><template><p id="a"></p></template>'))
      );
    });

    it('refuses what needs a person', () => {
      const cases = [
        [{ ...plain('<p id="a">'), siblings: 2 }, /more than one JSON/],
        [{ ...plain('<p id="a">'), html: null }, /no HTML file/],
        [
          {
            ...plain('<iframe id="a">'),
            test: { passes: [['iframe', '#a']] }
          },
          /target in a frame/
        ],
        [
          { ...plain('<div id="h">'), test: { passes: [[['#h', 'p']]] } },
          /target in a shadow root/
        ],
        [
          { ...plain('<p id="a">'), test: { passes: [['#fixture > p']] } },
          /#fixture/
        ],
        [plain('<style>#fixture p {}</style><p id="a">'), /names #fixture/],
        [plain('<meta name="viewport"><p id="a">'), /<meta>/],
        [plain('<noscript><p id="a"></p></noscript>'), /<noscript>/],
        [
          plain('<div data-test-skip="x"><p id="a"></p></div>'),
          /already has the test page's/
        ],
        [plain('<p id="a" data-rule="other"></p>'), /already has/],
        [plain('<iframe src="x.html"></iframe><p id="a">'), /a frame/],
        [plain('<html><p id="a"></html>'), /full document/],
        [plain('<head></head><p id="a">'), /full document/],
        [plain('<body><p id="a"></body>'), /full document/],
        [plain('<base href="/"><p id="a">'), /full document/],
        [plain('<link rel="x"><p id="a">'), /full document/],
        [
          plain(
            '<div id="a"><template shadowrootmode="open"><p></p></template></div>'
          ),
          /declarative shadow root/
        ],
        [
          plain('<div id="a"><template shadowroot="open"></template></div>'),
          /declarative shadow root/
        ],
        [
          plain('<a id="a" href="http://localhost:9876/home">x</a>'),
          /localhost:9876/
        ],
        [plain('<script src="x.js"></script><p id="a">'), /script that runs/],
        [plain('<script>go()</script><p id="a">'), /script that runs/],
        [
          plain('<script><!--\nwindow.x = 1\n--></script><p id="a">'),
          /script that runs/
        ],
        [
          plain('<p id="a"></p><i id="b"></i><b id="b"></b>'),
          /repeats an id \(b\)/
        ]
      ];
      for (const [fixture, reason] of cases) {
        assert.match(refusal(fixture), reason, fixture.html);
      }
    });
  });

  describe('convert', () => {
    it('writes a full page with data-test and data-expect on each target', async () => {
      const page = await convert(
        {
          description: 'Lists pass',
          rule: 'list',
          passes: [['#a']],
          violations: [['ul:nth-child(2)']],
          incomplete: [['#c']]
        },
        '<ul id="a"></ul>\n<ul><div>x</div></ul>\n<input id="c" />\n'
      );
      assert.equal(
        page,
        [
          '<!doctype html>',
          '<html lang="en">',
          '  <head>',
          '    <title>Lists pass</title>',
          '  </head>',
          '  <body>',
          '    <ul id="a" data-test="#a" data-expect="passed"></ul>',
          '    <ul data-test="ul:nth-child(2)" data-expect="failed">',
          '      <div>x</div>',
          '    </ul>',
          '    <input id="c" data-test="#c" data-expect="incomplete" />',
          '  </body>',
          '</html>',
          ''
        ].join('\n')
      );
    });

    it('uses "<rule> test" as the title when there is no description', async () => {
      const page = await convert({ rule: 'x', passes: [['#a']] }, '<p id="a">');
      assert.equal(docOf(page).title, 'x test');
    });

    it('finds targets the way the JSON runner did, inside #fixture', async () => {
      const page = await convert(
        { rule: 'x', passes: [['div > p']] },
        '<div><p>one</p></div>'
      );
      assert.include(page, '<p data-test="div > p" data-expect="passed">');
      // the #fixture wrapper itself is not part of the snippet
      assert.equal(
        await rejection(
          convert({ rule: 'x', passes: [['div']] }, '<p id="a"></p>')
        ),
        'div matches 0 elements'
      );
    });

    it('escapes the title and the selector', async () => {
      const page = await convert(
        {
          description: '</title><b> & "c"',
          rule: 'x',
          passes: [['[title="a&b"]']]
        },
        '<p title="a&amp;b">x</p>'
      );
      const doc = docOf(page);
      assert.equal(doc.title, '</title><b> & "c"');
      assert.equal(
        doc.querySelector('p').getAttribute('data-test'),
        '[title="a&b"]'
      );
    });

    it('adds attributes after the last one', async () => {
      const page = await convert(
        { rule: 'x', passes: [['#a']] },
        '<img id="a" src="foo/" />'
      );
      assert.include(
        page,
        '<img id="a" src="foo/" data-test="#a" data-expect="passed" />'
      );
    });

    it('never changes an unquoted value that ends in a slash', async () => {
      // Adding attributes before the "/" would turn src=foo/ into src="foo";
      // after it, prettier can't format the tag, so a person has to look
      assert.isString(
        await rejection(
          convert({ rule: 'x', passes: [['#a']] }, '<img id=a src=foo/>')
        )
      );
    });

    it('adds attributes after the tag name of an element without any', async () => {
      const page = await convert(
        { rule: 'x', passes: [['br']] },
        '<p>a<br/>b</p>'
      );
      assert.include(page, 'a<br data-test="br" data-expect="passed" />b');
    });

    it('drops a byte order mark', async () => {
      const page = await convert(
        { rule: 'x', passes: [['#a']] },
        '\uFEFF<p id="a"></p>'
      );
      assert.notInclude(page, '\uFEFF');
      assert.include(page, '<p id="a" data-test="#a" data-expect="passed">');
    });

    it('loads the testutils elements after the snippet that uses them', async () => {
      for (const tag of ['testutils-element', 'testutils-form-element']) {
        const page = await convert(
          { rule: 'x', passes: [['#a']] },
          `<${tag} id="a"></${tag}>`
        );
        assert.match(
          page,
          new RegExp(
            `</${tag}>\\n\\s*<script src="/test/testutils-elements.js"></script>\\n\\s*</body>`
          ),
          tag
        );
      }
      const without = await convert(
        { rule: 'x', passes: [['#a']] },
        '<p id="a"></p>'
      );
      assert.notInclude(without, 'testutils-elements.js');
      const upper = await convert(
        { rule: 'x', passes: [['#a']] },
        '<TESTUTILS-ELEMENT id="a"></TESTUTILS-ELEMENT>'
      );
      assert.include(upper, 'testutils-elements.js');
    });

    it('refuses a target that matches no element, or more than one', async () => {
      for (const [selector, count] of [
        ['#nope', 0],
        ['p', 2]
      ]) {
        assert.equal(
          await rejection(
            convert({ rule: 'x', passes: [[selector]] }, '<p></p><p></p>')
          ),
          `${selector} matches ${count} elements`
        );
      }
    });

    it('puts the attributes on each target, whatever the order', async () => {
      const page = await convert(
        { rule: 'x', passes: [['#b']], violations: [['#a']] },
        '<p id="a"></p><p id="b"></p>'
      );
      assert.include(page, '<p id="a" data-test="#a" data-expect="failed">');
      assert.include(page, '<p id="b" data-test="#b" data-expect="passed">');
    });

    it('never matches a target outside the snippet', async () => {
      assert.equal(
        await rejection(convert({ rule: 'x', passes: [['body']] }, '<p></p>')),
        'body matches 0 elements'
      );
    });

    it('refuses a target listed twice', async () => {
      assert.equal(
        await rejection(
          convert(
            { rule: 'x', passes: [['#a']], violations: [['#a']] },
            '<p id="a"></p>'
          )
        ),
        '#a is listed more than once'
      );
    });

    it('refuses a target that is not in the source', async () => {
      assert.match(
        await rejection(
          convert(
            { rule: 'x', passes: [['tbody']] },
            '<table><tr><td>x</td></tr></table>'
          )
        ),
        /tbody is an element the parser added/
      );
    });
  });

  describe('pin', () => {
    const page = [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <title>t</title>',
      '  </head>',
      '  <body>',
      '    <ul id="a" data-test="#a" data-expect="passed"></ul>',
      '    <div><ul></ul></div>',
      '    <div id="d"><ul></ul></div>',
      '    <template><p></p></template>',
      '  </body>',
      '</html>',
      ''
    ].join('\n');

    // What the runner reports for an element of the page marked by markAll()
    function reported(source, selector, type) {
      const doc = docOf(markAll(source));
      const el = doc.querySelector(selector);
      return {
        type,
        lockAt: el.getAttribute('data-lock-at'),
        tag: el.outerHTML
      };
    }

    it('pins each unmatched result with its type, named by its place', async () => {
      const { source, pinned } = await pin(page, [
        reported(page, 'div:not([id]) > ul', 'incomplete'),
        reported(page, '#d > ul', 'failed')
      ]);
      const doc = docOf(source);
      const first = doc.querySelector('div:not([id]) > ul');
      assert.equal(first.getAttribute('data-expect'), 'incomplete');
      assert.equal(
        first.getAttribute('data-test'),
        'body > div:nth-child(2) > ul:nth-child(1)'
      );
      assert.equal(
        doc.querySelector('#d > ul').getAttribute('data-test'),
        '#d > ul:nth-child(1)'
      );
      assert.deepEqual(pinned, [
        {
          title: 'body > div:nth-child(2) > ul:nth-child(1)',
          expect: 'incomplete'
        },
        { title: '#d > ul:nth-child(1)', expect: 'failed' }
      ]);
      // the element the JSON file listed is left as it was
      assert.equal(doc.querySelector('#a').getAttribute('data-test'), '#a');
    });

    it('names an element at the top of <template> content', async () => {
      const marked = docOf(markAll(page));
      const p = marked.querySelector('template').content.querySelector('p');
      const { source, pinned } = await pin(page, [
        { type: 'passed', lockAt: p.getAttribute('data-lock-at'), tag: '<p>' }
      ]);
      assert.deepEqual(pinned, [{ title: 'p', expect: 'passed' }]);
      assert.include(source, '<p data-test="p" data-expect="passed"></p>');
    });

    it('keeps the titles on a page unique', async () => {
      const taken = page.replace(
        'data-test="#a"',
        'data-test="body > div:nth-child(2) > ul:nth-child(1)"'
      );
      const { pinned } = await pin(taken, [
        reported(taken, 'div:not([id]) > ul', 'passed')
      ]);
      assert.equal(
        pinned[0].title,
        'body > div:nth-child(2) > ul:nth-child(1) (2)'
      );
    });

    it('pins a page that starts with a byte order mark', async () => {
      const bom = '\uFEFF' + page;
      const { source } = await pin(bom, [reported(bom, '#d > ul', 'failed')]);
      const ul = docOf(source).querySelector('#d > ul');
      assert.equal(ul.getAttribute('data-expect'), 'failed');
      assert.equal(ul.getAttribute('data-test'), '#d > ul:nth-child(1)');
    });

    it('formats the page it pins', async () => {
      const { source } = await pin(page, [
        reported(page, 'div:not([id]) > ul', 'incomplete')
      ]);
      assert.include(
        source,
        [
          '    <div>',
          '      <ul',
          '        data-test="body > div:nth-child(2) > ul:nth-child(1)"',
          '        data-expect="incomplete"',
          '      ></ul>',
          '    </div>'
        ].join('\n')
      );
    });

    it('refuses two results for one element', async () => {
      const result = reported(page, 'div:not([id]) > ul', 'failed');
      assert.match(
        await rejection(pin(page, [result, { ...result, type: 'incomplete' }])),
        /has more than one result/
      );
    });

    it('refuses a result it cannot trace to the source', async () => {
      assert.match(
        await rejection(
          pin(page, [{ type: 'passed', lockAt: '3', tag: '<ul>' }])
        ),
        /cannot find <ul> in the source/
      );
      assert.match(
        await rejection(
          pin(page, [{ type: 'passed', lockAt: null, tag: '<ul>' }])
        ),
        /cannot find/
      );
    });
  });

  describe('check', () => {
    const page =
      '<!doctype html><html><body>' +
      '<p id="a" data-test="#a" data-expect="passed"></p>' +
      '<p id="b" data-test="#b" data-expect="failed"></p>' +
      '<p id="c" data-test="#c" data-expect="incomplete"></p>' +
      '<i data-expect="passed"></i>' +
      '</body></html>';

    it('passes when every target has its result, and lists the others', () => {
      assert.deepEqual(
        check({ passes: [['#a']], violations: [['#b']] }, page),
        {
          problems: [],
          extra: ['#c: incomplete', 'body > i:nth-child(4): passed']
        }
      );
    });

    it('reports a target with another result, that is gone, or that is not one element', () => {
      assert.deepEqual(
        check({ passes: [['#a'], ['#b'], ['#gone'], ['p']] }, page).problems,
        [
          '#b: expected passed, the page has failed',
          '#gone matches 0 elements',
          'p matches 3 elements'
        ]
      );
    });
  });

  describe('the command line', function () {
    this.timeout(20000);
    let root, lines;
    const log = line => lines.push(line);
    const rules = (...parts) =>
      path.join(root, 'test/integration/rules', ...parts);
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(rules(file)), { recursive: true });
      fs.writeFileSync(rules(file), text);
    };
    const fixture = (rule, name, json, html) => {
      write(`${rule}/${name}.json`, JSON.stringify({ rule, ...json }));
      write(`${rule}/${name}.html`, html);
    };
    const exists = file => fs.existsSync(rules(file));

    beforeEach(() => {
      root = fs.mkdtempSync(path.join(os.tmpdir(), 'convert-fixture-'));
      lines = [];
      fixture('plain', 'plain', { passes: [['#a']] }, '<p id="a"></p>\n');
      fixture(
        'refused',
        'refused',
        { passes: [['#a']] },
        '<meta name="x"><p id="a"></p>\n'
      );
      fixture('broken', 'broken', { passes: [['#gone']] }, '<p></p>\n');
      fixture('taken', 'taken', { passes: [['#a']] }, '<p id="a"></p>\n');
      write('taken/taken.test.html', 'by hand\n');
      // --all looks only in folders
      write('README.md', 'not a rule\n');
    });

    afterEach(() => {
      fs.rmSync(root, { recursive: true, force: true });
    });

    it('converts what it can and keeps the rest', async () => {
      const hasFailed = await runConvert(['--all'], { root, log });
      assert.isTrue(hasFailed, 'a fixture that failed fails the run');
      assert.isTrue(exists('plain/plain.test.html'));
      assert.isFalse(exists('plain/plain.json'));
      assert.isFalse(exists('plain/plain.html'));
      for (const kept of [
        'refused/refused.json',
        'refused/refused.html',
        'broken/broken.json',
        'broken/broken.html',
        'taken/taken.json'
      ]) {
        assert.isTrue(exists(kept), kept);
      }
      assert.equal(
        fs.readFileSync(rules('taken/taken.test.html'), 'utf8'),
        'by hand\n'
      );
      assert.deepEqual(lines, [
        'failed test/integration/rules/broken/broken.json: #gone matches 0 elements',
        'converted test/integration/rules/plain/plain.json',
        'skipped test/integration/rules/refused/refused.json: it has a <meta> element',
        'skipped test/integration/rules/taken/taken.json: taken.test.html already exists',
        'converted: 1'
      ]);
    });

    it('converts the fixtures named by rule or by JSON file', async () => {
      fixture('other', 'other', { passes: [['#a']] }, '<p id="a"></p>\n');
      const hasFailed = await runConvert(
        ['plain', 'test/integration/rules/other/other.json'],
        { root, log }
      );
      assert.isFalse(hasFailed);
      assert.isTrue(exists('plain/plain.test.html'));
      assert.isTrue(exists('other/other.test.html'));
      assert.isTrue(exists('broken/broken.json'));
    });

    it('keeps a fixture whose targets name other elements in the page', async () => {
      // Inside #fixture "div > i" is the snippet's <i>; the page has no <div>
      fixture('wrapped', 'wrapped', { passes: [['div > i']] }, '<i>y</i>\n');
      const hasFailed = await runConvert(['wrapped'], { root, log });
      assert.isTrue(hasFailed);
      assert.isFalse(exists('wrapped/wrapped.test.html'));
      assert.isTrue(exists('wrapped/wrapped.json'));
      assert.include(
        lines,
        'failed test/integration/rules/wrapped/wrapped.json: div > i matches 0 elements'
      );
    });

    describe('--pin', () => {
      // A runPages() that reports, on each page, the results in `results`
      // (selector to type) as unmatched, found through markAll()'s marks.
      // Any other report is passed on as it is, shaped as page.js shapes it
      function fakeRunPages(reports) {
        return async (pages, { transform }) =>
          pages.map(({ file, rule }) => {
            if (!reports[file].results) {
              return { file, rule, report: reports[file] };
            }
            const report = { tests: [], expectations: [], ...reports[file] };
            const doc = docOf(
              transform(fs.readFileSync(path.join(root, file), 'utf8'))
            );
            const unmatched = Object.entries(report.results).map(
              ([selector, type]) => {
                const el = doc.querySelector(selector);
                return {
                  type,
                  lockAt: el.getAttribute('data-lock-at'),
                  tag: el.outerHTML
                };
              }
            );
            return { file, rule, report: { ...report, unmatched, errors: [] } };
          });
      }

      beforeEach(() => {
        for (const rule of ['fatal', 'skipped', 'errors', 'clean']) {
          fixture(rule, rule, { passes: [['#a']] }, '<p id="a"></p>\n');
        }
        fixture(
          'plain',
          'plain',
          { passes: [['#a']] },
          '<p id="a"></p><b></b>\n'
        );
      });

      it('pins what each page reports, and reports pages it cannot pin', async () => {
        const page = rule => `test/integration/rules/${rule}/${rule}.test.html`;
        const hasFailed = await runConvert(
          ['plain', 'fatal', 'skipped', 'errors', 'clean', '--pin'],
          {
            root,
            log,
            runPages: fakeRunPages({
              [page('plain')]: { results: { b: 'incomplete' } },
              [page('fatal')]: { fatal: 'axe did not load' },
              [page('skipped')]: { skipped: 'x is deprecated and disabled' },
              [page('errors')]: {
                tests: [],
                expectations: [],
                unmatched: [],
                errors: [{ message: 'duplicate id "a"' }]
              },
              [page('clean')]: { results: {} }
            })
          }
        );
        assert.isTrue(hasFailed);
        const pinned = docOf(
          fs.readFileSync(rules('plain/plain.test.html'), 'utf8')
        ).querySelector('b');
        assert.equal(pinned.getAttribute('data-expect'), 'incomplete');
        assert.includeMembers(lines, [
          `pinned ${page('plain')}: body > b:nth-child(2): incomplete`,
          `not pinned ${page('fatal')}: axe did not load`,
          `not run ${page('skipped')}: x is deprecated and disabled`,
          `not pinned ${page('errors')}: duplicate id "a"`
        ]);
        assert.notInclude(lines.join('\n'), page('clean') + ':');
        for (const rule of ['plain', 'skipped', 'clean']) {
          assert.isTrue(exists(`${rule}/${rule}.test.html`), rule);
          assert.isFalse(exists(`${rule}/${rule}.json`), rule);
        }
        // a page that could not be pinned is taken back, and its pair kept
        for (const rule of ['fatal', 'errors']) {
          assert.isFalse(exists(`${rule}/${rule}.test.html`), rule);
          assert.isTrue(exists(`${rule}/${rule}.json`), rule);
          assert.isTrue(exists(`${rule}/${rule}.html`), rule);
          assert.include(
            lines,
            `kept test/integration/rules/${rule}/${rule}.json: its page could not be pinned`
          );
        }
      });

      it('keeps every pair when the pages cannot be run at all', async () => {
        const hasFailed = await runConvert(['plain', 'clean', '--pin'], {
          root,
          log,
          runPages: async () => {
            throw new Error('axe.js is missing: run `pnpm run build` first');
          }
        });
        assert.isTrue(hasFailed);
        assert.include(
          lines,
          'not pinned: axe.js is missing: run `pnpm run build` first'
        );
        for (const rule of ['plain', 'clean']) {
          assert.isFalse(exists(`${rule}/${rule}.test.html`), rule);
          assert.isTrue(exists(`${rule}/${rule}.json`), rule);
        }
      });

      it('fails a page with a result it cannot trace to the source', async () => {
        const file = 'test/integration/rules/clean/clean.test.html';
        const hasFailed = await runConvert(['clean', '--pin'], {
          root,
          log,
          runPages: fakeRunPages({
            [file]: {
              tests: [],
              expectations: [],
              unmatched: [{ type: 'passed', lockAt: null, tag: '<p>' }],
              errors: []
            }
          })
        });
        assert.isTrue(hasFailed);
        assert.include(
          lines,
          `not pinned ${file}: cannot find <p> in the source`
        );
      });

      it('fails a page where a listed target gives another result', async () => {
        const file = 'test/integration/rules/plain/plain.test.html';
        const hasFailed = await runConvert(['plain', '--pin'], {
          root,
          log,
          runPages: fakeRunPages({
            [file]: {
              results: { b: 'incomplete' },
              tests: [{ title: '#a' }],
              expectations: [
                {
                  test: 0,
                  attrs: { 'data-expect': 'passed' },
                  results: [{ type: 'incomplete' }]
                }
              ]
            }
          })
        });
        assert.isTrue(hasFailed);
        assert.include(
          lines,
          `not pinned ${file}: #a: expected passed, got incomplete`
        );
        assert.isFalse(exists('plain/plain.test.html'));
        assert.isTrue(exists('plain/plain.json'));
      });
    });

    describe('--check', () => {
      const git = (...args) =>
        execFileSync(
          'git',
          [
            '-c',
            'user.name=t',
            '-c',
            'user.email=t@example.com',
            '-c',
            'commit.gpgsign=false',
            '-c',
            'core.hooksPath=/dev/null',
            ...args
          ],
          { cwd: root, encoding: 'utf8' }
        );

      beforeEach(() => {
        // its hand-written page does not match its JSON file
        fs.rmSync(rules('taken'), { recursive: true });
        git('init', '-q');
        git('add', '-A');
        git('commit', '-q', '--no-verify', '-m', 'fixtures');
      });

      it('confirms every converted page against the JSON files at a ref', async () => {
        await runConvert(['plain'], { root, log });
        lines = [];
        assert.isFalse(runCheck(['--check', 'HEAD'], { root, log }));
        assert.deepEqual(lines, [
          'checked test/integration/rules/plain/plain.test.html: 1 targets',
          'pages checked: 1'
        ]);
      });

      it('lists data-expect elements the JSON file did not', async () => {
        await runConvert(['plain'], { root, log });
        const file = rules('plain/plain.test.html');
        fs.writeFileSync(
          file,
          fs
            .readFileSync(file, 'utf8')
            .replace(
              '</body>',
              '<b data-test="b" data-expect="failed"></b></body>'
            )
        );
        lines = [];
        assert.isFalse(runCheck(['--check', 'HEAD'], { root, log }));
        assert.deepEqual(lines, [
          'not in the JSON file test/integration/rules/plain/plain.test.html: b: failed',
          'checked test/integration/rules/plain/plain.test.html: 1 targets',
          'pages checked: 1'
        ]);
      });

      it('reports a page that lost a target', async () => {
        await runConvert(['plain'], { root, log });
        const file = rules('plain/plain.test.html');
        fs.writeFileSync(
          file,
          fs.readFileSync(file, 'utf8').replace('data-expect="passed"', '')
        );
        lines = [];
        assert.isTrue(runCheck(['--check', 'HEAD', 'plain'], { root, log }));
        assert.include(
          lines,
          'problem test/integration/rules/plain/plain.test.html: #a: expected passed, the page has null'
        );
      });

      it('reports a fixture that is gone without a page', async () => {
        fs.rmSync(rules('refused'), { recursive: true });
        lines = [];
        assert.isTrue(runCheck(['--check', 'HEAD', 'refused'], { root, log }));
        assert.include(
          lines,
          'problem test/integration/rules/refused/refused.json: it is gone, and there is no test/integration/rules/refused/refused.test.html'
        );
      });

      it('checks only the rules it is given', async () => {
        await runConvert(['plain'], { root, log });
        fs.rmSync(rules('refused'), { recursive: true });
        lines = [];
        assert.isFalse(runCheck(['--check', 'HEAD', 'plain'], { root, log }));
        assert.include(lines, 'pages checked: 1');
      });
    });
  });
});
