import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePracticePage } from './practice-page.js';

const page = usePracticePage('skill-games');
const { $, all, set } = page;
const score = () => Number($('#skillScore').textContent);
const bests = () => JSON.parse(page.window.localStorage.getItem('gainly.skillGames.best.v1'));
const answer = pitch => $('[data-note-answer="' + pitch + '"]').click();
const fret = index => $('[data-fret-position="' + index + '"]').click();
const interval = n => $('[data-ear-interval="' + n + '"]').click();

beforeEach(() => {
  // Pick the first eligible target (open high E, C, or unison).
  page.window.Math.random = () => 0;
});

function start(game, level = 'beginner') {
  set('#skillGame', game);
  set('#skillLevel', level);
  $('#skillStart').click();
}

describe('Name That Note', () => {
  it.each([[0, 60], [1, 30], [2, 12]])('after %i mistakes awards %i points across six strings', (misses, points) => {
    start('name');
    for (let i = 0; i < misses; i++) answer(i);
    answer(4);
    expect(score()).toBe(points);
    expect(bests()['name-beginner']).toBe(points);
    expect($('#skillPrompt').textContent).toContain('fret 1');
    answer(5);
    expect(score()).toBe(points + 60);
  });

  it('requires a string and multiplies by only the enabled strings', () => {
    const strings = all('#skillStrings input');
    strings.forEach(input => input.click());
    expect($('#skillStart').disabled).toBe(true);
    strings[1].click();
    $('#skillStart').click();
    expect($('#skillPrompt').textContent).toContain('B string');
    answer(11);
    expect(score()).toBe(10);
  });

  it.each([['beginner', 20], ['novice', 15], ['intermediate', 10], ['advanced', 5], ['god', 5]])(
    'ends %s after %i seconds', (level, seconds) => {
      start('name', level);
      vi.advanceTimersByTime(seconds * 1000 - 100);
      expect($('#skillTime').textContent).toBe('1 s');
      vi.advanceTimersByTime(100);
      expect($('#skillStatus').textContent).toContain('Time’s up');
      answer(4);
      expect(score()).toBe(0);
    }
  );

  it.each([['beginner', 3], ['god', 1]])('ends %s after %i incorrect answers', (level, limit) => {
    start('name', level);
    for (let i = 0; i < limit; i++) {
      expect($('#skillStart').disabled).toBe(true);
      answer(i);
    }
    expect($('#skillStart').disabled).toBe(false);
    expect($('#skillStatus').textContent).toContain('The note was E');
  });

  it('clears only the selected game after confirmation', () => {
    start('name');
    answer(4);
    $('#skillStop').click();
    start('ear');
    interval(0);
    $('#skillStop').click();
    page.window.confirm = () => false;
    $('#skillClearRecords').click();
    expect(bests()).toEqual({'name-beginner': 60, 'ear-beginner': 1});
    page.window.confirm = () => true;
    $('#skillClearRecords').click();
    expect(bests()).toEqual({'name-beginner': 60});
  });
});

describe('Fretboard Finder', () => {
  it.each([['beginner', 2], ['novice', 5], ['intermediate', 10], ['god', 12]])(
    '%s asks for %i distinct C positions', (level, count) => {
      start('finder', level);
      expect($('#skillPrompt').textContent).toContain('Find C · 0 of ' + count);
      const positions = [8, 20, 26, 38, 55, 67, 85, 97, 103, 115, 133, 145];
      fret(8);
      fret(8);
      expect($('#skillPrompt').textContent).toContain('1 of');
      for (const index of positions.slice(1, count)) fret(index);
      expect(score()).toBe(1);
      fret(0);
      expect($('#skillStatus').textContent).toContain('Round complete');
      vi.advanceTimersByTime(450);
      expect($('#skillPrompt').textContent).toContain('Find C♯');
    }
  );

  it('carries wrong guesses across rounds', () => {
    start('finder');
    fret(0);
    fret(1);
    fret(8);
    fret(20);
    vi.advanceTimersByTime(450);
    fret(0);
    expect($('#skillStart').disabled).toBe(false);
    expect(score()).toBe(1);
  });

  it('cancels the pending question on stop', () => {
    start('finder');
    fret(8);
    fret(20);
    $('#skillStop').click();
    vi.advanceTimersByTime(21000);
    expect($('#skillStatus').textContent).toContain('Run ended');
  });
});

describe('Ear Trainer', () => {
  it.each([
    ['beginner', [0, 4, 7]], ['novice', [0, 3, 4, 5, 7, 11]],
    ['intermediate', [0, 2, 3, 4, 5, 7, 9, 10, 11]],
    ['god', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]
  ])('offers the expected intervals for %s', (level, expected) => {
    start('ear', level);
    expect(all('[data-ear-interval]').map(el => +el.dataset.earInterval)).toEqual(expected);
  });

  it('allows two replays per question and scores each answer once', () => {
    start('ear');
    const replay = $('#skillEarReplay');
    replay.click();
    expect(replay.disabled).toBe(false);
    replay.click();
    expect(replay.disabled).toBe(true);
    interval(0);
    interval(0);
    expect(score()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(replay.disabled).toBe(false);
    interval(4);
    expect(score()).toBe(2);
  });

  it('reveals the correct interval after a miss and ends god mode immediately', () => {
    start('ear', 'god');
    interval(7);
    expect($('#skillStatus').textContent).toContain('Unison');
    expect($('#skillStart').disabled).toBe(false);
    expect(score()).toBe(0);
  });
});

describe('timed audio feedback', () => {
  it('raises the countdown pitch in the last five seconds', () => {
    const schedule = vi.fn();
    page.window.AudioContext = class {
      state = 'running';
      currentTime = 0;
      createOscillator() {
        return {frequency:{setValueAtTime:schedule}, connect:vi.fn(), start:vi.fn(), stop:vi.fn()};
      }
      createGain() {
        return {gain:{setValueAtTime:vi.fn(), exponentialRampToValueAtTime:vi.fn()}, connect:vi.fn()};
      }
    };
    start('name', 'intermediate');
    expect(schedule).toHaveBeenCalledWith(520,0);
    vi.advanceTimersByTime(5100);
    expect($('#skillTime').textContent).toBe('5 s');
    expect(schedule).toHaveBeenLastCalledWith(880,0);
    $('#skillStop').click();
    schedule.mockClear();
    vi.advanceTimersByTime(6000);
    expect(schedule).not.toHaveBeenCalled();
  });

  it('keeps scoring when the browser blocks audio creation', () => {
    page.window.AudioContext = class {
      constructor() { throw new Error('Unavailable'); }
    };
    start('name');
    answer(4);
    expect(score()).toBe(60);
  });
});
