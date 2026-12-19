import { beforeEach, describe, expect, it, vi } from 'vitest';
import { browserScript } from './browser-script.js';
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
  page.window.Element.prototype.scrollIntoView = vi.fn();
  page.window.Element.prototype.getAnimations = () => [];
});

function start(game, level = 'beginner', mode = 'challenge') {
  if ($('#skillMode').value !== mode) set('#skillMode', mode);
  $('#skillGames [data-game="' + game + '"]').click();
  set('#skillLevel', level);
  $('#skillStart').click();
  if (game !== 'ear' && game !== 'repair') vi.advanceTimersByTime(3000);
}

describe('Name That Note', () => {
  it.each([[0, 30], [10000, 26], [19000, 20]])('awards %i ms responses the correct speed bonus', (delay, points) => {
    start('name');
    vi.advanceTimersByTime(delay);
    answer(4);
    expect(score()).toBe(points);
    expect(bests()['name-beginner']).toBe(points);
    expect($('#skillPrompt').textContent).toContain('fret 1');
    answer(5);
    expect(score()).toBe(points + 30);
  });

  it('moves past a miss and keeps the strike after a correct answer', () => {
    start('name');
    answer(0);
    answer(4);
    expect(score()).toBe(0);
    vi.advanceTimersByTime(720);
    answer(5);
    expect(score()).toBe(30);
    expect(all('#skillStrikeIcons .taken')).toHaveLength(1);
  });

  it('requires a string and multiplies by only the enabled strings', () => {
    const strings = all('#skillStrings input');
    strings.forEach(input => input.click());
    expect($('#skillStart').disabled).toBe(true);
    strings[1].click();
    $('#skillUnlimited').click();
    start('name', 'beginner', 'practice');
    expect($('#skillPrompt').textContent).toContain('B string');
    answer(11);
    expect(score()).toBe(15);
  });

  it.each([['beginner', 20], ['novice', 15], ['intermediate', 10], ['advanced', 7], ['god', 5]])(
    'charges a strike on %s timeout after %i seconds', (level, seconds) => {
      start('name', level);
      vi.advanceTimersByTime(seconds * 1000 - 100);
      expect($('#skillTime').textContent).toBe('1 s');
      vi.advanceTimersByTime(100);
      expect($('#skillStatus').textContent).toContain('Time’s up');
      answer(4);
      expect(score()).toBe(0);
      vi.advanceTimersByTime(720);
      expect($('#skillStart').disabled).toBe(level !== 'god');
      if (level !== 'god') expect($('#skillPrompt').textContent).toContain('fret 1');
    }
  );

  it.each([['beginner', 5], ['novice', 4], ['intermediate', 3], ['advanced', 2], ['god', 1]])('ends %s after %i incorrect answers', (level, limit) => {
    start('name', level);
    for (let i = 0; i < limit; i++) {
      expect($('#skillStart').disabled).toBe(true);
      answer(0);
      vi.advanceTimersByTime(720);
    }
    expect($('#skillStart').disabled).toBe(false);
    expect($('#skillStatus').textContent).toContain('The note was');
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
    expect(bests()).toEqual({'name-beginner': 30, 'ear-beginner': 10});
    page.window.confirm = () => true;
    $('#skillClearRecords').click();
    expect(bests()).toEqual({'name-beginner': 30});
  });
});

