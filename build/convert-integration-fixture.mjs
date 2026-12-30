#!/usr/bin/env node
/**
 * Convert rule integration fixtures from the JSON format (<name>.html plus
 * <name>.json) to HTML test pages (<name>.test.html), for
 * https://github.com/dequelabs/axe-core/issues/5636.
 *
 *   node build/convert-integration-fixture.mjs [--pin] <rule|path.json>... | --all
 *   node build/convert-integration-fixture.mjs --check <git-ref> [<rule>...]
 *
 * Converting writes the snippet into a full page and gives each element the
 * JSON file lists a data-test (the old selector, as the test title) and a
 * data-expect. Nothing else in the snippet changes, apart from prettier's
 * formatting of the whole page. The JSON file and the snippet are then
 * deleted. A fixture that needs a person is refused with the reason (see
 * refusal()).
 *
 * The JSON runner only checked the result types a file listed, so a page can
 * report results nobody wrote down. --pin then loads the converted pages in a
 * browser (build axe first) and pins each of those with data-expect set to
 * what axe reports today, and lists them. It finds the elements with the lock
 * script's data-lock-at marks.
 *
 * --check reads the JSON files at <git-ref> and confirms that every target
 * they list is, in the converted page, one element with the same expected
 * result, and lists every other data-expect in the page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';
import prettier from 'prettier';

const require = createRequire(import.meta.url);
const {
  markAll,
  sourceElements
} = require('../test/integration/html-runner/lib/lock.js');
const {
  checkExpectation
} = require('../test/integration/html-runner/lib/check.js');

const ROOT = path.resolve(import.meta.dirname, '..');
const RULES_DIR = 'test/integration/rules';
const TYPE_NAMES = {
  passes: 'passed',
  violations: 'failed',
  incomplete: 'incomplete'
};
const BOM = '\uFEFF';
const ELEMENTS_SCRIPT = '<script src="/test/testutils-elements.js"></script>';

/**
 * Why a fixture can't be converted mechanically, or null when it can. The
 * JSON runner put the snippet in #fixture with innerHTML and ran axe on
 * #fixture; anything that behaves differently in a full page needs a person.
 *
 * @param {Object} fixture
 * @param {Object} fixture.test The parsed JSON file
 * @param {string|null} fixture.html The snippet, null when there is none
 * @param {number} fixture.siblings JSON files in the fixture's folder
 * @return {string|null}
 */
