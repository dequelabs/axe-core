const { assert } = require('chai');
const { injectAxe } = require('../lib/server');

const tag = '<script src="/axe.js"></script>';

describe('html-runner injectAxe', () => {
  it('adds axe first thing in <head>', () => {
    assert.equal(
      injectAxe('<!doctype html><html><head lang="en"><title>t</title>'),
      `<!doctype html><html><head lang="en">${tag}<title>t</title>`
    );
  });

  it('falls back to <html>, then the doctype, then the start', () => {
    assert.equal(injectAxe('<html><p>x'), `<html>${tag}<p>x`);
    assert.equal(injectAxe('<!DOCTYPE html><p>x'), `<!DOCTYPE html>${tag}<p>x`);
    assert.equal(injectAxe('<p>x'), `${tag}<p>x`);
  });

  it('does not match <header> as <head>', () => {
    assert.equal(injectAxe('<html><header>'), `<html>${tag}<header>`);
  });

  it('leaves pages that already load axe alone', () => {
    const html = '<head><script src="/axe.js"></script></head>';
    assert.equal(injectAxe(html), html);
  });
});
