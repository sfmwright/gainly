import { readFile } from 'node:fs/promises';
import { test, expect, openView } from './gainly.mjs';

const header = {format: 'fretwise-share', version: 1};
const exercise = {
  id: 'two-bars', name: 'Two bars', guidance: 'Stay in time', description: '', folderPath: '',
  timeSignature: '4/4', defaultSubdivision: 'quarter',
  notes: [1, 2].map(fret => ({type: 'note', string: 'low-E', fret, duration: 'whole'}))
};
const action = (page, name) => page.locator('[data-action="' + name + '"]:visible').first();

async function upload(page, file) {
  const kind = file.kind;
  const picker = page.waitForEvent('filechooser');
  await action(page, 'import-' + kind).click();
  await (await picker).setFiles({
    name: 'practice.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file))
  });
}

async function importExercise(page) {
  await openView(page, 'exercises');
  await upload(page, {...header, kind: 'exercise', exercise});
  await expect(page.locator('#exerciseShareStatus')).toContainText('imported');
}

test('keyboard and button bar moves agree, and undo restores deleted notes', async ({ page }) => {
  await importExercise(page);
  await action(page, 'edit-exercise').click();
  const tab = page.locator('#exercisePreviewTab');
  const original = await tab.innerText();
  await tab.locator('[data-bar-index="0"]').first().press('Alt+ArrowDown');
  await expect(tab).toHaveText(/2\s*1\s*$/, {useInnerText: true});
  await action(page, 'move-exercise-bar-up').click();
  expect(await tab.innerText()).toBe(original);
  await action(page, 'delete-exercise-bar').click();
  expect(await tab.innerText()).not.toBe(original);
  await action(page, 'undo-exercise-bar').click();
  expect(await tab.innerText()).toBe(original);
});

test('download, reimport and reject a malformed file without losing either copy', async ({ page }) => {
  await importExercise(page);
  const download = page.waitForEvent('download');
  await action(page, 'export-exercise').click();
  const exported = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  expect(exported.exercise).toMatchObject({name: exercise.name, notes: exercise.notes});
  await upload(page, exported);
  const copies = page.locator('[data-action="edit-exercise"]');
  await expect(copies).toHaveCount(2);
  const ids = await copies.evaluateAll(buttons => buttons.map(b => b.dataset.id));
  expect(new Set(ids).size).toBe(2);
  exported.exercise.notes[0].fret = 25;
  await upload(page, exported);
  await expect(page.locator('#exerciseShareStatus')).toContainText('invalid');
  await page.reload();
  await openView(page, 'exercises');
  await expect(copies).toHaveCount(2);
  expect(await copies.evaluateAll(buttons => buttons.map(b => b.dataset.id))).toEqual(ids);
});

test('an imported routine counts in before both repetitions and finishes', async ({ page }) => {
  await openView(page, 'practice');
  await upload(page, {
    ...header, kind: 'routine', exercises: [exercise],
    routine: {name: 'Repeat twice', sets: [{
      exerciseId: exercise.id, tempo: 200, reps: 2, countIn: 2,
      countInBetweenReps: true, subdivision: 'quarter'
    }]}
  });
  await expect(page.locator('#routineShareStatus')).toContainText('imported');
  await action(page, 'play-routine').click();
  const popup = page.locator('#routineCountIn');
  for (let i = 0; i < 2; i++) {
    await expect(popup).toBeVisible();
    await expect(popup).toContainText(exercise.name);
    await expect(popup).toBeHidden();
  }
  await expect(page.locator('#routineStatus')).toContainText('Routine complete');
  await expect(page.locator('#routineStop')).toBeDisabled();
});
