import { test, expect, openView } from './gainly.mjs';

const players = [
  ['Scale', 'scales', 0, 'scaleFret'],
  ['Pent', 'scales', 1, 'pentFret'],
  ['Mode', 'modes', 0, 'modefret']
];

function controls(page, view, index) {
  return page.locator('#' + view + ' .scale-timing').nth(index);
}

for (const [name, view, index, board] of players) {
  test(name + ' count-in can be cancelled and playback stops on navigation', async ({ page }) => {
    await openView(page, view);
    const settings = controls(page, view, index);
    await settings.getByLabel('4-beat count-in').check();
    const play = page.locator('#play' + name);
    await play.click();
    await expect(page.locator('#scaleCountIn')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#scaleCountIn')).toBeHidden();
    await expect(play).toBeEnabled();
    await settings.getByLabel('4-beat count-in').uncheck();
    await play.click();
    const playing = page.locator('#' + board + ' .playing');
    await expect(playing).toHaveCount(1);
    await openView(page, 'chords');
    await expect(playing).toHaveCount(0);
    await expect(play).toBeEnabled();
  });
}

test('each player restores its own settings without autoplay', async ({ page }) => {
  for (const [i, [, view, index]] of players.entries()) {
    await openView(page, view);
    const settings = controls(page, view, index);
    await settings.getByLabel('Tempo').fill(String(90 + i));
    await settings.getByLabel('Iterations').fill(String(2 + i));
    await settings.getByLabel('Subdivision').selectOption(['6', '3', '1'][i]);
    await settings.getByLabel('Metronome').setChecked(i === 1);
  }
  await page.reload();
  for (const [i, [name, view, index]] of players.entries()) {
    await openView(page, view);
    const settings = controls(page, view, index);
    await expect(settings.getByLabel('Tempo')).toHaveValue(String(90 + i));
    await expect(settings.getByLabel('Iterations')).toHaveValue(String(2 + i));
    await expect(settings.getByLabel('Subdivision')).toHaveValue(['6', '3', '1'][i]);
    await expect(settings.getByLabel('Metronome')).toBeChecked({checked: i === 1});
    await expect(page.locator('#play' + name)).toBeEnabled();
  }
});

test('Web Audio schedules six notes per beat and skips the shared root on repeats', async ({page}) => {
  await openView(page, 'scales');
  const settings = controls(page, 'scales', 0);
  await settings.getByLabel('Tempo').fill('200');
  await settings.getByLabel('Iterations').fill('2');
  await settings.getByLabel('Subdivision').selectOption('6');
  await settings.getByLabel('4-beat count-in').check();
  // Observe real oscillator starts without replacing the browser audio engine.
  await page.evaluate(() => {
    window.starts = [];
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function(when) {
      window.starts.push({type: this.type, hz: this.frequency.value, when});
      return original.call(this, when);
    };
  });
  await page.locator('#playScale').click();
  await expect(page.locator('#scaleCountInGuidance')).toContainText('Sixteenth-note triplets');
  await expect(page.locator('#stopScale')).toBeDisabled({timeout: 12000});
  const events = await page.evaluate(() => window.starts);
  const notes = events.filter(e => e.type === 'triangle');
  const clicks = events.filter(e => e.type === 'sine');
  expect(notes).toHaveLength(65);
  expect(clicks).toHaveLength(69);
  expect(clicks.slice(0, 4).map(e => e.hz)).toEqual([1000, 680, 680, 680]);
  expect(notes[0].when - clicks[0].when).toBeCloseTo(1.2, 4);
  expect(notes.slice(33).map(e => e.hz)).toEqual(notes.slice(1, 33).map(e => e.hz));
  notes.forEach((note, i) => {
    expect(note.when - notes[0].when).toBeCloseTo(i * 0.05, 4);
    expect(clicks[i + 4].when).toBeCloseTo(note.when, 4);
  });
});

test('scale controls fit a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({width: 375, height: 800});
  for (const [, view, index] of players) {
    await openView(page, view);
    const settings = controls(page, view, index);
    await expect(settings).toBeVisible();
    expect(await settings.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});
