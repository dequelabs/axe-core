const fs = require('fs');
const path = require('path');
const { globSync } = require('glob');
const { startServer } = require('./server');
const { buildDriver } = require('./driver');
const { runPage } = require('./page');

const root = path.resolve(__dirname, '../../../..');

/**
 * The folder of rule pages: test/integration/rules, or HTML_TEST_DIR.
 *
 * @return {string} Relative to the repository root
 */
function rulesDir() {
  return process.env.HTML_TEST_DIR || 'test/integration/rules';
}

/**
 * Every rule test page, sorted, limited to the given rules when any are named.
 *
 * @param {string[]} only Rule names; empty for all of them
 * @return {Array<{ file: string, rule: string }>} Paths relative to the root
 */
function findPages(only) {
  const dir = rulesDir();
  const pages = globSync(`${dir}/*/**/*.test.html`, { cwd: root })
    .map(file => file.split(path.sep).join('/'))
    .map(file => ({ file, rule: file.slice(dir.length + 1).split('/')[0] }))
    .filter(page => !only.length || only.includes(page.rule))
    .sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  if (!pages.length) {
    throw new Error(
      `no *.test.html pages found${only.length ? ` for ${only.join(', ')}` : ''}`
    );
  }
  return pages;
}

/**
 * Load each page in a browser and collect what axe reported on it.
 *
 * @param {Array<{ file: string, rule: string }>} pages From findPages()
 * @param {Object} [serverOptions] For startServer()
 * @return {Promise<Array<{ file: string, rule: string, report: Object }>>}
 */
async function runPages(pages, serverOptions) {
  if (!fs.existsSync(path.join(root, 'axe.js'))) {
    throw new Error('axe.js is missing: run `pnpm run build` first');
  }
  const server = await startServer(root, serverOptions);
  const runs = [];
  try {
    const driver = await buildDriver();
    try {
      for (const { file, rule } of pages) {
        let report;
        try {
          report = await runPage(driver, `${server.origin}/${file}`, rule);
        } catch (err) {
          report = { fatal: String(err.stack || err) };
        }
        runs.push({ file, rule, report });
      }
    } finally {
      await driver.quit();
    }
  } finally {
    await server.close();
  }
  return runs;
}

module.exports = { root, rulesDir, findPages, runPages };