describe('Fretboard Finder', () => {
  it.each([['beginner', 2], ['novice', 4], ['intermediate', 6], ['advanced', 10], ['god', 12]])(
    '%s asks for %i distinct C positions', (level, count) => {
      start('finder', level);
      expect($('#skillFinderNote').textContent).toBe('C');
      expect(all('#skillFinderProgress i')).toHaveLength(count);
      const positions = [8, 20, 26, 38, 55, 67, 85, 97, 103, 115, 133, 145];
      fret(8);
      fret(8);
      expect($('#skillFinderCount').textContent).toContain('1 of');
      expect(score()).toBe(10);
      vi.advanceTimersByTime(1500);
      for (const index of positions.slice(1, count)) fret(index);
      const remaining = {beginner:18, novice:18, intermediate:18, advanced:23, god:22};
      expect(score()).toBe(count * 10 + 25 + remaining[level]);
      fret(0);
      expect($('#skillStatus').textContent).toContain('Round complete');
      vi.advanceTimersByTime(450);
      expect($('#skillFinderNote').textContent).toContain('C♯');
    }
  );

  it('ignores duplicate misses and carries strikes across rounds', () => {
    start('finder');
    fret(0);
    fret(0);
    expect(all('#skillStrikeIcons .taken')).toHaveLength(1);
    fret(8);
    fret(20);
    vi.advanceTimersByTime(450);
    fret(0);
    expect(all('#skillStrikeIcons .taken')).toHaveLength(2);
    expect(score()).toBe(65);
  });

  it('keeps partial points after timeout and starts a fresh round', () => {
    start('finder');
    fret(8);
    vi.advanceTimersByTime(20720);
    expect(score()).toBe(10);
    expect($('#skillFinderCount').textContent).toBe('0 of 2 found');
    expect(all('#skillStrikeIcons .taken')).toHaveLength(1);
  });

  it('gives 28 seconds for all 14 E positions', () => {
    page.window.Math.random = () => 0.35;
    start('finder', 'god');
    expect($('#skillTime').textContent).toBe('28 s');
    expect(all('#skillFinderProgress i')).toHaveLength(14);
  });

  it('cancels the pending question on stop', () => {
    start('finder');
    fret(8);
    fret(20);
    $('#skillStop').click();
    vi.advanceTimersByTime(21000);
    expect($('#skillStatus').textContent).toContain('Game ended');
  });
});

