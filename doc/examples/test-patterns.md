# Test Pattern Examples

Quick-reference examples for axe-core test conventions.

## Unit Test — Commons Function

```javascript
describe('text.sanitize', function () {
  it('should collapse whitespace and trim', function () {
    assert.equal(axe.commons.text.sanitize('\thi\t'), 'hi');
    assert.equal(axe.commons.text.sanitize('\t\nhi \t'), 'hi');
    assert.equal(axe.commons.text.sanitize('hello\u00A0there'), 'hello there');
  });

  it('should accept null', function () {
    assert.equal(axe.commons.text.sanitize(null), '');
  });
});
```

## Unit Test — Check Evaluate

```javascript
describe('aria-allowed-attr', function () {
  const fixture = document.getElementById('fixture');
  const checkContext = axe.testUtils.MockCheckContext();

  afterEach(function () {
    checkContext.reset();
  });

  it('should return true if all ARIA attributes are allowed', function () {
    const vNode = queryFixture(
      '<div role="textbox" aria-placeholder="foo" id="target"></div>'
    );

    assert.isTrue(
      axe.testUtils
        .getCheckEvaluate('aria-allowed-attr')
        .call(checkContext, vNode.actualNode, {}, vNode)
    );
  });
});
```

## Shadow DOM Test

Only add a Shadow DOM test when the result depends on something across the shadow boundary — here, the host's style decides whether content inside its shadow tree is hidden:

```javascript
it('should treat shadow content as hidden when its host is hidden', function () {
  const vNode = queryFixture(html`
    <div id="shadow" style="display:none">
      <template shadowrootmode="open">
        <p id="target">Hidden</p>
      </template>
    </div>
  `);
  assert.isTrue(axe.commons.dom.isHiddenForEveryone(vNode));
});
```

If the target and everything that decides the result are in the same shadow root (e.g. a `<th>` and its `<table>` both inside the shadow tree), the test is no different from a light DOM test — don't add it.

## Integration Test — Rule

Each rule change requires an integration test in `test/integration/rules/<rule-name>/`: preferably a `<rule-name>.test.html` page (below), or, for a rule that has not moved to that format yet, its HTML + JSON pair. Use `test/integration/full/<rule-name>/` when the rule needs custom test code. Virtual-rules tests in `test/virtual-rules/` should also be updated or created for appropriate rules. See sections below for details.

### HTML test page (`aria-allowed-attr.test.html`)

A whole page; each test is a `data-test` element and each expected result is a `data-expect` attribute (`passed`, `failed`, `incomplete` or `inapplicable`). Every element the rule reports needs one. The full format is in `test/integration/rules/README.md`.

```html
<!doctype html>
<html lang="en">
  <head>
    <title>aria-allowed-attr</title>
  </head>
  <body>
    <div data-test="aria-placeholder on a textbox">
      <div role="textbox" aria-placeholder="foo" data-expect="passed">
        Valid
      </div>
    </div>
    <div data-test="aria-placeholder on a button">
      <div role="button" aria-placeholder="invalid" data-expect="failed">
        Invalid
      </div>
    </div>
  </body>
</html>
```

Run the pages with `pnpm run test:integration:rules-html` (`HTML_TEST_RULES=aria-allowed-attr` for one rule).

Add new tests at the bottom of the page. For a result the rule should reach but doesn't yet, add `data-goal` (with or without `data-expect`) and run `pnpm run test:integration:rules-html:lock`; see [Goals and the lock script](../../test/integration/rules/README.md#goals-and-the-lock-script).

The HTML + JSON pair for a rule that has not moved yet:

### HTML file (`aria-allowed-attr.html`)

```html
<div role="textbox" aria-placeholder="foo" id="pass1">Valid</div>
<div role="button" aria-placeholder="invalid" id="fail1">Invalid</div>
```

### JSON file (`aria-allowed-attr.json`)

```json
{
  "description": "aria-allowed-attr test",
  "rule": "aria-allowed-attr",
  "violations": [["#fail1"]],
  "passes": [["#pass1"]]
}
```

IDs use axe selector array format. For elements inside iframes:

```json
{
  "violations": [["iframe", "#fail-inside-iframe"]]
}
```

### Full-page integration tests

For rules that need a complete HTML page (e.g., landmark rules, page-level rules), use `test/integration/full/` instead. These tests run against a full HTML document rather than injected fragments.

### Virtual rules tests

Rules that can run without a DOM (using only virtual nodes) should have tests in `test/virtual-rules/`. These tests verify that rules work correctly with `axe.run()` on serialized node data.
