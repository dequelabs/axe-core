const { getWebdriver } = require('../../../get-webdriver');

/**
 * Start the browser the pages run in: WTR_BROWSER picks it, as for the unit
 * tests (chrome by default, firefox or firefox-nightly). chrome-debug, which
 * opens a visible Chrome for the unit tests, runs headless Chrome here.
 *
 * @return {Promise<import('selenium-webdriver').WebDriver>}
 */
async function buildDriver() {
  const browser = process.env.WTR_BROWSER || 'chrome';
  const driver = getWebdriver(browser === 'chrome-debug' ? 'chrome' : browser);
  await driver.manage().setTimeouts({ pageLoad: 30000, script: 60000 });
  return driver;
}

module.exports = { buildDriver };
