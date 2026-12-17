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

  it('counts in before each repetition without a trailing count-in', () => {
    expect(duration({...base, reps: 3, countIn: 4, countInBetweenReps: true})).toBe(18000);
  });

  it('inherits the previous count-in in beats at the new tempo', () => {
    expect(duration({...base, countIn: 4}, {...base, tempo: 120, reps: 2, countInBetweenReps: true}))
      .toBe(12000);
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
