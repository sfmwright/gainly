// Whole percentages leave room for minor differences in browser scheduling.
// Raise the floors as the suite improves toward 80% lines and 70% branches.
export const floors = {
  total: {lines: 75, branches: 59, statements: 70, functions: 73},
  'assets/music-theory.js': {lines: 100, branches: 100, statements: 100, functions: 100}
};

export function checkCoverage(summary, thresholds = floors) {
  const failures = [];
  for (const [scope, metrics] of Object.entries(thresholds)) {
    for (const [metric, minimum] of Object.entries(metrics)) {
      const actual = summary[scope]?.[metric]?.pct;
      if (!Number.isFinite(actual) || actual < minimum) {
        failures.push(`${scope} ${metric}: ${Number.isFinite(actual) ? actual + '%' : 'missing'} (minimum ${minimum}%)`);
      }
    }
  }
  return failures;
}
