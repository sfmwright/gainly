import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { routineDuration, countInBeats, formatTime, repetitionEvents } =
  createRequire(import.meta.url)('../practice.js');

const phrase = [
  {type: 'note', string: 5, fret: 0, duration: 'quarter'},
  {type: 'rest', duration: 'eighth'},
  {type: 'note', string: 5, fret: 5, duration: 'eighth'}
];
const library = {
  phrase: {notes: phrase},
  chord: {notes: [{type: 'chord', duration: 'half', tones: [{string: 5, fret: 0}, {string: 4, fret: 2}]}]}
};
const base = {exerciseId: 'phrase', tempo: 60, reps: 1, countIn: 0};
const duration = (...sets) => routineDuration({sets}, id => library[id]);

describe('routine estimates in milliseconds', () => {
  it('reports zero for an empty routine', () => {
    expect(duration()).toBe(0);
  });

  it('counts rests and measures simultaneous tones only once', () => {
    expect(duration(base, {...base, exerciseId: 'chord'})).toBe(4000);
  });

  it.each([[60, 2000], [80, 1500], [120, 1000], [240, 500]])(
    'scales note durations at %i BPM', (tempo, expected) => {
      expect(duration({...base, tempo})).toBe(expected);
    }
  );

  it('includes one initial count-in across three uninterrupted repetitions', () => {
    expect(duration({...base, reps: 3, countIn: 4})).toBe(10000);
  });

  it('adds one pulse sequence and silent gap before the final repeat count-in', () => {
    expect(duration({...base, reps: 3, countIn: 4, countInBetweenReps: true})).toBe(20500);
  });

  it('skips the warning for single iterations and zero-beat count-ins', () => {
    expect(duration({...base, reps: 2, countInBetweenReps: true})).toBe(4000);
    expect(duration({...base, countIn: 2, countInBetweenReps: true})).toBe(4000);
  });

  it('honours each warning setting separately from the count-in', () => {
    const repeated = {...base, reps: 3};
    expect(duration({...repeated, lastWarning:'always'})).toBe(8500);
    expect(duration({...repeated, lastWarning:'off', countIn:4, countInBetweenReps:true})).toBe(18000);
    expect(duration({...base, lastWarning:'always'})).toBe(2000);
    expect(duration({...repeated, lastWarning:'always'}, {...repeated, lastWarning:'always'})).toBe(17000);
  });

  it('inherits the previous count-in in beats at the new tempo', () => {
    expect(duration({...base, countIn: 4}, {...base, tempo: 120, reps: 2, countInBetweenReps: true}))
      .toBe(14500);
  });

  it('uses the latest explicit count-in and resets inheritance for a new routine', () => {
    expect(duration({...base, countIn: 4}, {...base, countIn: 2}, base)).toBe(14000);
    expect(duration(base)).toBe(2000);
  });

  it('ignores missing exercises including their count-ins', () => {
    expect(duration({...base, exerciseId: 'missing', countIn: 4, reps: 3, countInBetweenReps: true}, base))
      .toBe(2000);
  });

  it.each([[0, 4], [undefined, 4], [2.8, 3], [40, 30]])('resolves count-in %s', (countIn, beats) => {
    expect(countInBeats({countIn}, 4)).toBe(beats);
  });

  it.each([[0, '00:00'], [59500, '01:00'], [60001, '01:01'], [3600000, '60:00']])(
    'rounds %i ms up for display', (ms, expected) => expect(formatTime(ms)).toBe(expected)
  );
});

describe('scheduled exercise events in seconds', () => {
  const set = {...base, tempo: 120, reps: 3};

  it('keeps silent gaps and plays all repetitions back to back', () => {
    const events = repetitionEvents(phrase, set, 0, 0, 10);
    expect(events.map(e => e.when)).toEqual([10, 10.75, 11, 11.75, 12, 12.75]);
    const last = events.at(-1);
    expect(last.when + last.duration - 10).toBe(duration(set) / 1000);
  });

  it('does not schedule notes across an always-on warning in a continuous set', () => {
    const warned = {...set, lastWarning:'always'};
    expect(repetitionEvents(phrase, warned, 0, 0, 10).map(e => e.when)).toEqual([10,10.75,11,11.75]);
    expect(repetitionEvents(phrase, warned, 2, 0, 14).map(e => e.when)).toEqual([14,14.75]);
  });

  it('limits the scheduling window to one repetition when a new count-in is needed', () => {
    const events = repetitionEvents(phrase, {...set, countIn: 4, countInBetweenReps: true}, 0, 0, 10);
    expect(events.map(e => e.when)).toEqual([10, 10.75]);
  });

  it('resumes mid-repetition then starts the next one at its first note', () => {
    const events = repetitionEvents(phrase, set, 1, 2, 10);
    expect(events.map(e => [e.midi, e.when])).toEqual([[45, 10], [40, 10.25], [45, 11]]);
  });

  it('preserves triplet timing through the last repetition', () => {
    const notes = Array.from({length: 6}, () => ({...phrase[0], duration: 'sixteenth-triplet'}));
    const events = repetitionEvents(notes, {...set, reps: 20}, 0, 0, 0);
    expect(events).toHaveLength(120);
    expect(events.at(-1).when + events.at(-1).duration).toBeCloseTo(10, 9);
  });
});
