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
      for (const game of ['name','finder','ear']) {
        await page.selectOption('#skillGame', game);
        const title = await page.locator('#skillGame option:checked').textContent();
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

  test('a high score opens a native dialog and persists', async ({page}) => {
    await page.click('#skillStart');
    await page.click('[data-note-answer="4"]');
    await expect(page.locator('#skillScore')).toHaveText('60');
    await page.click('#skillStop');
    await expect(page.locator('#skillCelebration')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#skillCelebration')).toBeHidden();
    await page.reload();
    await openView(page, 'skillgames');
    await expect(page.locator('#skillRecords')).toContainText('60');
  });

  test('fretboard positions and octave inlays stay aligned on a narrow screen', async ({page}) => {
    await page.setViewportSize({width:390, height:844});
    const board = page.locator('#skillBoard');
    const fret = index => board.locator('[data-fret-position="' + index + '"]');
    await page.click('#skillStart');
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
    await page.selectOption('#skillGame', 'finder');
    await page.click('#skillStart');
    await fret(23).press('ArrowRight');
    await expect(fret(24)).toBeFocused();
    await expect(fret(24)).toBeInViewport({ratio:0.95});
    await page.keyboard.press('Enter');
    await expect(fret(24)).toHaveClass(/skill-wrong/);
    await fret(8).click();
    await expect(fret(8)).toHaveClass(/skill-found/);
  });

  test('finder counts distinct frets only', async ({page}) => {
    await page.selectOption('#skillGame', 'finder');
    await page.click('#skillStart');
    await page.click('[data-fret-position="8"]');
    await page.click('[data-fret-position="8"]');
    await expect(page.locator('#skillScore')).toHaveText('0');
    await page.click('[data-fret-position="20"]');
    await expect(page.locator('#skillScore')).toHaveText('1');
  });

  test('ear trainer ends god mode after one incorrect answer', async ({page}) => {
    await page.selectOption('#skillGame', 'ear');
    await page.selectOption('#skillLevel', 'god');
    await page.click('#skillStart');
    await page.click('[data-ear-interval="7"]');
    await expect(page.locator('#skillGameOver')).toBeVisible();
    await expect(page.locator('#skillGameOverResult')).toContainText('Unison');
  });
});
