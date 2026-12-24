/**
 * The goals report printed after a run: how many data-goal results axe
 * reaches, then each one it doesn't, and each goal no data-expect pins yet.
 *
 * @param {Array<{ where: string, goal: string, actual: string|null, isPinned: boolean, expectation: Object }>} goals
 *   From evaluateReport()
 * @return {string[]} Lines to print
 */
function formatGoals(goals) {
  const unique = uniqueGoals(goals);
  const reached = unique.filter(goal => goal.actual === goal.goal);
  const lines = [`goals reached: ${reached.length} of ${unique.length}`];
  for (const goal of unique) {
    if (goal.actual === goal.goal) {
      continue;
    }
    const actual = goal.actual ?? 'more than one result';
    lines.push(`  not reached: ${goal.where}: ${goal.goal}, got ${actual}`);
  }
  const unpinned = unique.filter(goal => !goal.isPinned);
  if (unpinned.length) {
    lines.push(
      `not pinned by data-expect: ${unpinned.length} (run pnpm run test:integration:rules-html:lock to pin them)`
    );
    for (const goal of unpinned) {
      lines.push(`  not pinned: ${goal.where}`);
    }
  }
  return lines;
}

/**
 * Goals without repeats: a frame page loaded by two frames, or by two test
 * pages, reports the same element each time.
 *
 * @param {Array<{ actual: string|null, expectation: { path: string|null, domPath: Array|null, lockAt?: string|null } }>} goals
 * @return {Array} The first of each element with the same result
 */
function uniqueGoals(goals) {
  const seen = new Set();
  return goals.filter(goal => {
    // In lock mode, the mark: copies of one source element count once
    const key = JSON.stringify([
      goal.expectation.path,
      goal.expectation.lockAt ?? goal.expectation.domPath,
      goal.actual
    ]);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

module.exports = { formatGoals, uniqueGoals };
