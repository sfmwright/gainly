import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const { scalePlaybackPlan } = createRequire(import.meta.url)('../assets/scale-playback.js');

describe('scale playback timing', () => {
  it.each([
    ['quarter notes', 1, 1],
    ['eighth notes', 2, 0.5],
    ['eighth-note triplets', 3, 1 / 3],
    ['sixteenth notes', 4, 0.25],
    ['sixteenth-note triplets', 6, 1 / 6],
  ])('plays %s at 60 BPM after a four-second count-in', (_, perBeat, seconds) => {
    const plan = scalePlaybackPlan([60, 62, 64], 60, perBeat, 1, true);
    expect(plan.interval).toBeCloseTo(seconds);
    expect(-plan.firstStep * plan.interval).toBeCloseTo(4);
    expect(plan.bar * plan.interval).toBeCloseTo(4);
  });

  it('starts immediately without a count-in and follows the selected tempo', () => {
    const plan = scalePlaybackPlan([60, 62], 120, 2, 1, false);
    expect(plan.firstStep).toBe(0);
    expect(plan.interval).toBeCloseTo(0.25);
  });
});

describe('scale playback sequence', () => {
  it('plays the highest note once and resolves to the starting note', () => {
    const plan = scalePlaybackPlan([60, 62, 64], 80, 2, 1, false);
    expect(Array.from({length: plan.total}, (_, i) => plan.noteAt(i)))
      .toEqual([60, 62, 64, 62, 60]);
  });

  it('continues from the second note on every repeat without duplicating the root', () => {
    const plan = scalePlaybackPlan([60, 62, 64], 220, 6, 3, true);
    expect(Array.from({length: plan.total}, (_, i) => plan.noteAt(i)))
      .toEqual([60, 62, 64, 62, 60, 62, 64, 62, 60, 62, 64, 62, 60]);
  });
});
