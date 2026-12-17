import { describe, it, expect, vi } from 'vitest';
import { usePracticePage } from './practice-page.js';

const page = usePracticePage('metronome');
const { $, set, all } = page;
const state = () => page.window.getMetronomeState();
const timing = (meterTop, meterUnit, clickDuration) => ({meterTop, meterUnit, clickDuration});

describe('metronome subdivisions', () => {
  it.each([
    [4, 4, 'whole', 1], [4, 4, 'half', 2], [4, 4, 'quarter', 4],
    [4, 4, 'quarterTriplet', 6], [4, 4, 'eighth', 8], [4, 4, 'eighthTriplet', 12],
    [4, 4, 'sixteenth', 16], [4, 4, 'sixteenthTriplet', 24],
    [3, 4, 'eighth', 6], [6, 8, 'eighth', 6], [7, 8, 'sixteenth', 14],
    [2, 2, 'quarter', 4], [5, 16, 'sixteenth', 5]
  ])('%i/%i with %s clicks gives %i pulses and loops', (top, unit, duration, pulses) => {
    const meter = timing(top, unit, duration);
    expect(page.window.setMetronomeTiming(meter, pulses)).toBe(true);
    expect(state()).toMatchObject({...meter, pulses});
    const seen = [];
    page.window.strummingOnPulse = (index, count) => seen.push([index, count]);
    // 100 BPM gives an exact integer number of milliseconds per grid step.
    set('#tempo', 100, 'input');
    $('#play').click();
    vi.advanceTimersByTime(top * 600);
    expect(seen).toEqual([...Array.from({length: pulses}, (_, i) => [i, pulses]), [0, pulses]]);
  });

  it.each([
    [17, 4, 'quarter', 17], [4, 3, 'quarter', 4], [4, 4, 'unknown', 4],
    [4, 4, 'eighth', 7], [3, 4, 'half', 2]
  ])('rejects incompatible saved timing %i/%i %s (%i pulses)', (top, unit, click, count) => {
    const original = state();
    expect(page.window.setMetronomeTiming(timing(top, unit, click), count)).toBe(false);
    expect(state()).toEqual(original);
  });

  it('falls back to an available duration when changing meter', () => {
    set('#sigUnit', 8);
    expect(state()).toMatchObject({clickDuration: 'eighth', pulses: 4});
    expect($('#clickDuration').selectedOptions[0].hidden).toBe(false);
  });
});

describe('tempo and accents', () => {
  it.each([[40, 'minus'], [220, 'plus']])('respects the %i BPM limit', (limit, button) => {
    set('#tempo', limit, 'input');
    $('#' + button).click();
    expect(state().bpm).toBe(limit);
  });

  it('reschedules once when tempo changes and stops cleanly', () => {
    const pulse = vi.fn();
    page.window.strummingOnPulse = pulse;
    set('#tempo', 100, 'input');
    $('#play').click();
    vi.advanceTimersByTime(600);
    set('#tempo', 200, 'input');
    vi.advanceTimersByTime(300);
    $('#play').click();
    vi.advanceTimersByTime(1200);
    expect(pulse.mock.calls).toEqual([[0, 4], [1, 4], [2, 4]]);
    expect(page.window.isMetronomePlaying()).toBe(false);
  });

  it.each([[5, '3+2', [4]], [6, '3+3', [4]], [7, '2+2+3', [3, 5]], [7, '3+2+2', [4, 6]]])(
    'marks the correct secondary accents in %i/8 grouped %s', (top, grouping, accents) => {
      set('#sigTop', top);
      set('#sigUnit', 8);
      set('#metroGrouping', grouping);
      expect(all('.metro-downbeat').map(el => el.textContent)).toEqual(['1']);
      expect(all('.metro-accent').map(el => Number(el.textContent))).toEqual(accents);
    }
  );

  it('sounds distinct downbeat, subdivision, regular and group accent clicks', () => {
    const frequencies = [];
    page.window.ctx = {
      currentTime: 0,
      createGain: () => ({gain: {setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}}),
      createOscillator: () => ({
        frequency: {}, connect() {}, start() { frequencies.push(this.frequency.value); }, stop() {}
      })
    };
    set('#metroGrouping', '2+2');
    set('#clickDuration', 'eighth');
    set('#tempo', 100, 'input');
    $('#play').click();
    vi.advanceTimersByTime(2400);
    expect(frequencies).toEqual([1000, 520, 700, 520, 840, 520, 700, 520, 1000]);
  });
});
