import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const { toneName, inversionRoles, buildShape } = createRequire(import.meta.url)('../assets/triads.js');

describe('triad spelling', () => {
  it.each([
    [0, 'major', ['C', 'E', 'G']],
    [9, 'minor', ['A', 'C', 'E']],
    [5, 'minor', ['F', 'Ab', 'C']],
    [6, 'major', ['F#', 'A#', 'C#']],
    [1, 'major', ['C#', 'E#', 'G#']],
    [3, 'major', ['D#', 'F##', 'A#']],
  ])('spells root %i in %s using the correct letter names', (root, quality, names) => {
    expect(['root', 'third', 'fifth'].map(role => toneName(root, quality, role))).toEqual(names);
  });
});

describe('triad voicings on a standard guitar', () => {
  const open = [64, 59, 55, 50, 45, 40];

  it('plays a G major shape on the three highest strings in first inversion', () => {
    expect(buildShape(7, 4, 1, 2).map(n => n.fret)).toEqual([4, 3, 3]);
  });

  for (const third of [3, 4]) {
    const quality = third === 3 ? 'minor' : 'major';
    const intervals = [[0, third, 7], [third, 7, 0], [7, 0, third]];
    it.each([0, 1, 2])(quality + ' inversion %i fits every key and string group', inversion => {
      expect(inversionRoles(third, inversion)).toEqual(intervals[inversion]);
      for (let root = 0; root < 12; root++) {
        for (const start of [5, 4, 3, 2]) {
          const shape = buildShape(root, third, inversion, start);
          const context = 'root ' + root + ', lowest string index ' + start;
          expect(shape.map(n => n.string), context).toEqual([start, start - 1, start - 2]);
          expect(shape.map(n => (n.midi - root) % 12), context).toEqual(intervals[inversion]);
          shape.forEach((n, i) => {
            expect(n.fret, context).toBeGreaterThanOrEqual(0);
            expect(n.fret, context).toBeLessThanOrEqual(24);
            expect(n.midi, context).toBe(open[n.string] + n.fret);
            if (i) expect(n.midi, context).toBeGreaterThan(shape[i - 1].midi);
          });
        }
      }
    });
  }
});
