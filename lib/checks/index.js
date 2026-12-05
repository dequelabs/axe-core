/**
 * Custom checks can use any of axe-cores internal checks by using the checks ID for the `evaluate` property in the metadata file. Each `-evaluate.js` file in `lib/checks` defines one ID: the file name without `.js`. The map of all IDs, `lib/core/base/metadata-function-map.js`, is generated at build time.
 *
 * @example
 * {
 *   "id": "my-custom-check",
 *   "evaluate": "abstractrole-evaluate"
 * }
 *
 * @namespace checks
 */
