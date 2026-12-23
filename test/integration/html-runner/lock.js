/**
 * Lock the data-goal results on the rule test pages: run each page, then
 * write the result axe reported on every goal element into its source as
 * data-expect. When that result is the goal, data-goal is dropped, so a goal
 * that is met becomes a plain expectation. See
 * test/integration/rules/README.md.
 *
 *   pnpm run test:integration:rules-html:lock [rule ...]
 *
 * Exits 1 when a goal could not be locked: its expectation fails for another
 * reason (a regression is never written down as the new expectation), or it
 * can't be found in the source.
 */
const fs = require('fs');
const path = require('path');
const { root, findPages, runPages } = require('./lib/pages');
const { evaluateReport } = require('./lib/page');
const { planLock, lockSource } = require('./lib/lock');
const { formatGoals } = require('./lib/goals');

main().then(
  code => process.exit(code),
  err => {
    console.error(err);
    process.exit(1);
  }
);

async function main() {
  const only = process.argv.slice(2);
  const runs = await runPages(findPages(only));

  const goals = [];
  const refused = [];
  const byFile = new Map();
  for (const { file, report } of runs) {
    if (report.fatal || report.skipped) {
      if (report.fatal) {
        refused.push(`${file}: ${report.fatal}`);
      }
      continue;
    }
    for (const goal of evaluateReport(report, root).goals) {
      goals.push(goal);
      const plan = planLock(goal.expectation);
      if (!plan) {
        continue;
      }
      if (plan.refuse) {
        refused.push(`${goal.where}: ${plan.refuse}`);
        continue;
      }
      const source = sourceFile(goal.expectation.path);
      if (!source) {
        refused.push(`${goal.where}: its page is not a file (srcdoc?)`);
        continue;
      }
      if (!byFile.has(source)) {
        byFile.set(source, []);
      }
      byFile.get(source).push({ ...goal, plan });
    }
  }

  const locked = [];
  for (const [file, fileGoals] of byFile) {
    const result = lockSource(fs.readFileSync(file, 'utf8'), fileGoals);
    if (result.locked.length) {
      fs.writeFileSync(file, result.text);
    }
    locked.push(...result.locked);
    refused.push(...result.refused);
  }

  const lines = [];
  if (goals.length) {
    lines.push(...formatGoals(goals).slice(0, 1));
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
 * The file a page was served from.
 *
 * @param {string|null} urlPath The page's location.pathname
 * @return {string|null} null for a page that is not a file (srcdoc)
 */
function sourceFile(urlPath) {
  if (!urlPath?.startsWith('/')) {
    return null;
  }
  let file;
  try {
    file = path.join(root, decodeURIComponent(urlPath));
  } catch {
    return null;
  }
  return fs.existsSync(file) ? file : null;
}
