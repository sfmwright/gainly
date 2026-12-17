import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { noteDurationBeats, exerciseSoundEvents } = createRequire(import.meta.url)('../practice.js');

describe('exercise rhythm', () => {
  it.each([
    ['whole', 4], ['half', 2], ['quarter', 1], ['eighth', 0.5], ['sixteenth', 0.25],
    ['dotted-half', 3], ['dotted-quarter', 1.5], ['dotted-eighth', 0.75],
    ['quarter-triplet', 2 / 3], ['eighth-triplet', 1 / 3], ['sixteenth-triplet', 1 / 6],
  ])('measures %s in quarter-note beats', (duration, beats) => {
    expect(noteDurationBeats({duration})).toBeCloseTo(beats);
  });
});

describe('exercise playback at 120 BPM', () => {
  const lowA = {type: 'note', string: 5, fret: 5, duration: 'quarter'};
  const rest = {type: 'rest', duration: 'eighth'};
  const ringing = {...rest, letRing: true};
  const events = (notes, index = 0, resume = false) =>
    exerciseSoundEvents(notes, index, 0.5, 10, resume);

  it('plays low E at fret five as A2, then leaves an ordinary rest silent', () => {
    expect(events([lowA, rest])).toMatchObject([{midi: 45, when: 10, duration: 0.5}]);
    expect(events([lowA, rest], 1)).toEqual([]);
  });

  it('sustains through a ringing rest without a second attack', () => {
    expect(events([lowA, ringing])[0].duration).toBe(0.75);
    expect(events([lowA, ringing], 1)).toEqual([]);
  });

  it('resumes just the ringing portion when playback starts on that rest', () => {
    expect(events([lowA, ringing], 1, true)).toMatchObject([{midi: 45, duration: 0.25}]);
    expect(events([lowA, rest], 1, true)).toEqual([]);
  });

  const chord = {
    type: 'chord', duration: 'quarter',
    tones: [{string: 3, fret: 7}, {string: 5, fret: 5}, {string: 4, fret: 7}],
  };

  it('sounds a block chord simultaneously', () => {
    expect(events([chord]).map(e => e.when)).toEqual([10, 10, 10]);
  });

  it('strums from bass to treble and ends all strings together', () => {
    const strum = events([{...chord, strum: true}]);
    expect(strum.map(e => e.midi)).toEqual([45, 52, 57]);
    expect(strum.map(e => e.when)).toEqual([10, 10.012, 10.024]);
    for (const event of strum) expect(event.when + event.duration).toBeCloseTo(10.5);
  });

  it.each([
    ['slide', 7, {kind: 'slide', from: 45}],
    ['legato', 7, {kind: 'legato', from: 45}],
    ['legato', 3, {kind: 'legato', from: 45}],
    ['bend-2', 5, {kind: 'bend', to: 47}],
  ])('plays %s at fret %i with the expected pitch movement', (technique, fret, movement) => {
    expect(events([lowA, {...lowA, fret, technique}], 1)[0].movement).toEqual(movement);
  });
});
