Generic checks are evaluate functions that are used by multiple checks. They cannot be used directly by a rule (thus there is no check metadata file associated with them) and must be used by another check passing in the required options.

To use these checks, pass the check ID as the value of a check's `evaluate` property and pass any required options. The ID of a generic check is its file name without `.js` (e.g. `has-text-content-evaluate`). The map of all IDs, `lib/core/base/metadata-function-map.js`, is generated at build time.

```json
{
  "id": "my-check",
  "evaluate": "generic-check-id",
  "options": {
    "required": true
  }
}
```
