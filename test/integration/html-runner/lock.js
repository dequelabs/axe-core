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
  const only = [
    ...process.argv.slice(2),
    ...(process.env.HTML_TEST_RULES || '').split(',')
  ]
    .map(rule => rule.trim())
    .filter(Boolean);
  const runs = await runPages(findPages(only));

  const goals = [];
  const refused = [];
  // file -> (element key -> goal with its plan)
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
    if (page.errors.length && page.goals.length) {
      // A rule that threw or a target that did not resolve leaves results
      // out, and those are not results to pin
      refused.push(
        `${file}: the page has errors, so none of its ${page.goals.length} goals are locked: ${page.errors.join('; ')}`
      );
      continue;
    }
    for (const goal of page.goals) {
      const plan = planLock(goal.expectation);
      if (!plan) {
        continue;
      }
      if (plan.refuse) {
        refused.push(`${goal.where}: ${plan.refuse}`);
        continue;
      }
      addGoal(byFile, { ...goal, plan }, refused);
    }
  }

  const locked = [];
  for (const [file, fileGoals] of byFile) {
    const lockable = [...fileGoals.values()].filter(Boolean);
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
 * Queue a goal for its source file. A frame page loaded more than once
 * reports the same element each time: it is locked once, and refused when
 * the runs disagree on its result.
 *
 * @param {Map<string, Map<string, Object|null>>} byFile
 * @param {Object} goal A goal from evaluateReport() with its plan
 * @param {string[]} refused
 */
function addGoal(byFile, goal, refused) {
  const file = path.join(root, decodeURIComponent(goal.expectation.path));
  if (!byFile.has(file)) {
    byFile.set(file, new Map());
  }
  const fileGoals = byFile.get(file);
  const key = JSON.stringify(goal.expectation.domPath);
  if (!fileGoals.has(key)) {
    fileGoals.set(key, goal);
    return;
  }
  const first = fileGoals.get(key);
  if (first && first.plan.expect !== goal.plan.expect) {
    refused.push(
      `${goal.where}: its page is loaded more than once with different results (${first.plan.expect}, ${goal.plan.expect})`
    );
    fileGoals.set(key, null);
  }
}
