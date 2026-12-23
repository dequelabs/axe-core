var path = require('path');
var assert = require('chai').assert;
var glob = require('glob');
var axe = require('../axe');

var files = glob.sync('*.js', {
  cwd: path.join(__dirname, 'integration/virtual-rules'),
  absolute: true
});

before(() => {
  global.axe = axe;
  global.assert = assert;
});

after(() => {
  delete global.axe;
  delete global.assert;
});

describe('virtual-rule node tests', () => {
  files.forEach(file => {
    // load the test file and run with global axe and assert now defined
    require(file);
  });
});
