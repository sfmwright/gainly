import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const {
  timeSignatureBeats, alignTabBarBoundary, exerciseBars, restsToFillExerciseBar,
  editBar
} = createRequire(import.meta.url)('../practice.js');

const note = (duration, fret = 0) => ({type: 'note', string: 5, fret, duration});
const rest = duration => ({type: 'rest', duration, letRing: false, message: ''});

describe('tablature timing', () => {
  it.each([['4/4', 4], ['3/4', 3], ['6/8', 3], ['7/8', 3.5], ['2/2', 4], ['invalid', 4]])(
    'measures %s in quarter-note beats', (timeSignature, beats) => {
      expect(timeSignatureBeats({timeSignature})).toBe(beats);
    }
  );

  it('snaps triplet rounding errors to the boundary without moving short notes', () => {
    expect(alignTabBarBoundary(3.999999999, 4)).toBe(4);
    expect(alignTabBarBoundary(6.000000001, 3)).toBe(6);
    expect(alignTabBarBoundary(3.875, 4)).toBe(3.875);
  });
});

describe('four-beat exercise editor', () => {
  it('starts a blank exercise with one empty bar', () => {
    expect(exerciseBars([])).toEqual([{start: 0, end: 0, beats: 0, endBeat: 0}]);
  });

  it.each([['eighth-triplet', 12], ['sixteenth-triplet', 24], ['quarter-triplet', 6]])(
    'starts the next bar after %s × %i',
    (duration, count) => {
      const notes = Array.from({length: count}, () => note(duration));
      const bars = exerciseBars([...notes, note('quarter')], true);
      expect(bars).toHaveLength(2);
      expect(bars[0].end).toBe(count);
      expect(bars[1].start).toBe(count);
      expect(restsToFillExerciseBar(bars[0], 0)).toEqual([]);
    }
  );

  it('counts held notes across a boundary without duplicating the note', () => {
    const notes = [note('dotted-whole')];
    expect(exerciseBars(notes)).toHaveLength(1);
    const bars = exerciseBars(notes, true);
    expect(bars[1]).toEqual({start: 1, end: 1, beats: 0, endBeat: 6});
    expect(restsToFillExerciseBar(bars[1], 1)).toEqual([rest('half')]);
  });

  it.each([
    [[], 'whole'], [[note('quarter')], 'dotted-half'],
    [[note('dotted-half'), rest('eighth')], 'eighth']
  ])('fills incomplete bars with a single silent rest when possible: %j', (notes, duration) => {
    expect(restsToFillExerciseBar(exerciseBars(notes)[0], 0)).toEqual([rest(duration)]);
  });

  it('fills a triplet gap exactly', () => {
    const notes = [note('dotted-half'), note('quarter-triplet')];
    const padding = restsToFillExerciseBar(exerciseBars(notes)[0], 0);
    expect(padding).toEqual([rest('eighth-triplet')]);
  });

  it('combines straight and triplet rests to keep the following bar on beat one', () => {
    const partial = [note('dotted-half'), note('eighth-triplet'), note('sixteenth')];
    const notes = [note('whole'), ...partial];
    editBar(notes, 'up', 1);
    expect(notes.slice(3, 5)).toEqual(expect.arrayContaining([
      rest('sixteenth'), rest('sixteenth-triplet')
    ]));
    expect(exerciseBars(notes)[0].beats).toBeCloseTo(4);
    expect(exerciseBars(notes)[1].start).toBe(5);
  });

  it('leaves an unrepresentable gap alone instead of overfilling the bar', () => {
    const notes = [note('dotted-half'), note('quarter-triplet'), note('sixteenth')];
    expect(restsToFillExerciseBar(exerciseBars(notes)[0], 0)).toEqual([]);
  });
});

describe('bar editing', () => {
  it.each([['down', 0, 1], ['up', 1, 0]])('moves %s and selects the moved bar', (action, index, selected) => {
    const notes = [note('whole', 1), note('whole', 2), note('whole', 3)];
    expect(editBar(notes, action, index).selected).toBe(selected);
    expect(notes.map(n => n.fret)).toEqual([2, 1, 3]);
  });

  it.each([['down', 0], ['up', 1]])('pads a partial final bar when moving %s', (action, index) => {
    const notes = [note('whole'), note('quarter', 3)];
    editBar(notes, action, index);
    expect(notes).toEqual([note('quarter', 3), rest('dotted-half'), note('whole')]);
    expect(exerciseBars(notes)[1].start).toBe(2);
  });

  it.each(['up', 'down', 'undo'])('ignores unavailable actions: %s', action => {
    const notes = [note('whole')];
    expect(editBar(notes, action, 0)).toBeNull();
    expect(notes).toEqual([note('whole')]);
  });

  it('duplicates chord tones independently and reveals the new steps', () => {
    const notes = [{type: 'chord', duration: 'half', tones: [{string: 3, fret: 4}]}, rest('half')];
    expect(editBar(notes, 'duplicate', 0)).toEqual({selected: 1, reveal: [2, 3]});
    expect(notes.slice(2)).toEqual(notes.slice(0, 2));
    notes[2].tones[0].fret = 8;
    expect(notes[0].tones[0].fret).toBe(4);
  });

  it('restores a deleted multi-step bar in its original position', () => {
    const notes = [note('whole'), note('half', 4), rest('half'), note('quarter', 6)];
    const original = structuredClone(notes);
    const {undo} = editBar(notes, 'delete', 1);
    expect(notes).toEqual([original[0], original[3]]);
    expect(editBar(notes, 'undo', 0, undo).selected).toBe(1);
    expect(notes).toEqual(original);
  });
});
