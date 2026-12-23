const fs = require('fs');
const http = require('http');
const path = require('path');
const handler = require('serve-handler');

const AXE_TAG = '<script src="/axe.js"></script>';

/**
 * Serve the repository root on a free port. Every HTML page under test/ gets
 * axe.js added as the first script in its <head>, so the top page and each
 * of its frames can run axe without loading it themselves.
 *
 * @param {string} root Repository root
 * @param {Object} [options]
 * @param {Function} [options.transform] Applied to each such page's source
 *   before axe is added (the lock script marks its goals with it)
 * @return {Promise<{ origin: string, close: Function }>}
 */
function startServer(root, { transform } = {}) {
  const server = http.createServer((req, res) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    } catch {
      // A malformed URL must not take the whole run down with it
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad request: malformed URL');
      return;
    }
    if (/^\/test\/.*\.html$/.test(pathname)) {
      const file = path.join(root, pathname);
      if (file.startsWith(root + path.sep) && fs.existsSync(file)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        const source = fs.readFileSync(file, 'utf8');
        res.end(injectAxe(transform ? transform(source) : source));
        return;
      }
    }
    handler(req, res, { public: root, cleanUrls: false });
  });

  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        origin: `http://localhost:${port}`,
        close: () => new Promise(done => server.close(done))
      });
    });
  });
}

/**
 * Add the axe script to an HTML page, after <head>, <html> or the doctype,
 * whichever comes first. Pages that already load /axe.js are left alone.
 *
 * @param {string} html
 * @return {string}
 */
function injectAxe(html) {
  if (/<script[^>]+src=["']\/axe\.js["']/i.test(html)) {
    return html;
  }
  for (const pattern of [
    /<head(\s[^>]*)?>/i,
    /<html(\s[^>]*)?>/i,
    /<!doctype[^>]*>/i
  ]) {
    const match = pattern.exec(html);
    if (match) {
      const end = match.index + match[0].length;
      return html.slice(0, end) + AXE_TAG + html.slice(end);
    }
  }
  return AXE_TAG + html;
}

module.exports = { startServer, injectAxe };
