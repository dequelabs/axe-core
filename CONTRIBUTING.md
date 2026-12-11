# Contributing

## Contributor License Agreement

In order to contribute, you must accept the [contributor license agreement](https://cla-assistant.io/dequelabs/axe-core) (CLA). Acceptance of this agreement will be checked automatically and pull requests without a CLA cannot be merged.

## Contribution Guidelines

Submitting code to the project? Please review and follow our
[Git commit and pull request guidelines](doc/code-submission-guidelines.md).

### Code Quality

Although we do not have official code style guidelines, we can and will request you to make changes if we feel the changes are warranted. You can take clues from the existing code base to see what we consider to be reasonable code quality. Please be prepared to make changes that we ask of you even if you might not agree with the request(s).

Please respect the coding style of the files you are changing and adhere to that.

The files in this project are formatted by [Prettier](https://prettier.io/) and [ESLint](https://eslint.org/). Both are run when code is committed. Additionally, you can run ESLint manually:

```console
pnpm run eslint
```

### When to use HTMLElement vs Virtual Node

Axe-core uses an internal copy of the HTML page for most things internal to axe-core (called the Virtual Tree). Each HTML element on the page has an equivalent [Virtual Node](./lib/core/base/virtual-node) element, which allows us to cache or normalize information about the HTML element without mutating the actual DOM node.

Typically we use the Virtual Node when possible, but understand that's not always possible (such as accessing DOM only APIs like `getRootNode` or `getBoundingClientRect`). Furthermore, any function within the [utils directory](./lib/core/utils/) should not use Virtual Nodes. The reason for this is that using Virtual Nodes requires that axe first be [setup](./lib/core/public/setup.js) and create the Virtual Tree. For the most part, util functions are functions that can be run when no Virtual Tree exists. Some older utils predate this rule, and [eslint.config.js](./eslint.config.js) exempts several of them. New utilities that need the Virtual Tree go in `commons`.

### Directory Structure

Axe-core

- `standards` - Data objects of the HTML, WCAG, and ARIA standards and specs.
- `core/base` - Defines many of the internal object structures for axe-core (rules, checks, virtual node, etc.).
- `core/imports` - Polyfills or imports from node modules.
- `core/public` - Functions for how axe is run or configured.
- `core/reporters` - The different reporters that configure what data is reported from a run.
- `core/utils` - Utility functions that can be run without needing to set up the Virtual Tree.
- `commons/aria` - Functions that are used to validate ARIA spec or implement ARIA calculations (role, value, etc.).
- `commons/color` - Functions that are used to calculate the foreground or background color of an element.
- `commons/dom` - Functions that access information about the page, DOM, nodes, or its visual state.
- `commons/forms` - Functions for helping with forms and their associated inputs.
- `commons/matches` - Functions used to match a virtual node against a special matcher object.
- `commons/math` - Math functions mainly used for target size and position calculations.
- `commons/standards` - Functions for querying information from `standards`.
- `commons/tables` - Functions for helping with data tables.
- `commons/text` - Functions for calculating the accessible name of an element and handling strings or text related attributes.
- `rules` - JSON metadata files for each axe-core rule as well as their associated matches functions.
- `checks` - JSON metadata files for each axe-core check as well as their associated evaluate functions.

### Import Requirements

Which functions can be imported and how they can be imported depends on where you are trying to import them from. The following is a list of directories and their import restrictions:

- `standards` - Data files shouldn't use imports as they are just hard coded data objects. Only `standards/index.js` imports, to merge them.
- `core/utils` - Can import other `core/utils`, `core`, `core/base`, or `standards` functions by direct file path (no import from index files).
- `core/public` - Can import other `core/public` by direct file path, or any import allowed by `core/utils` by direct file path.
- `core/imports` - The only files allowed to import from node modules, but shouldn't import from any other directory.
- `core/reporters` Can import from `core/utils` by import from index files.
- `commons` - Can import other `commons` by direct file path, or any import allowed by `core/utils` by import from index files.
- `checks` and `rules` - Can import from any directory by import from index files.

### Shadow DOM

For any proposed changes to rules, checks, commons, or other APIs to be accepted in axe-core, your code must support open Shadow DOM. See [API.md](./doc/API.md) and the [developer guide](./doc/developer-guide.md) for documentation on the available methods and test utilities. You can also look at existing tests for examples using our APIs.

### Testing

We expect all code to be 100% covered by tests. We don't have or want code coverage metrics but we will review tests and suggest changes when we think the test(s) do(es) not adequately exercise the code/code changes.

Tests should be added to the `test` directory using the same file path and name of the source file the test is for. For example, the source file `lib/commons/text/sanitize.js` should have a test file at `test/commons/text/sanitize.js`.

Axe uses Web Test Runner / Mocha / Chai / Sinon as its testing framework.

### Documentation and Comments

Functions should contain a preceding comment block with [jsdoc](http://usejsdoc.org/) style documentation of the function. For example:

```js
/**
 * Runs the Audit; which in turn should call `run` on each rule.
 * @async
 * @param  {Context}   context The scope definition/context for analysis (include/exclude)
 * @param  {Object}    options Options object to pass into rules and/or disable rules or checks
 * @param  {Function} fn       Callback function to fire when audit is complete
 */
```

Classes should contain a jsdoc comment block for each attribute. For example:

```js
/**
 * Constructor for the result of checks
 * @param {Object} check CheckResult specification
 */
function CheckResult(check) {
  /**
   * ID of the check.  Unique in the context of a rule.
   * @type {String}
   */
  this.id = check.id;

  /**
   * Any data passed by Check (by calling `this.data()`)
   * @type {Mixed}
   */
  this.data = null;

  /**
   * Any node that is related to the Check, specified by calling `this.relatedNodes([HTMLElement...])` inside the Check
   * @type {Array}
   */
  this.relatedNodes = [];

  /**
   * The return value of the Check's evaluate function
   * @type {Mixed}
   */
  this.result = null;
}
```

## Setting up your environment

In order to get going, fork and clone the repository. Then, if you do not have [Node.js](https://nodejs.org/download/) installed, install it!

This project uses [pnpm](https://pnpm.io/).
Install it using whichever method you prefer from the [pnpm installation guide](https://pnpm.io/installation).
The version you install does not need to match the project exactly: `package.json` pins the expected version in its `packageManager` field, and pnpm switches itself to that version when run inside this repository.

Once the basic infrastructure is installed, from the repository root, do the following:

```console
pnpm install
```

Then build the package:

```console
pnpm run build
```

## Developing and testing

In order to run axe tests, `axe.js` must be built using `pnpm run build`. To run the unit tests:

```console
pnpm test
```

To continually watch changes to the axe source files and re-build on changes, use:

```console
pnpm run develop
```

Rebuilds on `lib/` and `build/` changes, starts http-server on port 9876 when that port is free, and reruns relevant tests.

To run axe integration tests:

```console
pnpm run test:integration
```

Lastly, there are a few other tests that get run during the continuous integration process:

```console
# run the tests from `doc/examples/*` using the current local build of `axe.js`
pnpm run test:examples

# run the tests from `test/node`
pnpm run test:node
```

### Running and debugging specific unit tests

If you want to run a specific set of unit tests instead of all the unit tests, you can use one of the following commands:

```console
# run just the tests from `test/core`
pnpm run test:unit:core

# run just the tests from `test/commons`
pnpm run test:unit:commons

# run just the tests from `test/rule-matches`
pnpm run test:unit:rule-matches

# run just the tests from `test/checks`
pnpm run test:unit:checks

# run just the tests from `test/integration/rules`
pnpm run test:unit:integration

# run just the tests from `test/integration/api`
pnpm run test:unit:api

# run just the tests from `test/integration/virtual-rules`
pnpm run test:unit:virtual-rules
```

If you need to debug the unit tests in a browser, you can run:

```console
pnpm run test:debug
```

This will start the Web Test Runner server. Press `D` to open the Chrome browser. Click the link to a test to start debugging. You can either use that browser's debugger or attach an external debugger on port 9765; [a VS Code launch profile](./.vscode/launch.json) is provided. You can also navigate to the listed URL in your browser of choice to debug tests using that browser.

Because the amount of tests is so large, it's recommended to debug only a specific set of unit tests rather than the whole test suite. You can use the `files` argument when using the debug command and pass a test files glob pattern.

```console
pnpm run test:debug -- --files 'test/core'
```

## Using axe with TypeScript

### Axe Development

The TypeScript definition file for axe-core is distributed with this module and can be found in [axe.d.ts](./axe.d.ts). It currently supports TypeScript 2.0+.

You can run TypeScript definition tests using the following command:

```console
pnpm run test:tsc
```

## Including axe's type definition in tests

Installing axe to run accessibility tests in your TypeScript project should be as simple as importing the module:

```js
import * as axe from 'axe-core';

describe('Module', () => {
  it('should have no accessibility violations', done => {
    axe.run(compiledFixture).then(results => {
      expect(results.violations.length).toBe(0);
      done();
    }, done);
  });
});
```

## Debugging tests that only fail on CircleCI

First install an X-Windows client on your machine. XQuartz is a good one.

Then follow the [instructions here to connect the X-Windows on CircleCI to XQuartz](https://circleci.com/docs/1.0/browser-debugging/#x11-forwarding-over-ssh)

Start the build using the "Retry the build with SSH enabled" option in the CircleCI interface

Copy the SSH command and add the -X flag to it for example

```console
ssh -X -p 64605 ubuntu@13.58.157.61
```

When you login, set up the environment and start the chrome browser

```console
export DISPLAY=localhost:10.0
/opt/google/chrome/chrome
```

### .Xauthority does not exist

Edit the ~/.Xauthority file and just save it with the following commands

```console
vi ~/.Xauthority
:wq
```

### Starting the web server

Log into a second ssh terminal (without -X) and execute the following commands

```console
cd axe-core
pnpm run develop
```

Load your test file URL in the Chrome browser opened in XQuartz
