/**
 * The goals report printed after a run: how many data-goal results axe
 * reaches, then each one it doesn't, and each goal no data-expect pins yet.
 *
 * @param {Array<{ where: string, goal: string, actual: string|null, isPinned: boolean }>} goals
 *   From evaluateReport()
 * @return {string[]} Lines to print
 */
function formatGoals(goals) {
  const reached = goals.filter(goal => goal.actual === goal.goal);
  const lines = [`goals reached: ${reached.length} of ${goals.length}`];
  for (const goal of goals) {
    if (goal.actual === goal.goal) {
      continue;
    }
    const actual = goal.actual ?? 'more than one result';
    lines.push(`  not reached: ${goal.where}: ${goal.goal}, got ${actual}`);
  }
  const unpinned = goals.filter(goal => !goal.isPinned);
  if (unpinned.length) {
    lines.push(
      `${unpinned.length} of these have no data-expect yet: run pnpm run test:integration:rules-html:lock to pin their results`
    );
    for (const goal of unpinned) {
      lines.push(`  not locked: ${goal.where}`);
    }
  }
  return lines;
}

module.exports = { formatGoals };
