const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const firefox = require('selenium-webdriver/firefox');

/**
 * Start a headless browser for selenium-based tests.
 *
 * CHROME_BIN and CHROMEDRIVER_BIN pick the Chrome binary and its driver;
 * FIREFOX_BIN (FIREFOX_NIGHTLY_BIN for firefox-nightly) and GECKODRIVER_BIN
 * do the same for Firefox.
 *
 * @param {string} [browser] chrome (default), firefox or firefox-nightly,
 *   as for WTR_BROWSER
 * @return {import('selenium-webdriver').WebDriver}
 */
const getWebdriver = (browser = 'chrome') => {
  if (browser === 'firefox' || browser === 'firefox-nightly') {
    return getFirefoxWebdriver(
      browser === 'firefox'
        ? process.env.FIREFOX_BIN
        : process.env.FIREFOX_NIGHTLY_BIN
    );
  }
  if (browser !== 'chrome') {
    throw new Error(
      `Unsupported browser "${browser}": use chrome, firefox or firefox-nightly`
    );
  }

  const chromedriverPath =
    process.env.CHROMEDRIVER_BIN ?? require('chromedriver').path;
  const service = new chrome.ServiceBuilder(chromedriverPath);
  const options = new chrome.Options().addArguments(
    '--headless',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu'
  );

  if (process.env.CHROME_BIN) {
    options.setBinaryPath(process.env.CHROME_BIN);
  }

  return new Builder()
    .setChromeOptions(options)
    .forBrowser('chrome')
    .setChromeService(service)
    .build();
};

function getFirefoxWebdriver(binary) {
  const options = new firefox.Options().addArguments('--headless');
  if (binary) {
    options.setBinary(binary);
  }
  const builder = new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(options);
  if (process.env.GECKODRIVER_BIN) {
    builder.setFirefoxService(
      new firefox.ServiceBuilder(process.env.GECKODRIVER_BIN)
    );
  }
  return builder.build();
}

module.exports.getWebdriver = getWebdriver;
