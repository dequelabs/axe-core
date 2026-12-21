const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const firefox = require('selenium-webdriver/firefox');

/**
 * Start a headless browser. The browser comes from the HTML_TEST_BROWSER environment
 * variable (chrome or firefox, default chrome); CHROME_BIN, CHROMEDRIVER_BIN,
 * FIREFOX_BIN and GECKODRIVER_BIN work as they do for the other webdriver
 * test runners.
 *
 * @param {string} [browser]
 * @return {Promise<import('selenium-webdriver').WebDriver>}
 */
async function buildDriver(
  browser = process.env.HTML_TEST_BROWSER || 'chrome'
) {
  const name = browser.toLowerCase();
  let driver;

  if (name === 'firefox') {
    const options = new firefox.Options().addArguments('--headless');
    if (process.env.FIREFOX_BIN) {
      options.setBinary(process.env.FIREFOX_BIN);
    }
    const builder = new Builder()
      .forBrowser('firefox')
      .setFirefoxOptions(options);
    if (process.env.GECKODRIVER_BIN) {
      builder.setFirefoxService(
        new firefox.ServiceBuilder(process.env.GECKODRIVER_BIN)
      );
    }
    driver = builder.build();
  } else if (name === 'chrome') {
    const options = new chrome.Options().addArguments(
      '--headless',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    );
    if (process.env.CHROME_BIN) {
      options.setBinaryPath(process.env.CHROME_BIN);
    }
    const driverPath =
      process.env.CHROMEDRIVER_BIN ?? require('chromedriver').path;
    driver = new Builder()
      .forBrowser('chrome')
      .setChromeOptions(options)
      .setChromeService(new chrome.ServiceBuilder(driverPath))
      .build();
  } else {
    throw new Error(
      `Unsupported HTML_TEST_BROWSER "${browser}": use chrome or firefox`
    );
  }

  await driver.manage().setTimeouts({ pageLoad: 30000, script: 60000 });
  return driver;
}

module.exports = { buildDriver };
