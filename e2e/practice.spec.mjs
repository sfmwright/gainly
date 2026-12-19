import { test, expect, openView } from './gainly.mjs';

test('theme choice persists across a reload', async ({ page }) => {
  const root = page.locator('html');
  const initial = await root.getAttribute('data-theme');
  await page.locator('#themeToggle').click();
  const expected = initial === 'dark' ? 'light' : 'dark';
  await expect(root).toHaveAttribute('data-theme', expected);
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', expected);
});

test('changing keys updates scale and relative mode fretboards', async ({ page }) => {
  const pitches = id => page.locator('#' + id + ' .scale-note').evaluateAll(dots =>
    [...new Set(dots.map(dot => Number(dot.dataset.midi) % 12))].sort((a, b) => a - b));
  await openView(page, 'scales');
  await page.selectOption('#scaleRoot', '9');
  await page.selectOption('#scaleType', 'Harmonic minor');
  expect(await pitches('scaleFret')).toEqual([0, 2, 4, 5, 8, 9, 11]);
  await openView(page, 'modes');
  await page.selectOption('#modekey', '2');
  await page.selectOption('#modeselect', '1');
  expect(await pitches('modefret')).toEqual([0, 2, 4, 5, 7, 9, 11]);
  await page.click('#nextRelative');
  await expect(page.locator('#modekey')).toHaveValue('4');
  await expect(page.locator('#modeselect')).toHaveValue('2');
  expect(await pitches('modefret')).toEqual([0, 2, 4, 5, 7, 9, 11]);
});

test('chord extensions deduplicate pitches and the triad selector updates', async ({ page }) => {
  await openView(page, 'chords');
  await page.selectOption('#chordRoot', '0');
  await page.selectOption('#chordQuality', 'Sus 2');
  await page.check('#chordAdds input[value="14"]');
  await page.check('#chordAdds input[value="17"]');
  await expect(page.locator('#chordNotes')).toContainText('C (R) · D (2) · G (5) · F (11)');
  await openView(page, 'triads');
  await page.selectOption('#triadKey', '9|minor');
  await expect(page.locator('#triadSummary')).toContainText(/A minor/i);
});

test('Drop D changes the tuner fretboard and instructions', async ({ page }) => {
  await openView(page, 'tuning');
  const board = page.locator('#tuningFretboard');
  const standard = await board.textContent();
  await page.selectOption('#guitarTuning', 'dropD');
  await expect(page.locator('#tuningPurpose')).toContainText('sixth string');
  expect(await board.textContent()).not.toBe(standard);
});

test('metronome tempo follows through to a looping waltz', async ({ page }) => {
  await openView(page, 'metronome');
  await page.locator('#tempo').fill('195');
  await page.click('#plus');
  await openView(page, 'strumming');
  await expect(page.locator('#strumTempo')).toHaveValue('200');
  await page.selectOption('#strumPatternChoice', 'preset|3');
  await page.click('#strumAddChord');
  await page.click('#strumPlay');
  const chord = page.locator('#strumCurrentChordName');
  await expect(chord).toHaveText('C major');
  await expect(chord).toHaveText('G major');
  await page.click('#strumPlay');
  await openView(page, 'metronome');
  await expect(page.locator('#play')).toHaveAccessibleName('Start metronome');
});

