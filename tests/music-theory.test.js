import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const {
  scales, modes, pitches, parentMajor, pentatonic, circleKey, majorNames,
  minorNames, chords, extensions, buildChord
} = createRequire(import.meta.url)('../assets/music-theory.js');

const chromatic = 'C C# D D# E F F# G G# A A# B'.split(' ');
const names = notes => notes.map(pc => chromatic[pc]).join(' ');

// Read the expected notes from a chromatic row starting on the chosen root.
function transpose(cNotes, root) {
  const row = chromatic.slice(root).concat(chromatic.slice(0, root));
  return cNotes.split(' ').map(note => row[chromatic.indexOf(note)]).join(' ');
}

describe('scale construction', () => {
  const definitions = {
    Major: 'C D E F G A B',
    'Natural minor': 'C D D# F G G# A#',
    'Harmonic minor': 'C D D# F G G# B',
    'Melodic minor': 'C D D# F G A B'
  };

  it('covers every selectable scale', () => {
    expect(Object.keys(scales).sort()).toEqual(Object.keys(definitions).sort());
  });

  it.each(Object.entries(definitions))('%s transposes to all twelve roots', (name, expected) => {
    chromatic.forEach((key, root) => {
      expect(names(pitches(root, scales[name])), key).toBe(transpose(expected, root));
    });
  });

  it.each([
    [false, false, 'C D# F G A#'],
    [true, false, 'C D# F G A# F#'],
    [false, true, 'C D# F G A# D'],
    [true, true, 'C D# F G A# F# D']
  ])('minor pentatonic with blues=%s and ninth=%s', (blues, ninth, expected) => {
    chromatic.forEach((key, root) => {
      expect(names(pitches(root, pentatonic(blues, ninth))), key).toBe(transpose(expected, root));
    });
  });
});

describe('relative modes', () => {
  const modeNames = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'];
  modeNames.forEach((mode, index) => {
    it(mode + ' starts on the correct degree of every parent major scale', () => {
      chromatic.forEach((key, parent) => {
        const major = pitches(parent, scales.Major);
        const root = major[index];
        expect(parentMajor(root, index), key).toBe(parent);
        expect(pitches(root, modes[index]), key).toEqual(major.slice(index).concat(major.slice(0, index)));
      });
    });
  });
});

describe('circle of fifths', () => {
  const pairs = [
    ['C', 'A', 0, 9], ['G', 'E', 7, 4], ['D', 'B', 2, 11], ['A', 'F#', 9, 6],
    ['E', 'C#', 4, 1], ['B', 'G#', 11, 8], ['F#', 'D#', 6, 3], ['C#', 'A#', 1, 10],
    ['Ab', 'F', 8, 5], ['Eb', 'C', 3, 0], ['Bb', 'G', 10, 7], ['F', 'D', 5, 2]
  ];

  pairs.forEach(([majorName, minorName, majorRoot, minorRoot], index) => {
    it(majorName + ' major and ' + minorName + ' minor share seven diatonic chords', () => {
      const major = circleKey(index, false);
      const minor = circleKey(index, true);
      expect([majorNames[index], minorNames[index]]).toEqual([majorName, minorName]);
      expect([major.root, minor.root]).toEqual([majorRoot, minorRoot]);
      expect(major.qualities).toEqual(['', 'm', 'm', '', '', 'm', '°']);
      expect(minor.qualities).toEqual(['m', '°', '', 'm', 'm', '', '']);
      expect(minor.triads).toEqual(major.triads.slice(5).concat(major.triads.slice(0, 5)));
      const expected = ['C E G', 'D F A', 'E G B', 'F A C', 'G B D', 'A C E', 'B D F'];
      expect(major.triads.map(names)).toEqual(expected.map(triad => transpose(triad, majorRoot)));
    });
  });
});

describe('chord construction', () => {
  const definitions = {
    Major: 'C E G', Minor: 'C D# G', Diminished: 'C D# F#', Augmented: 'C E G#',
    'Sus 2': 'C D G', 'Sus 4': 'C F G', 'Dominant 7': 'C E G A#',
    'Major 7': 'C E G B', 'Minor 7': 'C D# G A#', 'Half diminished 7': 'C D# F# A#',
    'Diminished 7': 'C D# F# A', 'Major 6': 'C E G A', 'Minor 6': 'C D# G A'
  };

  it('covers every selectable chord quality', () => {
    expect(Object.keys(chords).sort()).toEqual(Object.keys(definitions).sort());
  });

  it.each(Object.entries(definitions))('%s has the correct pitches in every key', (quality, expected) => {
    chromatic.forEach((key, root) => {
      expect(names(buildChord(root, quality).pitchSet), key).toBe(transpose(expected, root));
    });
  });

  it.each([
    [13, '♭9', 'C#'], [14, '9', 'D'], [15, '♯9', 'D#'], [17, '11', 'F'],
    [18, '♯11', 'F#'], [20, '♭13', 'G#'], [21, '13', 'A']
  ])('maps extension %i to %s in every key', (interval, label, note) => {
    expect(extensions).toContainEqual([interval, label]);
    chromatic.forEach((key, root) => {
      const chord = buildChord(root, 'Dominant 7', [interval]);
      expect(names(chord.pitchSet), key).toBe(transpose('C E G A# ' + note, root));
      expect(chord.components.at(-1)).toEqual([interval, label]);
    });
  });

  it('retains both degree labels when an extension duplicates an existing pitch', () => {
    const chord = buildChord(0, 'Sus 2', [14, 17, 21]);
    expect(chord.components.map(([, label]) => label)).toEqual(['R', '2', '5', '9', '11', '13']);
    expect(names(chord.pitchSet)).toBe('C D G F A');
    expect(chord.unique.map(([, label]) => label)).toEqual(['R', '2', '5', '11', '13']);
  });
});
