import {test, expect, openView} from './gainly.mjs';

async function checkNeck(board, frets) {
  await expect(board.locator('.rosewood-neck .neck-string')).toHaveCount(6);
  await expect(board.locator('.neck-nut')).toHaveCount(6);
  await expect(board.locator('.neck-fret')).toHaveCount(6 * frets);
  const octave = board.locator('.neck-fret:nth-last-child(' + (frets - 11) + ')');
  await expect(octave.locator('.neck-inlay')).toHaveCount(2);
}

test('learning views keep the open strings and octave markers when switching views', async ({page}) => {
  await page.setViewportSize({width:1440, height:960});
  for (const [view, id] of [
    ['scales','scaleFret'], ['scales','pentFret'], ['modes','modefret'],
    ['chords','chordBoard'], ['triads','triadBoard'], ['caged','cagedBoard']
  ]) {
    await openView(page,view);
    const board = page.locator('#' + id);
    await checkNeck(board, view === 'caged' ? 17 : 24);
    expect(await board.evaluate(el => el.scrollWidth <= el.clientWidth), id).toBe(true);
  }
  await page.click('#nextShape');
  await expect(page.locator('#cagedBoard .shape')).toHaveCount(5);
  await expect(page.locator('#cagedBoard .shape-edge').first()).toBeVisible();
  await page.click('#prevShape');
  await expect(page.locator('#cagedTitle')).toContainText('C shape');
});

test('Drop D retunes only the low string while preserving the tuner neck', async ({page}) => {
  await openView(page,'tuning');
  const board = page.locator('#tuningFretboard');
  await page.selectOption('#guitarTuning','dropD');
  await checkNeck(board,12);
  await expect(board.locator('.neck-nut')).toHaveText(['E4','B3','G3','D3','A2','D2']);
  await expect(board.getByRole('button',{name:'Play String 6, D2'})).toBeVisible();
});

test('minor triad cards and neck follow the selected strings and inversions', async ({page}) => {
  await openView(page,'triads');
  await page.selectOption('#triadKey','9|minor');
  await page.click('#triadBoard [data-group-start="2"]');
  await page.uncheck('#triadInvFirst');
  const cards = page.locator('#triadOrder > div');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText('1–♭3–5');
  await expect(cards.nth(1)).toContainText('Hidden on fretboard');
  await expect(page.locator('#triadBoard .neck-nut .triad-fifth')).toHaveText('E');
  await expect(page.locator('#triadBoard tr:not(.triad-group-row) .triad-dot')).toHaveCount(0);
});

test('clicking the centre of each string adds the exact fret and survives a redraw', async ({page}) => {
  await openView(page,'exercises');
  await page.click('[data-action=new-exercise]');
  const board = page.locator('#exercisePreviewFret');
  await checkNeck(board,24);
  const notes = [[5,0,'E'],[4,3,'C'],[3,5,'G'],[2,7,'D'],[1,10,'A'],[0,24,'E']];
  for (const [string, fret, pitch] of notes) {
    const cell = board.locator('td[data-string="'+string+'"][data-fret="'+fret+'"]');
    await cell.click();
    await expect(cell.locator('.planned-fret')).toHaveText(pitch);
  }
  await expect(board.locator('.planned-fret')).toHaveCount(notes.length);
  await page.setViewportSize({width:375,height:850});
  expect(await board.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
