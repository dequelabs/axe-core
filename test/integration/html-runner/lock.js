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
        loadsOf(byFile, goal).hasPageError = true;
      }
      continue;
    }
    for (const goal of page.goals) {
      loadsOf(byFile, goal).loads.push(goal);
    }
  }

  const locked = [];
  for (const [file, elements] of byFile) {
    const lockable = [];
    for (const element of elements.values()) {
      const decided = decide(element);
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
 * Every load of one goal element, keyed by its file and place in it.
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
  const key = JSON.stringify(goal.expectation.domPath);
  if (!elements.has(key)) {
    elements.set(key, { loads: [], hasPageError: false });
  }
  return elements.get(key);
}

/**
 * What to do with one goal element, from all of its loads: lock it when
 * every load agrees, and refuse it when the loads give different results,
 * when any load is refused, or when a page it is on has errors (already
 * reported for that page).
 *
 * @param {{ loads: Object[], hasPageError: boolean }} element
 * @return {{ goal?: Object, refuse?: string }} Neither when there is
 *   nothing to change
 */
function decide({ loads, hasPageError }) {
  if (hasPageError || !loads.length) {
    return {};
  }
  const [first] = loads;
  const actuals = [...new Set(loads.map(load => load.actual ?? 'several'))];
  if (actuals.length > 1) {
    return {
      refuse: `${first.where}: its page is loaded more than once, with different results (${actuals.join(', ')})`
    };
  }
  const plans = loads.map(load => planLock(load.expectation));
  const refusal = plans.find(plan => plan?.refuse);
  if (refusal) {
    return { refuse: `${first.where}: ${refusal.refuse}` };
  }
  const plan = plans.find(Boolean);
  if (!plan) {
    return {};
  }
  if (plans.some(other => JSON.stringify(other) !== JSON.stringify(plan))) {
    return {
      refuse: `${first.where}: its page is loaded more than once, and the loads disagree on how to lock it`
    };
  }
  return { goal: { ...first, plan } };
}
