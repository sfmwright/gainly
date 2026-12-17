import { expect, it } from 'vitest';
import { checkCoverage } from '../scripts/check-coverage.mjs';

const thresholds = {total: {lines: 75, branches: 59}, 'assets/music-theory.js': {lines: 100}};
const summary = {
  total: {lines: {pct: 75}, branches: {pct: 60}},
  'assets/music-theory.js': {lines: {pct: 100}}
};

it('accepts the exact coverage floor', () => {
  expect(checkCoverage(summary, thresholds)).toEqual([]);
});

it('reports a global drop even if another metric exceeds its target', () => {
  const below = {...summary, total: {lines: {pct: 74.99}, branches: {pct: 100}}};
  expect(checkCoverage(below, thresholds)).toEqual(['total lines: 74.99% (minimum 75%)']);
});

it('fails when a protected file disappears from the report', () => {
  expect(checkCoverage({total: summary.total}, thresholds))
    .toEqual(['assets/music-theory.js lines: missing (minimum 100%)']);
});
