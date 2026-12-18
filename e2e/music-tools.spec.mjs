import {test, expect, openView} from './gainly.mjs';

test('a C major voicing requires all three tones and clears during playback', async ({page}) => {
  await openView(page,'chords');
  await page.selectOption('#chordRoot','0');
  await page.selectOption('#chordQuality','Major');
  await page.click('#clearChord');
  const cell = (string, fret) => page.locator('#chordBoard td[data-string="'+string+'"][data-fret="'+fret+'"]');
  await cell(0,1).click(); // F is outside C major's triad
  await expect(page.locator('.chord-dot.voiced')).toHaveCount(0);
  await cell(0,0).click();
  await cell(1,1).click();
  await expect(page.locator('#playChord')).toBeDisabled();
  await cell(2,0).click();
  await page.click('#playChord');
  await expect(page.locator('.chord-dot.playing')).toHaveCount(3);
  await page.click('#clearChord');
  await expect(page.locator('.chord-dot.playing')).toHaveCount(0);
  await expect(page.locator('#playChord')).toBeDisabled();
});

test('mobile menu switches between CAGED shapes and keyboard-accessible keys', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await openView(page,'caged');
  await expect(page.locator('#side')).not.toHaveClass(/\bopen\b/);
  await page.click('#cagedRoots [data-root="9"]');
  await page.click('#cagedSequence [data-shape="E"]');
  await expect(page.locator('#cagedTitle')).toHaveText('A major · E shape');
  await openView(page,'circle');
  await page.getByRole('button',{name:'Select G major',exact:true}).press('Enter');
  await expect(page.locator('#wheel .sel')).toHaveAttribute('aria-label','Select G major');
  await page.getByRole('button',{name:'Select E minor',exact:true}).press('Space');
  await expect(page.locator('#wheel .sel')).toHaveAttribute('aria-label','Select E minor');
});

test('retunes a running drone and releases playback controls', async ({page}) => {
  await openView(page,'drone');
  await page.click('#dronePlay');
  await expect(page.locator('#dronePlay')).toBeDisabled();
  await page.selectOption('#droneWave','triangle');
  await page.selectOption('#droneOctave','3');
  await expect(page.locator('#droneFrequency')).toHaveText('A3 · 220.0 Hz');
  await page.selectOption('#dronePitch','0');
  await expect(page.locator('#droneFrequency')).toHaveText('C3 · 130.8 Hz');
  await page.click('#droneStop');
  await expect(page.locator('#dronePlay')).toBeEnabled();
});

test('percussive down and up strokes use different noise filters', async ({page}) => {
  await openView(page,'strumming');
  await page.evaluate(() => {
    window.filters = [];
    const create = AudioContext.prototype.createBiquadFilter;
    AudioContext.prototype.createBiquadFilter = function() {
      const filter = create.call(this);
      window.filters.push(filter);
      return filter;
    };
  });
  await page.selectOption('#strumPatternChoice','preset|1');
  for (const index of [0,1]) await page.click('[data-percussion-pulse="'+index+'"]');
  await page.click('#strumPlay');
  await expect.poll(() => page.evaluate(() => window.filters
    .filter(f => f.type === 'bandpass').map(f => f.frequency.value))).toEqual(expect.arrayContaining([1050,1500]));
});