describe('Ear Trainer', () => {
  it.each([
    ['beginner', [0, 4, 7]], ['novice', [0, 2, 3, 4, 5, 7]],
    ['intermediate', [0, 1, 2, 3, 4, 5, 7, 9, 10]],
    ['advanced', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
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
    expect(score()).toBe(5);
    vi.advanceTimersByTime(1000);
    expect(replay.disabled).toBe(false);
    interval(0); // Repeated intervals are possible.
    expect(score()).toBe(15);
    vi.advanceTimersByTime(1000);
    replay.click();
    interval(0);
    expect(score()).toBe(22);
  });

  it('requires an audible random root and restores settings after God mode', () => {
    $('#skillGames [data-game=ear]').click();
    set('#skillEarPlayback','target');
    set('#skillEarRoot','random');
    expect($('#skillEarPlayback').value).toBe('both');
    expect($('#skillEarPlayback').disabled).toBe(true);
    set('#skillEarRoot','2');
    set('#skillEarPlayback','target');
    set('#skillLevel','god');
    set('#skillMode','challenge');
    expect($('#skillEarRoot').value).toBe('random');
    expect($('#skillEarOctave').value).toBe('random');
    expect($('#skillEarPlayback').value).toBe('both');
    set('#skillLevel','advanced');
    set('#skillMode','practice');
    $('#skillUnlimited').click();
    expect($('#skillEarRoot').value).toBe('2');
    expect($('#skillEarPlayback').value).toBe('target');
    $('#skillStart').click();
    $('#skillEarReplay').click();
    expect($('#skillEarReplay').disabled).toBe(true);
  });

  it('shows the strike before ending God mode on a miss', () => {
    start('ear', 'god');
    expect($('#skillEarReplay').disabled).toBe(true);
    interval(7);
    expect($('#skillStrike').hidden).toBe(false);
    vi.advanceTimersByTime(720);
    expect($('#skillStatus').textContent).toContain('Unison');
    expect($('#skillStart').disabled).toBe(false);
    expect(score()).toBe(0);
  });
});

describe('timed audio feedback', () => {
  it('raises the countdown pitch in the last five seconds', () => {
    page.window.practiceClick = vi.fn();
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
    expect(score()).toBe(30);
  });
});

describe('Chord Repair Shop', () => {
  let repair;
  beforeEach(() => {
    repair = page.window.eval([
      browserScript('assets/music-theory.js'),
      browserScript('assets/chord-repair.js'),
      'window.ChordRepair = ChordRepair'
    ].join('\n'));
  });

  it.each(['beginner','novice','intermediate','advanced','god'])('offers reachable %s targets and accepts alternative shapes', level => {
    for (const random of [0, 0.49, 0.999]) {
      page.window.Math.random = () => random;
      const round = repair.puzzle(level);
      expect(repair.solved(round, round.original)).toBe(false);
      const moves = round.target.shapes.map(shape => {
        expect(repair.solved(round, shape)).toBe(true);
        expect(Math.max(...shape) - Math.min(...shape)).toBeLessThan(4);
        const notes = shape.map((fret, i) => {
          expect(fret).toBeGreaterThanOrEqual(round.first);
          expect(fret).toBeLessThan(round.first + 5);
          return ([4,11,7,2,9,4][round.top + i] + fret) % 12;
        });
        expect([...notes].sort()).toEqual([...round.target.tones].sort());
        return shape.filter((fret, i) => fret !== round.original[i]).length;
      });
      expect(Math.min(...moves)).toBe(level === 'god' ? 2 : 1);
      expect(round.minimum).toBe(Math.min(...moves));
      expect(repair.puzzle(level, round.target.name).target.name).not.toBe(round.target.name);
    }
  });

  const move = fret => all('#repairBoard button')[fret - 1].click();
  const check = () => $('#repairCheck').click();

  it('keeps beginner labels and waits for manual advancement after a retry', () => {
    $('#repairAutoPlay').click();
    $('#skillUnlimited').click();
    start('repair','beginner','practice');
    $('#skillHint').click();
    expect($('#skillStatus').textContent).toContain('High E');
    expect($('#repairBoard').textContent).toContain('F♯');
    move(1);
    check();
    expect(score()).toBe(0);
    expect($('#skillStrike').hidden).toBe(false);
    vi.advanceTimersByTime(800);
    move(3);
    check();
    expect(score()).toBe(10);
    vi.advanceTimersByTime(5000);
    expect($('#repairTarget').textContent).toBe('C major');
    check();
    expect($('#repairTarget').textContent).not.toBe('C major');
    expect(bests()).toBeNull();
  });

  it('hides novice pitches, rewards a perfect repair and cancels pending advancement on skip', () => {
    start('repair','novice');
    move(3);
    check();
    expect(all('#repairBoard [aria-pressed=true]').map(b => b.textContent)).toEqual(['●','●','●']);
    expect(bests()['repair-novice']).toBe(15);
    expect($('#repairSuccess').hidden).toBe(false);
    check();
    expect($('#repairSuccess').hidden).toBe(true);
    const target = $('#repairTarget').textContent;
    vi.advanceTimersByTime(1500);
    expect($('#repairTarget').textContent).toBe(target);
  });
});

describe('Practice and Challenge', () => {
  it('keeps the same note after a miss and leaves an existing record untouched', () => {
    expect($('#skillMode').value).toBe('practice');
    start('name');
    answer(4);
    $('#skillStop').click();
    start('name', 'beginner', 'practice');
    expect($('#skillMode').disabled).toBe(true);
    expect($('#skillTimerPanel').hidden).toBe(true);
    answer(0);
    vi.advanceTimersByTime(60000);
    expect($('#skillStatus').textContent).toContain('Try again');
    $('#skillHint').click();
    expect($('#skillStatus').textContent).toContain('open string');
    answer(4);
    answer(5);
    expect(score()).toBe(40);
    $('#skillStop').click();
    expect($('#skillCelebration').open).toBe(false);
    expect(bests()).toEqual({'name-beginner':30});
    expect($('#skillClearRecords').hidden).toBe(true);
  });

  it('keeps a fixed practice target across rounds and resets it in Challenge', () => {
    set('#skillTargetNote', '4');
    start('finder','beginner','practice');
    fret(1);
    fret(0);
    $('#skillHint').click();
    expect($('#skillStatus').textContent).toContain('High E');
    fret(12);
    vi.advanceTimersByTime(500);
    expect(score()).toBe(45);
    expect($('#skillFinderNote').textContent).toBe('E');
    $('#skillStop').click();
    expect(bests()).toBeNull();
    start('finder');
    expect($('#skillFinderNote').textContent).toBe('C');
    expect($('#skillHint').hidden).toBe(true);
  });

  it('supports unlimited ear retries and replay even on God mode', () => {
    start('ear','god','practice');
    interval(7);
    expect($('#skillStatus').textContent).toContain('narrower');
    vi.advanceTimersByTime(3000);
    for (let i=0; i<4; i++) $('#skillEarReplay').click();
    expect($('#skillEarReplay').disabled).toBe(false);
    $('#skillHint').click();
    expect($('#skillStatus').textContent).toContain('same pitch');
    interval(0);
    expect(score()).toBe(10);
    $('#skillStop').click();
    vi.advanceTimersByTime(2000);
    expect($('#skillStart').disabled).toBe(false);
    expect(bests()).toBeNull();
  });

  it('applies level limits without recording points in limited Practice', () => {
    $('#skillUnlimited').click();
    start('name','god','practice');
    answer(4);
    vi.advanceTimersByTime(6000);
    expect($('#skillGameOver').open).toBe(true);
    expect(score()).toBe(30);
    expect(bests()).toBeNull();
  });
});
