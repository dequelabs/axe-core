# Rule Integration Tests

Rule integration tests run one axe-core rule against an HTML page and check the result on each element. There are two formats while the fixtures move from the first to the second ([#5636](https://github.com/dequelabs/axe-core/issues/5636)):

- **HTML test pages** (`<rule>/<name>.test.html`): a full page with the expected results written on the elements. Use this format for new tests.
- **JSON fixtures** (`<rule>/<name>.html` plus `<rule>/<name>.json`): an HTML snippet with a separate list of expected selectors.

## HTML test pages

Each `test/integration/rules/<rule>/**/*.test.html` is loaded as a whole page in a real browser, with scripts, `<head>` content, declarative shadow DOM and frames. axe runs once on the whole page with the folder's rule, and each element is checked against its `data-` attributes:

```html
<div data-test="link inside a disabled fieldset is still focusable">
  <div
    id="link-fieldset"
    aria-hidden="true"
    data-expect="failed"
    data-expect-message-partial='tabindex="-1", not be hidden with aria-hidden'
  >
    <fieldset disabled><a href="#">Link</a></fieldset>
  </div>
</div>
```

| Attribute                     | Meaning                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-test="title"`           | A test. Its title is the test name. It holds one or more expectations: on itself or on elements inside it, including inside shadow roots and frames.                                  |
| `data-test-skip="reason"`     | A known gap: the test is reported as pending with the reason and is not asserted. Put it next to `data-test` to keep the title, or use it alone, when the reason is the title.        |
| `data-expect`                 | The element's result: `passed`, `failed`, `incomplete` or `inapplicable` (no result for the rule).                                                                                    |
| `data-expect-not`             | Any result except this one.                                                                                                                                                           |
| `data-expect-message`         | The failure summary includes this text.                                                                                                                                               |
| `data-expect-message-partial` | The failure summary includes every comma-separated phrase.                                                                                                                            |
| `data-expect-check`           | Check data, as YAML keyed by check id, matched partially: `target-offset: { closestOffset: 0, minOffset: 24 }`. Keys not listed are ignored.                                          |
| `data-goal`                   | The result we would like. It is not asserted, but it claims the element, so a result there does not count as unexpected. See [Goals and the lock script](#goals-and-the-lock-script). |
| `data-rule`                   | Check this element against another rule instead of the folder's.                                                                                                                      |

The rules are strict:

- Every element the folder's rule reports (passed, failed or incomplete) must have an expectation.
- Each element can have one result per rule, and ids are unique within each document and shadow root.
- An element's expectations are for one rule: the folder's rule, or the one `data-rule` names. When the folder's rule reports an element whose `data-rule` names another rule, that result has no expectation, which is an error.
- Every expectation sits in a `data-test` or `data-test-skip` element, and every test has at least one expectation. Test titles are unique on a page.
- An unknown `data-expect-*`, `data-test-*`, `data-goal-*` or `data-rule-*` attribute is an error, so a typo can't silently turn a check off.
- A rule that throws an error fails the page. axe reports it as incomplete, but it never counts as an expected `incomplete`.

Frames are ordinary `<iframe src>` pages next to the test page (for example in a `frames/` folder); give them a name that doesn't end in `.test.html`. The test server adds `axe.js` to every `.html` page it serves from `test/`, so pages and frames don't load it themselves. Frames must be same-origin. A frame that did not load (including a `loading="lazy"` frame out of view), or whose `src` is a missing page or one outside `test/`, is an error; so are tests and expectations in a frame axe doesn't run in (`srcdoc`).

The custom elements the unit tests use, `testutils-element` and `testutils-form-element`, work on a page that loads their definitions with `<script src="/test/testutils-elements.js"></script>` as the last element of its `<body>`, after the elements, so that their `with-aria-*` idrefs resolve.

A failure names the element and its source line (for an element without an id, the line of its test):

```
#violation3 (test/integration/rules/aria-hidden-focus/aria-hidden-focus.test.html:96): expected passed, got failed
```

### Goals and the lock script

`data-goal` records the result a rule should reach, next to what it does today. A goal is never asserted. After the tests, the runner reports how many goals are reached, lists those that are not, and lists goals that no `data-expect` pins yet. For a page with two goals, one of them reached, it looks like this (an illustration: the aria-hidden-focus page has no goals):

```
goals reached: 1 of 2
  not reached: #slotted-input (test/integration/rules/aria-hidden-focus/aria-hidden-focus.test.html:212): passed, got incomplete
not pinned by data-expect: 1 (run pnpm run test:integration:rules-html:lock to pin them)
  not pinned: #slotted-input (test/integration/rules/aria-hidden-focus/aria-hidden-focus.test.html:212)
```

To pin the results, run the lock script (name rules to limit it, as arguments or in `HTML_TEST_RULES`):

```sh
pnpm run test:integration:rules-html:lock aria-hidden-focus
```

It runs the pages and, for every goal, writes the result axe reported as `data-expect` (it replaces `data-expect-not`). A goal that is not reached stays, so `data-expect-not="failed" data-goal="passed"` becomes `data-expect="incomplete" data-goal="passed"`. A goal that is reached is dropped, leaving `data-expect="passed"`. So a change that reaches a goal shows up as a small diff on that element, and a change that moves away from it fails the test.

To find each goal again, the test server marks every `data-goal` element with a `data-lock-at` attribute (its offset in the file) before the browser loads the page, so the result is written on the right element even when a script moved it. The script only edits those three attributes and leaves the rest of the file alone; run `pnpm run fmt` afterwards if a line got long. It refuses, and exits 1, when it would hide a problem:

- the page has errors (a rule that threw, for example), so none of its goals are locked;
- an element's expectation fails for another reason: a regression is never written down as the new expectation, and neither is a change that doesn't reach the goal (from `failed` to `incomplete` when the goal is `passed`, say);
- an element whose other expectations (`data-expect-message`, `data-expect-check`) would still fail once it is locked;
- an element with more than one result;
- an element that is not in the source (a script built it), or whose `data-expect`, `data-expect-not` or `data-goal` a script changed;
- an element in a frame page loaded more than once, when the loads give different results;
- an element that writes `data-expect`, `data-expect-not` or `data-goal` twice.

Pin those by hand. Goals in a `data-test-skip` test are neither counted nor locked.

### Adding cases: append them at the bottom

Add new tests at the end of the page's `<body>`, never between existing ones (but before the `testutils-elements.js` script, on a page that has one). `.gitattributes` gives `*.test.html` the `merge=union` driver, so when two branches each add cases to the same page, a local `git merge` keeps both without a conflict. GitHub's pull request page ignores `merge=union`, so it still shows a conflict there; merge the base branch locally to resolve it.

`merge=union` never reports a conflict, also when both branches changed the same lines (both locked the same goal, say): it keeps both versions, one after the other, which can duplicate an element or break the markup. After merging, rebasing or cherry-picking a change to a page that the other side also changed, read the merged page, then run it; a duplicated element with an id fails as a duplicate id.

### Running the pages

To run the pages, build axe first, then:

```sh
pnpm run build
pnpm run test:integration:rules-html
```

`WTR_BROWSER=firefox` runs them in Firefox (Chrome is the default; `firefox-nightly` works too, as for the unit tests), and `HTML_TEST_RULES=aria-hidden-focus,image-alt` runs only some rules. `CHROME_BIN`, `CHROMEDRIVER_BIN`, `FIREFOX_BIN`, `FIREFOX_NIGHTLY_BIN` and `GECKODRIVER_BIN` work as they do for the other browser tests. The runner's own tests are `pnpm run test:integration:rules-html:runner`. The runner lives in [test/integration/html-runner](../html-runner/).

## JSON fixtures

To run the rule integration tests, run `pnpm run test:unit:integration`. You can run and debug the tests in a non-headless browser by running `pnpm run test:debug`. You can either use that browser's debugger or attach an external debugger on port 9765; [a VS Code launch profile](../../../.vscode/launch.json) is provided.

When the tests are run, each JSON file is converted into a test suite file using [a pretest step](../../../build/generate-integration-tests.js) and [runner.js](./runner.js) as the test suite template.

The JSON file for a rule integration test contains the following information:

- `description` - string(required). The title of the test. Used in the `describe` block of the test suite
- `rule` - string(required) The axe-core rule to run
- `violations` array(optional). List of axe-core selectors of nodes that should return as Violations
- `passes` array(optional). List of axe-core selectors of nodes that should return as Passes
- `incomplete` array(optional). List of axe-core selectors of nodes that should return as Needs Review

The JSON file should have at least one of the `violations`, `passes`, or `incomplete` arrays. Only the arrays a JSON file lists are checked: a node found in a listed array that is not explicitly listed fails the test, but results of a type the file doesn't list are not checked.

### Converting a fixture to a test page

[build/convert-integration-fixture.mjs](../../../build/convert-integration-fixture.mjs) turns `<name>.html` plus `<name>.json` into `<name>.test.html` and deletes the pair. Each listed element gets a `data-test` (its old selector) and a `data-expect`, and the page is formatted with prettier. `--pin` loads the pages in a browser, so build axe first:

```sh
node build/convert-integration-fixture.mjs --pin <rule>...
node build/convert-integration-fixture.mjs --check origin/develop <rule>...
```

`--pin` pins each result a new page reports that the JSON file did not list (a type it had no array for) with `data-expect` set to what axe reports today, and prints them. It finds those elements with the lock script's `data-lock-at` marks. It also confirms that every listed element gives the result the JSON file listed when it is in a full page. A page it cannot pin (one where a listed element does not, say, or when axe is not built) is removed again and its pair kept. `--check <git-ref>` reads the JSON files at that ref and confirms that every target they list is one element of the page with the same expected result. The converter checks that too before it writes a page. It refuses, with the reason, a fixture that needs a person: a target in a frame or a shadow root, `#fixture` anywhere in the fixture, `<meta>`, `<noscript>`, a frame, a full document, a declarative shadow root, a script that runs, a repeated id, the test page's own attributes (`data-test`, `data-expect`, `data-rule`, `data-goal`, `data-lock-at`), the JSON runner's server address (`localhost:9876`), a folder with more than one JSON file, a JSON file with no HTML file, or a `.test.html` page that already exists.
