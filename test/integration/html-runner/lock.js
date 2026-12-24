/**
 * Lock the data-goal results on the rule test pages: run each page, then
 * write the result axe reported on every goal element into its source as
 * data-expect. When that result is the goal, data-goal is dropped, so a goal
 * that is met becomes a plain expectation. See
 * test/integration/rules/README.md.
 *
 *   pnpm run test:integration:rules-html:lock [rule ...]
 *
 * Rules can also be named in HTML_TEST_RULES, as for the test run. Exits 1
 * when a goal could not be locked: the page has errors, its expectation
 * fails for another reason (a regression is never written down as the new
 * expectation), or it can't be found in the source.
 */
const fs = require('fs');
const path = require('path');
const { root, findPages, runPages } = require('./lib/pages');
const { evaluateReport } = require('./lib/page');
const { markGoals, lockSource, decideLoads } = require('./lib/lock');
const { formatGoals } = require('./lib/goals');

main().then(
  code => process.exit(code),
  err => {
    console.error(err);
    process.exit(1);
  }
);

async function main() {
  const only = [
    ...process.argv.slice(2),
    ...(process.env.HTML_TEST_RULES || '').split(',')
  ]
    .map(rule => rule.trim())
    .filter(Boolean);
  const runs = await runPages(findPages(only), { transform: markGoals });

  const goals = [];
  const refused = [];
  // file -> (element -> every load of it), so a frame page loaded more than
  // once is decided once, from all of its loads
  const byFile = new Map();
  for (const { file, report } of runs) {
    if (report.skipped) {
      continue;
    }
    if (report.fatal) {
      refused.push(`${file}: ${report.fatal}`);
      continue;
    }
    const page = evaluateReport(report, root);
    goals.push(...page.goals);
    const goalCount = report.expectations.filter(
      expectation => 'data-goal' in expectation.attrs
    ).length;
    if (page.errors.length && goalCount) {
      // A rule that threw or a target that did not resolve leaves results
      // out, and those are not results to pin
      refused.push(
        `${file}: the page has errors, so none of its ${goalCount} goals are locked: ${page.errors.join('; ')}`
      );
      for (const goal of page.goals) {
        if (goal.expectation.lockAt !== null) {
          loadsOf(byFile, goal).hasPageError = true;
        }
      }
      continue;
    }
    for (const goal of page.goals) {
      if (goal.expectation.lockAt === null) {
        refused.push(
          `${goal.where}: it has no data-lock-at mark, so it is not a data-goal element in the source (did a script build it, or add its data-goal?)`
        );
        continue;
      }
      loadsOf(byFile, goal).loads.push(goal);
    }
  }

  const locked = [];
  for (const [file, elements] of byFile) {
    const lockable = [];
    for (const element of elements.values()) {
      const decided = decideLoads(element);
      if (decided.refuse) {
        refused.push(decided.refuse);
      } else if (decided.goal) {
        lockable.push(decided.goal);
      }
    }
    const result = lockSource(fs.readFileSync(file, 'utf8'), lockable);
    if (result.locked.length) {
      fs.writeFileSync(file, result.text);
    }
    locked.push(...result.locked);
    refused.push(...result.refused);
  }

  const lines = [];
  if (goals.length) {
    lines.push(formatGoals(goals)[0]);
  }
  lines.push(`locked: ${locked.length}`, ...locked.map(line => `  ${line}`));
  if (refused.length) {
    lines.push(
      `not locked: ${refused.length}`,
      ...refused.map(line => `  ${line}`)
    );
  }
  console.log(lines.join('\n'));
  return refused.length ? 1 : 0;
}

/**
 * Every load of one goal element, keyed by its file and its offset there.
 *
 * @param {Map<string, Map<string, { loads: Object[], hasPageError: boolean }>>} byFile
 * @param {Object} goal A goal from evaluateReport()
 * @return {{ loads: Object[], hasPageError: boolean }}
 */
function loadsOf(byFile, goal) {
  const file = path.join(root, decodeURIComponent(goal.expectation.path));
  if (!byFile.has(file)) {
    byFile.set(file, new Map());
  }
  const elements = byFile.get(file);
  // The element's offset in its source, from the data-lock-at mark
  const key = goal.expectation.lockAt;
  if (!elements.has(key)) {
    elements.set(key, { loads: [], hasPageError: false });
  }
  return elements.get(key);
}
