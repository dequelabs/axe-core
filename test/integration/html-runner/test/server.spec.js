const { assert } = require('chai');
const http = require('http');
const path = require('path');
const { injectAxe, startServer } = require('../lib/server');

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

describe('html-runner startServer', () => {
  const root = path.resolve(__dirname, '../../../..');

  function get(origin, urlPath) {
    return new Promise((resolve, reject) => {
      http
        .get(origin + urlPath, res => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        })
        .on('error', reject);
    });
  }

  it('answers a malformed URL with 400 and keeps serving', async () => {
    const server = await startServer(root);
    try {
      assert.equal(await get(server.origin, '/test/50%off.png'), 400);
      assert.equal(
        await get(
          server.origin,
          '/test/integration/html-runner/self-test/aria-hidden-focus/passing.test.html'
        ),
        200
      );
    } finally {
      await server.close();
    }
  });

  it('applies its transform to test pages before adding axe', async () => {
    const server = await startServer(root, {
      transform: source => source.replace('<title>', '<title>marked ')
    });
    try {
      const res = await fetch(
        `${server.origin}/test/integration/html-runner/self-test/aria-hidden-focus/passing.test.html`
      );
      const html = await res.text();
      assert.include(html, '<title>marked Every feature');
      assert.include(html, tag);
    } finally {
      await server.close();
    }
  });
});
