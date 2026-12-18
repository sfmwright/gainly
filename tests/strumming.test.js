import { it, describe, expect, vi } from 'vitest';
import { usePracticePage } from './practice-page.js';

const page = usePracticePage('metronome', 'strumming');
const { $, all, set } = page;
const directions = () => all('[data-pulse] strong').map(el => el.textContent).join('');
const current = () => $('#strumCurrentChordName').textContent;
const store = 'gainly.strummingPatterns.v1';

function save(name) {
  const form = $('#strumSavePattern');
  form.elements.patternName.value = name;
  form.dispatchEvent(new page.window.Event('submit', {cancelable: true}));
}

describe('patterns and shared timing', () => {
  it.each([
    [0, '4/4', 'quarter', '↓↓↓↓'], [1, '4/4', 'eighth', '↓↑↓↑↓↑↓↑'],
    [2, '4/4', 'eighth', '↓—↓↑—↑↓↑'], [3, '3/4', 'quarter', '↓↓↓'],
    [4, '6/8', 'eighth', '↓↑↑↓↑↑']
  ])('loads preset %i with its meter and strokes', (index, meter, subdivision, steps) => {
    set('#strumPatternChoice', 'preset|' + index);
    expect($('#strumMeter').textContent).toBe(meter + ' BAR');
    expect($('#clickDuration').value).toBe(subdivision);
    expect(directions()).toBe(steps);
  });

  it('cycles through up, rest and down, disabling percussion on rests', () => {
    set('#strumPatternChoice', 'preset|0');
    for (const symbol of ['↑', '—', '↓']) {
      $('[data-pulse="0"]').click();
      expect(directions()[0]).toBe(symbol);
      expect($('[data-percussion-pulse="0"]').disabled).toBe(symbol === '—');
    }
  });

  it('keeps edits when extending and shortening a pattern', () => {
    set('#strumPatternChoice', 'preset|0');
    $('[data-pulse="1"]').click();
    set('#strumSubdivision', 'eighth');
    expect(directions()).toBe('↓↑↓↓↓↑↓↑');
    set('#sigTop', 3);
    expect(directions()).toBe('↓↑↓↓↓↑');
  });

  it('restores saved strokes, percussion and timing after choosing another preset', () => {
    set('#strumPatternChoice', 'preset|3');
    $('[data-percussion-pulse="1"]').click();
    save('Waltz variation');
    set('#strumPatternChoice', 'preset|1');
    set('#strumPatternChoice', 'saved|0');
    expect(directions()).toBe('↓↓↓');
    expect($('#sigTop').value).toBe('3');
    expect($('[data-percussion-pulse="1"]').getAttribute('aria-pressed')).toBe('true');
  });

  it('rejects duplicate pattern names regardless of whitespace and casing', () => {
    save('Practice');
    save('  PRACTICE ');
    expect(JSON.parse(page.window.localStorage.getItem(store))).toHaveLength(1);
    expect($('#strumPatternStatus').textContent).toMatch(/already/);
  });

  it('changes metronome tempo from the strumming page', () => {
    set('#strumTempo', 120, 'input');
    expect(page.window.getMetronomeState().bpm).toBe(120);
    expect($('#tempo').value).toBe('120');
  });

  it('keeps the trainer tempo in sync with metronome controls', () => {
    set('#tempo', 100, 'input');
    $('#plus').click();
    expect($('#strumTempo').value).toBe('105');
    expect($('#strumTempoValue').textContent).toContain('105 BPM');
  });
});

describe('chord sequences', () => {
  it.each([
    ['0|major', ['C|major', 'D|minor', 'E|minor', 'F|major', 'G|major', 'A|minor']],
    ['9|minor', ['C|major', 'D|minor', 'E|minor', 'F|major', 'G|major', 'A|minor']],
    ['7|major', ['G|major', 'A|minor', 'B|minor', 'C|major', 'D|major', 'E|minor']],
    ['2|minor', ['D|minor', 'F|major', 'G|minor', 'A|minor', 'A#|major', 'C|major']]
  ])('groups the available major and minor chords in key %s', (key, expected) => {
    set('#strumKey', key);
    const inKey = all('#strumChordChoice optgroup[label="In key"] option').map(o => o.value);
    expect(inKey.sort()).toEqual(expected.sort());
    expect(all('#strumChordChoice optgroup[label="Outside key"] option')).toHaveLength(18);
  });

  it('updates the key warning when the selected chord changes', () => {
    set('#strumKey', '0|major');
    expect($('.strum-chord-key-status').textContent).toBe('In key');
    set('[data-chord-index="0"]', 'G|minor');
    expect($('.strum-chord-key-status').textContent).toBe('Outside key');
  });

  it('reorders and removes chords while keeping at least one', () => {
    $('#strumAddChord').click();
    $('[data-move-chord="-1"][data-index="1"]').click();
    expect(all('[data-chord-index]').map(el => el.value)).toEqual(['C|major', 'G|major']);
    $('[data-remove-chord="0"]').click();
    expect($('[data-remove-chord="0"]').disabled).toBe(true);
    expect(current()).toBe('G major');
  });

  it('advances exactly once per bar and loops back to the first chord', () => {
    set('#strumTempo', 100, 'input');
    $('#strumAddChord').click();
    $('#strumPlay').click();
    vi.advanceTimersByTime(2399);
    expect(current()).toBe('G major');
    vi.advanceTimersByTime(1);
    expect(current()).toBe('C major');
    vi.advanceTimersByTime(2400);
    expect(current()).toBe('G major');
    $('#strumPlay').click();
    expect(page.window.isMetronomePlaying()).toBe(false);
  });

  it('keeps the current stroke and chord sequence when tempo changes mid-bar', () => {
    set('#strumPatternChoice', 'preset|0');
    set('#tempo', 100, 'input');
    $('#strumAddChord').click();
    $('#strumPlay').click();
    vi.advanceTimersByTime(1200);
    set('#tempo', 200, 'input');
    expect($('#strumPatternChoice').value).toBe('preset|0');
    expect($('.active-pulse').dataset.pulse).toBe('2');
    vi.advanceTimersByTime(300);
    expect($('.active-pulse').dataset.pulse).toBe('3');
    vi.advanceTimersByTime(300);
    expect(current()).toBe('C major');
  });

  it('leaves a separately started metronome running on stop', () => {
    $('#play').click();
    $('#strumPlay').click();
    page.window.stopStrummingTrainer();
    expect(page.window.isMetronomePlaying()).toBe(true);
  });
});

describe('generated patterns', () => {
  it.each([[0,'↓↑↓↑↓↑↓—'], [0.99,'↓———————']])('produces a different pattern with random sample %s', (sample, expected) => {
    set('#strumPatternChoice', 'preset|1');
    page.window.Math.random = () => sample;
    $('#strumGeneratePattern').click();
    expect(directions()).toBe(expected);
    expect($('#strumPatternChoice').value).toBe('');
    expect($('#strumMeter').textContent).toBe('4/4 BAR');
  });

  it('retains the generated pattern after a failed save and allows retry', () => {
    $('#strumGeneratePattern').click();
    const pattern = directions();
    vi.spyOn(page.window.Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('Quota exceeded');
    });
    save('Warm up');
    expect($('#strumPatternStatus').textContent).toContain('Could not save');
    expect(directions()).toBe(pattern);
    save('Warm up');
    expect(JSON.parse(page.window.localStorage.getItem(store))).toHaveLength(1);
  });
});
