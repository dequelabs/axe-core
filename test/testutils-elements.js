/**
 * Custom elements that tests can use: testutils-element (a custom element
 * with ElementInternals, a role and with-aria-* attributes turned into
 * internals values) and testutils-form-element (a form-associated one).
 *
 * The unit tests load it before testutils.js. A rule test page
 * (test/integration/rules/**\/*.test.html) that uses one loads it at the end
 * of its body, after the elements, so with-aria-* idrefs resolve:
 *
 *   <script src="/test/testutils-elements.js"></script>
 *
 * It needs axe on the page.
 */
(() => {
  // create a custom element that all tests can use
  if (!customElements.get('testutils-element')) {
    const withAriaRegex = /^with-(aria-.+)$/;
    const idrefTypes = ['idref', 'idrefs'];

    customElements.define(
      'testutils-element',
      class TestutilsElement extends HTMLElement {
        constructor() {
          super();
          this._internals = this.attachInternals();

          if (!this.hasAttribute('no-role')) {
            const role = this.getAttribute('with-role');
            this._internals.role = role ?? 'button';
          }

          // convert with-aria-* attributes to the internals value
          Array.from(this.attributes).forEach(attr => {
            const { name, value } = attr;
            const match = name.match(withAriaRegex);
            if (!match) {
              return;
            }

            const ariaName = match[1];
            const attrStandard = axe._audit.standards.ariaAttrs[ariaName];
            if (!attrStandard || !attrStandard.prop) {
              return;
            }

            const { type, prop } = attrStandard;
            if (!idrefTypes.includes(type)) {
              this._internals[prop] = value;
              return;
            }

            const doc = axe.utils.getRootNode(this);
            // convert idref(s) to DOM node(s)
            if (type === 'idref') {
              const node = doc.getElementById(value);
              this._internals[prop] = node;
            } else if (type === 'idrefs') {
              const values = [];
              for (const id of axe.utils.tokenList(value)) {
                values.push(doc.getElementById(id));
              }
              this._internals[prop] = values;
            }
          });
        }
      }
    );
  }

  // create a form-associated custom element that label tests can use. Unlike
  // testutils-element, this is form-associated so `internals.labels` resolves
  // the element's associated `<label>` elements instead of throwing.
  if (!customElements.get('testutils-form-element')) {
    customElements.define(
      'testutils-form-element',
      class TestutilsFormElement extends HTMLElement {
        static formAssociated = true;

        constructor() {
          super();
          this._internals = this.attachInternals();
        }
      }
    );
  }
})();