export function refusal({ test, html, siblings }) {
  if (siblings > 1) {
    return 'its folder has more than one JSON file';
  }
  if (html === null) {
    return 'it has no HTML file';
  }
  const targets = targetsOf(test);
  if (targets.some(({ selector }) => selector.length !== 1)) {
    return 'it has a target in a frame';
  }
  if (targets.some(({ selector }) => typeof selector[0] !== 'string')) {
    return 'it has a target in a shadow root';
  }
  if (targets.some(({ selector }) => /#fixture\b/.test(selector[0]))) {
    return 'it has a target that names #fixture';
  }
  // A test page has no #fixture wrapper (a <style> rule for it, say)
  if (/#fixture\b/.test(html)) {
    return 'it names #fixture';
  }
  if (/<meta\b/i.test(html)) {
    return 'it has a <meta> element';
  }
  if (/<i?frame\b/i.test(html)) {
    return 'it has a frame';
  }
  if (/<(html|head|body|base|link)\b/i.test(html)) {
    return 'it is a full document';
  }
  // innerHTML leaves these inert; a full page makes them shadow roots
  if (/<template\b[^>]*\bshadowroot(mode)?\s*=/i.test(html)) {
    return 'it has a declarative shadow root';
  }
  // The converter writes these; ones already there would change the test
  if (/\sdata-(test|expect|rule|goal|lock-at)\b/i.test(html)) {
    return "it already has the test page's data-test, data-expect, data-rule, data-goal or data-lock-at attributes";
  }
  // The parser here runs without scripts, so it reads <noscript> content as
  // elements; a browser reads it as text
  if (/<noscript\b/i.test(html)) {
    return 'it has a <noscript> element';
  }
  if (/localhost:9876/.test(html)) {
    return "it names the JSON runner's server (localhost:9876)";
  }
  const doc = new JSDOM(html).window.document;
  // innerHTML never runs a script; a full page does
  const scripts = [...doc.querySelectorAll('script')];
  if (scripts.some(el => el.hasAttribute('src') || el.textContent.trim())) {
    return 'it has a script that runs';
  }
  const repeated = repeatedIds(doc);
  if (repeated.length) {
    // A test page needs ids unique in each document and shadow root
    return `it repeats an id (${repeated.join(', ')})`;
  }
  return null;
}

/**
 * Every expected target in a JSON test.
 *
 * @param {Object} test The parsed JSON file
 * @return {Array<{ selector: Array, expect: string }>}
 */
export function targetsOf(test) {
  return Object.entries(TYPE_NAMES).flatMap(([key, expect]) =>
    (test[key] || []).map(selector => ({ selector, expect }))
  );
}

/**
 * The full page for a fixture: the snippet with data-test and data-expect on
 * each target, formatted with prettier.
 *
 * @param {Object} test The parsed JSON file
 * @param {string} html The snippet
 * @return {Promise<string>}
 */
export async function convert(test, html) {
  const snippet = html.startsWith(BOM) ? html.slice(BOM.length) : html;
  const prefix = '<!doctype html><html><head></head><body><div id="fixture">';
  const dom = new JSDOM(prefix + snippet + '</div></body></html>', {
    includeNodeLocations: true
  });
  const doc = dom.window.document;
  const fixture = doc.getElementById('fixture');
  const edits = [];
  const titles = new Set();
  for (const { selector, expect } of targetsOf(test)) {
    const title = selector[0];
    if (titles.has(title)) {
      throw new Error(`${title} is listed more than once`);
    }
    titles.add(title);
    // Inside the snippet, as in the JSON runner (not #fixture itself)
    const matches = [...doc.querySelectorAll(title)].filter(
      el => el !== fixture && fixture.contains(el)
    );
    if (matches.length !== 1) {
      throw new Error(`${title} matches ${matches.length} elements`);
    }
    const loc = dom.nodeLocation(matches[0]);
    if (!loc) {
      throw new Error(
        `${title} is an element the parser added (an implied <tbody>?)`
      );
    }
    edits.push({
      at: attrsEnd(snippet, loc, -prefix.length),
      text: attrs({ 'data-test': title, 'data-expect': expect })
    });
  }
  const title = test.description || `${test.rule} test`;
  // The unit tests' page defines these; a test page loads the definitions
  // after its elements (see test/testutils-elements.js)
  const elements = /<testutils-(form-)?element\b/i.test(snippet)
    ? ELEMENTS_SCRIPT + '\n'
    : '';
  return format(
    `<!doctype html>\n<html lang="en">\n<head>\n<title>${escape(title)}</title>\n</head>\n<body>\n${applyEdits(snippet, edits)}\n${elements}</body>\n</html>\n`
  );
}

/**
 * Pin results the page reports that have no expectation.
 *
 * @param {string} source A converted page, as it is on disk
 * @param {Array<{ type: string, lockAt: string|null, tag: string }>} unmatched
 *   The raw report.unmatched of a run of the page marked by markAll()
 * @return {Promise<{ source: string, pinned: Array<{ title: string, expect: string }> }>}
 */
export async function pin(source, unmatched) {
  const found = sourceElements(source);
  const byOffset = new Map(found.map(entry => [String(entry.at), entry]));
  const titles = new Set(
    found.map(({ el }) => el.getAttribute('data-test')).filter(Boolean)
  );
  const edits = [];
  const pinned = [];
  const seen = new Set();
  for (const { type, lockAt, tag } of unmatched) {
    const entry = byOffset.get(lockAt);
    if (!entry) {
      throw new Error(`cannot find ${tag} in the source`);
    }
    // Two results for one element (a script copied it, say): one data-expect
    // cannot hold both
    if (seen.has(lockAt)) {
      throw new Error(`${tag} has more than one result`);
    }
    seen.add(lockAt);
    let title = cssPath(entry.el);
    for (let n = 2; titles.has(title); n++) {
      title = `${cssPath(entry.el)} (${n})`;
    }
    titles.add(title);
    edits.push({
      at: attrsEnd(source, entry.dom.nodeLocation(entry.el), entry.bomLength),
      text: attrs({ 'data-test': title, 'data-expect': type })
    });
    pinned.push({ title, expect: type });
  }
  return { source: await format(applyEdits(source, edits)), pinned };
}

/**
 * Confirm that each target the JSON file listed is one element of the page
 * with the same expected result.
 *
 * @param {Object} test The parsed JSON file
 * @param {string} page The converted page
 * @return {{ problems: string[], extra: string[] }} The problems, and the
 *   elements with a data-expect the JSON file didn't list
 */
export function check(test, page) {
  const doc = new JSDOM(page).window.document;
  const problems = [];
  const listed = new Set();
  for (const { selector, expect } of targetsOf(test)) {
    const matches = doc.querySelectorAll(selector[0]);
    if (matches.length !== 1) {
      problems.push(`${selector[0]} matches ${matches.length} elements`);
      continue;
    }
    const actual = matches[0].getAttribute('data-expect');
    if (actual !== expect) {
      problems.push(
        `${selector[0]}: expected ${expect}, the page has ${actual}`
      );
    }
    listed.add(matches[0]);
  }
  const extra = [...doc.querySelectorAll('[data-expect]')]
    .filter(el => !listed.has(el))
    .map(
      el =>
        `${el.getAttribute('data-test') || cssPath(el)}: ${el.getAttribute('data-expect')}`
    );
  return { problems, extra };
}

/**
 * Convert fixtures, and with --pin, pin what they report.
 *
 * @param {string[]} args Command line arguments
 * @param {Object} [options]
 * @param {string} [options.root] The repository root
 * @param {Function} [options.log] Prints one line
 * @param {Function} [options.runPages] For --pin: the runner's runPages()
 * @return {Promise<boolean>} Whether anything failed
 */
export async function runConvert(args, options = {}) {
  const { root = ROOT, log = console.log } = options;
  const converted = [];
  let hasFailed = false;
  for (const jsonPath of jsonFiles(args, root)) {
    const fixture = readFixture(jsonPath);
    const rel = path.relative(root, jsonPath);
    const out = jsonPath.replace(/\.json$/, '.test.html');
    const reason = fs.existsSync(out)
      ? `${path.basename(out)} already exists`
      : refusal(fixture);
    if (reason) {
      log(`skipped ${rel}: ${reason}`);
      continue;
    }
    let page;
    try {
      page = await convert(fixture.test, fixture.html);
    } catch (err) {
      log(`failed ${rel}: ${err.message}`);
      hasFailed = true;
      continue;
    }
    // The targets were found inside a #fixture wrapper; confirm each one
    // still names its element in the page, which has no wrapper
    const { problems } = check(fixture.test, page);
    if (problems.length) {
      log(`failed ${rel}: ${problems.join('; ')}`);
      hasFailed = true;
      continue;
    }
    fs.writeFileSync(out, page);
    converted.push({
      file: path.relative(root, out).split(path.sep).join('/'),
      rule: fixture.rule,
      rel,
      fixture
    });
    log(`converted ${rel}`);
  }
  log(`converted: ${converted.length}`);
  // With --pin, a pair is deleted only once its page is pinned; a page that
  // could not be is removed again, so the fixture stays as it was
  let notPinned = new Set();
  if (args.includes('--pin') && converted.length) {
    try {
      notPinned = await runPin(converted, options);
    } catch (err) {
      notPinned = new Set(converted.map(({ file }) => file));
      log(`not pinned: ${err.message}`);
    }
  }
  for (const { file, rel, fixture } of converted) {
    if (notPinned.has(file)) {
      fs.unlinkSync(path.join(root, file));
      log(`kept ${rel}: its page could not be pinned`);
      hasFailed = true;
      continue;
    }
    fs.unlinkSync(fixture.jsonPath);
    fs.unlinkSync(fixture.htmlPath);
  }
  return hasFailed;
}

/**
 * Load pages and pin each result they report without an expectation.
 *
 * @param {Array<{ file: string, rule: string }>} pages Relative to root
 * @param {Object} [options] As for runConvert()
 * @return {Promise<Set<string>>} The pages that could not be pinned
 */
export async function runPin(pages, options = {}) {
  const {
    root = ROOT,
    log = console.log,
    runPages = require('../test/integration/html-runner/lib/pages.js').runPages
  } = options;
  const runs = await runPages(pages, { transform: markAll });
  const notPinned = new Set();
  for (const { file, report } of runs) {
    if (report.skipped) {
      log(`not run ${file}: ${report.skipped}`);
      continue;
    }
    // The old targets must give the results the JSON file listed, as a full
    // page and not only inside the JSON runner's #fixture
    const failures = report.fatal
      ? []
      : report.expectations.flatMap(expectation =>
          checkExpectation(expectation).map(
            failure =>
              `${report.tests[expectation.test]?.title ?? expectation.tag}: ${failure}`
          )
        );
    const problem =
      report.fatal ||
      [...report.errors.map(error => error.message), ...failures].join('; ');
    if (problem) {
      log(`not pinned ${file}: ${problem}`);
      notPinned.add(file);
      continue;
    }
    if (!report.unmatched.length) {
      continue;
    }
    const filePath = path.join(root, file);
    try {
      const { source, pinned } = await pin(
        fs.readFileSync(filePath, 'utf8'),
        report.unmatched
      );
      fs.writeFileSync(filePath, source);
      for (const { title, expect } of pinned) {
        log(`pinned ${file}: ${title}: ${expect}`);
      }
    } catch (err) {
      log(`not pinned ${file}: ${err.message}`);
      notPinned.add(file);
    }
  }
  return notPinned;
}

/**
 * Check every converted page against its JSON file at a git ref.
 *
 * @param {string[]} args Command line arguments: --check <ref> [<rule>...]
 * @param {Object} [options] As for runConvert()
 * @return {boolean} Whether anything failed
 */
export function runCheck(args, options = {}) {
  const { root = ROOT, log = console.log } = options;
  const ref = args[args.indexOf('--check') + 1];
  const only = args.filter(
    (arg, i) => !arg.startsWith('--') && args[i - 1] !== '--check'
  );
  const git = (...cmd) =>
    execFileSync('git', cmd, { cwd: root, encoding: 'utf8' });
  const old = git('ls-tree', '-r', '--name-only', ref, RULES_DIR)
    .split('\n')
    .filter(file => file.endsWith('.json'))
    .filter(
      file =>
        !only.length ||
        only.includes(file.slice(RULES_DIR.length + 1).split('/')[0])
    );
  let hasFailed = false;
  let checked = 0;
  for (const jsonFile of old) {
    const page = jsonFile.replace(/\.json$/, '.test.html');
    if (!fs.existsSync(path.join(root, page))) {
      if (!fs.existsSync(path.join(root, jsonFile))) {
        log(`problem ${jsonFile}: it is gone, and there is no ${page}`);
        hasFailed = true;
      }
      continue;
    }
    checked++;
    const test = JSON.parse(git('show', `${ref}:${jsonFile}`));
    const { problems, extra } = check(
      test,
      fs.readFileSync(path.join(root, page), 'utf8')
    );
    for (const problem of problems) {
      log(`problem ${page}: ${problem}`);
      hasFailed = true;
    }
    for (const line of extra) {
      log(`not in the JSON file ${page}: ${line}`);
    }
    log(`checked ${page}: ${targetsOf(test).length} targets`);
  }
  log(`pages checked: ${checked}`);
  return hasFailed;
}

function repeatedIds(doc) {
  const seen = new Set();
  const repeated = new Set();
  // querySelectorAll stays out of <template> content
  for (const el of doc.querySelectorAll('[id]')) {
    (seen.has(el.id) ? repeated : seen).add(el.id);
  }
  return [...repeated];
}

// Where to add attributes to an element: after its last attribute, or after
// its tag name. Never before the end of the tag, where the "/" of an unquoted
// value (src=a/) would look like a self-closing slash.
function attrsEnd(source, loc, base) {
  const ends = Object.values(loc.attrs || {}).map(attr => attr.endOffset);
  if (ends.length) {
    return base + Math.max(...ends);
  }
  const start = base + loc.startTag.startOffset;
  return start + /^<[^\s/>]+/.exec(source.slice(start))[0].length;
}

function attrs(values) {
  return Object.entries(values)
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join('');
}

function escape(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}

function applyEdits(source, edits) {
  let out = source;
  for (const { at, text } of [...edits].sort((a, b) => b.at - a.at)) {
    out = out.slice(0, at) + text + out.slice(at);
  }
  return out;
}

async function format(source) {
  const config = await prettier.resolveConfig(
    path.join(ROOT, RULES_DIR, 'x.test.html')
  );
  return prettier.format(source, { ...config, parser: 'html' });
}

// A title for an element no target named: its id, or its place. It stops at
// the top of a tree (in <template> content, say), so it may not be unique;
// pin() adds a number when it is not.
function cssPath(el) {
  const steps = [];
  for (let node = el; node; node = node.parentElement) {
    if (node.id) {
      steps.unshift(`#${node.id}`);
      break;
    }
    if (node.localName === 'body' || !node.parentElement) {
      steps.unshift(node.localName);
      break;
    }
    const index = [...node.parentElement.children].indexOf(node) + 1;
    steps.unshift(`${node.localName}:nth-child(${index})`);
  }
  return steps.join(' > ');
}

function readFixture(jsonPath) {
  const htmlPath = jsonPath.replace(/\.json$/, '.html');
  const dir = path.dirname(jsonPath);
  return {
    jsonPath,
    htmlPath,
    rule: path.basename(dir),
    test: JSON.parse(fs.readFileSync(jsonPath, 'utf8')),
    html: fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : null,
    siblings: fs.readdirSync(dir).filter(file => file.endsWith('.json')).length
  };
}

function jsonFiles(args, root) {
  const dir = path.join(root, RULES_DIR);
  const inFolder = rule =>
    fs
      .readdirSync(path.join(dir, rule))
      .filter(file => file.endsWith('.json'))
      .sort()
      .map(file => path.join(dir, rule, file));
  if (args.includes('--all')) {
    return fs
      .readdirSync(dir)
      .filter(rule => fs.statSync(path.join(dir, rule)).isDirectory())
      .sort()
      .flatMap(inFolder);
  }
  return args
    .filter(arg => !arg.startsWith('--'))
    .flatMap(name =>
      name.endsWith('.json') ? [path.resolve(root, name)] : inFolder(name)
    );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const args = process.argv.slice(2);
  const run = args.includes('--check') ? runCheck(args) : runConvert(args);
  Promise.resolve(run).then(
    hasFailed => process.exit(hasFailed ? 1 : 0),
    err => {
      console.error(err);
      process.exit(1);
    }
  );
}