test.describe('skill games', () => {
  const gameButton = (page, game) => page.locator('#skillGames [data-game="' + game + '"]');
  async function startTimed(page) {
    await page.selectOption('#skillMode','challenge');
    await page.click('#skillStart');
    await expect(page.locator('#skillReady')).toBeVisible();
    await expect(page.locator('#skillShowScores')).toBeDisabled();
    await expect(page.locator('#skillReady')).toBeHidden({timeout: 7000});
  }

  test.beforeEach(async ({page}) => {
    await openView(page, 'skillgames');
    // Make the first question deterministic in this isolated browser context.
    await page.evaluate(() => { Math.random = () => 0; });
  });

  test('each game has a matching title and artwork at desktop and phone widths', async ({page}) => {
    await page.emulateMedia({reducedMotion:'reduce'});
    const heading = page.locator('#skillgames h1');
    for (const width of [1280, 360]) {
      await page.setViewportSize({width, height:800});
      for (const game of ['name','finder','ear','repair']) {
        const choice = gameButton(page,game);
        await choice.click();
        await expect(choice).toHaveAttribute('aria-pressed','true');
        await expect(page.locator('#skillGames [aria-pressed=false]')).toHaveCount(3);
        const title = await choice.getAttribute('aria-label');
        await expect(heading).toHaveText(title);
        await expect(page.locator('#skillIcon')).toHaveAttribute('href', '#skill-icon-' + game);
        const bounds = await heading.boundingBox();
        for (const item of await heading.locator('.skill-logo, .skill-emblem').all()) {
          const box = await item.boundingBox();
          expect(box.x).toBeGreaterThanOrEqual(bounds.x);
          expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
        }
      }
    }
  });

  test('carousel wraps on mobile and automatic repair advances without replay', async ({page}) => {
    await page.setViewportSize({width:360, height:800});
    await gameButton(page,'name').press('ArrowLeft');
    await expect(gameButton(page,'repair')).toBeFocused();
    await expect(gameButton(page,'repair')).toBeInViewport();
    await page.click('#skillNext');
    await expect(gameButton(page,'name')).toHaveAttribute('aria-pressed','true');
    await page.click('#skillPrevious');
    await page.evaluate(() => {
      const create = AudioContext.prototype.createOscillator;
      window.tones = 0;
      AudioContext.prototype.createOscillator = function() {
        window.tones++;
        return create.call(this);
      };
    });
    await page.click('#skillStart');
    await expect(page.locator('#skillPrevious')).toBeDisabled();
    await page.locator('#repairBoard button').nth(2).click();
    await page.click('#repairCheck');
    await expect(page.locator('#repairSuccess')).toBeVisible();
    expect(await page.evaluate(() => window.tones)).toBe(3);
    await expect(page.locator('#repairTarget')).not.toHaveText('C major');
    await expect(page.locator('#repairSuccess')).toBeHidden();
    expect(await page.evaluate(() => window.tones)).toBe(6);
    await expect(page.locator('#skillScore')).toHaveText('15');
  });

  test('mode and practice controls survive reloads without changing Challenge settings', async ({page}) => {
    const mode = page.locator('#skillMode');
    const strings = page.locator('#skillStrings input');
    await expect(mode).toHaveValue('practice');
    await strings.first().uncheck();
    await page.uncheck('#skillUnlimited');
    await gameButton(page,'repair').click();
    await page.uncheck('#repairAutoPlay');
    await gameButton(page,'ear').click();
    await page.selectOption('#skillEarRoot','5');
    await page.selectOption('#skillEarPlayback','target');
    await page.selectOption('#skillLevel','advanced');
    await mode.selectOption('challenge');
    await page.reload();
    await openView(page,'skillgames');
    await expect(mode).toHaveValue('challenge');
    await expect(page.locator('#skillLevel')).toHaveValue('advanced');
    await expect(page.locator('#skillStrings input:checked')).toHaveCount(6);
    await expect(strings.first()).toBeDisabled();
    await gameButton(page,'repair').click();
    await expect(page.locator('#repairAutoPlay')).toBeChecked();
    await expect(page.locator('#repairAutoPlay')).toBeDisabled();
    await gameButton(page,'ear').click();
    await expect(page.locator('#skillEarRoot')).toHaveValue('random');
    await expect(page.locator('#skillEarPlayback')).toBeDisabled();
    await mode.selectOption('practice');
    await expect(page.locator('#skillEarRoot')).toHaveValue('5');
    await expect(page.locator('#skillEarPlayback')).toHaveValue('target');
    await expect(page.locator('#skillUnlimited')).not.toBeChecked();
    await gameButton(page,'repair').click();
    await expect(page.locator('#repairAutoPlay')).not.toBeChecked();
    await gameButton(page,'name').click();
    await expect(strings.first()).not.toBeChecked();
  });

  test('a high score opens a native dialog and persists', async ({page}) => {
    await startTimed(page);
    await page.click('[data-note-answer="4"]');
    await expect(page.locator('#skillScore')).toHaveText('30');
    await page.click('#skillStop');
    await expect(page.locator('#skillCelebration')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#skillCelebration')).toBeHidden();
    await page.reload();
    await openView(page, 'skillgames');
    await expect(page.locator('#skillRecords')).toBeHidden();
    await page.locator('#skillShowScores').press('Enter');
    await expect(page.getByRole('dialog', {name:'Challenge High Scores Name That Note'})).toBeVisible();
    await expect(page.locator('#skillRecords')).toContainText('30');
    await page.keyboard.press('Escape');
    await expect(page.locator('#skillShowScores')).toBeFocused();
  });

  test('fretboard positions and octave inlays stay aligned on a narrow screen', async ({page}) => {
    await page.setViewportSize({width:390, height:844});
    const board = page.locator('#skillBoard');
    const fret = index => board.locator('[data-fret-position="' + index + '"]');
    await startTimed(page);
    await expect(fret(0)).toHaveClass(/skill-target/);
    await expect(fret(0)).toHaveAccessibleName(/High E string, open/);
    await expect(board.locator('button')).toHaveCount(150);
    const inlays = await board.locator('.skill-inlay').evaluateAll(dots =>
      dots.map(dot => dot.parentElement.cellIndex - 1).sort((a,b) => a-b));
    expect(inlays).toEqual([3,5,7,9,12,12,15,17,19,21,24,24]);
    const first = await fret(1).boundingBox();
    const last = await fret(24).boundingBox();
    expect(first.width).toBeGreaterThan(last.width);
    expect(last.width).toBeGreaterThanOrEqual(28);
    await page.click('#skillStop');
    await gameButton(page,'finder').click();
    await startTimed(page);
    await expect(board).toBeInViewport({ratio:0.95});
    await fret(23).press('ArrowRight');
    await expect(fret(24)).toBeFocused();
    await expect(fret(24)).toBeInViewport({ratio:0.95});
    await page.keyboard.press('Enter');
    await expect(fret(24)).toHaveClass(/skill-wrong/);
    await fret(8).click();
    await expect(fret(8)).toHaveClass(/skill-found/);
  });

  test('finder counts distinct frets only', async ({page}) => {
    await gameButton(page,'finder').click();
    await startTimed(page);
    await page.click('[data-fret-position="8"]');
    await page.click('[data-fret-position="8"]');
    await expect(page.locator('#skillScore')).toHaveText('10');
    await expect(page.locator('#skillFinderProgress i:not(:empty)')).toHaveCount(1);
    await expect(page.locator('#skillFinderNote')).toHaveText('C');
    await page.click('[data-fret-position="20"]');
    await expect(page.locator('#skillScore')).toHaveText(/^[4-6]\d$/);
    await expect(page.locator('#skillFinderProgress i:empty')).toHaveCount(2);
  });

  test('ready clicks align with the numbers and stop when cancelled', async ({page}) => {
    await page.evaluate(() => {
      window.readyClicks = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        const ready = document.querySelector('#skillReady');
        if (!ready.hidden) window.readyClicks.push([ready.textContent,this.frequency.value]);
        return start.apply(this,args);
      };
    });
    await startTimed(page);
    expect(await page.evaluate(() => window.readyClicks)).toEqual([
      ['Get ready · 3',1000], ['Get ready · 2',680], ['Get ready · 1',680]
    ]);
    await page.click('#skillStop');
    await gameButton(page,'finder').click();
    await page.clock.install();
    await page.click('#skillStart');
    await page.click('#skillStop');
    await page.clock.fastForward(4000);
    expect(await page.evaluate(() => window.readyClicks.length)).toBe(4);
    await expect(page.locator('#skillReady')).toBeHidden();
    await expect(page.locator('#skillStart')).toBeEnabled();
  });

  test('manual preview highlights half-second notes and starting skips preview', async ({page}) => {
    await gameButton(page,'ear').click();
    await page.evaluate(() => {
      window.durations = [];
      const start = OscillatorNode.prototype.start;
      const stop = OscillatorNode.prototype.stop;
      OscillatorNode.prototype.start = function(time) {
        this.startedAt = time;
        return start.call(this,time);
      };
      OscillatorNode.prototype.stop = function(time) {
        if (time !== undefined) window.durations.push(Math.round(1000*(time-this.startedAt)));
        return stop.call(this,time);
      };
    });
    await page.click('#skillEarPreview');
    await expect(page.locator('#skillEarAnswers .previewing').first()).toBeVisible();
    expect(await page.evaluate(() => window.durations)).toEqual(Array(6).fill(500));
    await page.click('#skillStart');
    await expect(page.locator('#skillEarAnswers .previewing')).toHaveCount(0);
    await expect(page.locator('#skillEarAnswers button:enabled')).toHaveCount(3);
    expect(await page.evaluate(() => window.durations.slice(6))).toEqual([540,540]);
  });

  test('square tiles centre incomplete rows on narrow screens', async ({page}) => {
    await page.setViewportSize({width:375,height:812});
    for (const game of ['name','ear']) {
      await gameButton(page,game).click();
      await page.selectOption('#skillLevel','novice');
      const panel = page.locator('.skill-answers:visible');
      const boxes = await panel.locator('button').evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().toJSON()));
      for (const box of boxes) {
        expect(Math.abs(box.width-box.height)).toBeLessThan(1);
        expect(box.width).toBe(boxes[0].width);
      }
      expect(new Set(boxes.map(box => box.y)).size).toBe(game==='name'?3:2);
      expect(Math.abs(boxes[0].left+boxes[3].right-boxes[4].left-boxes[game==='name'?7:5].right)).toBeLessThan(1);
    }
  });

  test('ear trainer ends god mode after one incorrect answer', async ({page}) => {
    await gameButton(page,'ear').click();
    await page.selectOption('#skillMode','challenge');
    await page.selectOption('#skillLevel', 'god');
    await page.click('#skillStart');
    await page.click('[data-ear-interval="7"]');
    await expect(page.locator('#skillGameOver')).toBeVisible();
    await expect(page.locator('#skillGameOverResult')).toContainText('Unison');
  });
});
