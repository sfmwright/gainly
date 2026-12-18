import { expect, it } from 'vitest';
import { checkCoverage } from '../scripts/check-coverage.mjs';

const thresholds = {total: {lines: 80, branches: 70}, 'assets/music-theory.js': {lines: 100}};
const summary = {
  total: {lines: {pct: 80}, branches: {pct: 70}},
  'assets/music-theory.js': {lines: {pct: 100}}
};

it('accepts the exact coverage floor', () => {
  expect(checkCoverage(summary, thresholds)).toEqual([]);
});

it('reports a global drop even if another metric exceeds its target', () => {
  const below = {...summary, total: {lines: {pct: 79.99}, branches: {pct: 100}}};
  expect(checkCoverage(below, thresholds)).toEqual(['total lines: 79.99% (minimum 80%)']);
});

it('fails when a protected file disappears from the report', () => {
  expect(checkCoverage({total: summary.total}, thresholds))
    .toEqual(['assets/music-theory.js lines: missing (minimum 100%)']);
});

it('rejects a branch regression even with full line coverage', () => {
  const below = {...summary, total: {lines: {pct: 100}, branches: {pct: 69.99}}};
  expect(checkCoverage(below, thresholds)).toEqual(['total branches: 69.99% (minimum 70%)']);
});
