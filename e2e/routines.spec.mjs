import { test, expect, openView } from './gainly.mjs';

const action = (page, name) => page.locator('[data-action="' + name + '"]:visible').first().click();
const routines = page => page.evaluate(() => JSON.parse(localStorage.getItem('fretwise.practiceRoutines.v1')));

test.beforeEach(async ({page}) => {
  await openView(page, 'exercises');
  await action(page, 'new-exercise');
  await page.fill('#exerciseName', 'Picking');
  await page.fill('#exerciseDescription', 'Alternate picking');
  await page.fill('#exerciseGuidance', 'Stay relaxed');
  await action(page, 'exercise-add-note');
  await action(page, 'exercise-add-rest');
  await action(page, 'save-exercise');
});

async function build(page) {
  await openView(page, 'practice');
  await action(page, 'new-routine');
  await page.fill('#routineName', 'Warm up');
  await page.fill('[data-field="tempo"]', '40');
  await page.locator('[data-field="tempo"]').blur();
}

test('reorders sets, restores saved settings and discards cancelled edits', async ({page}) => {
  await build(page);
  await action(page, 'add-set');
  await page.locator('[data-field="countIn"]').last().fill('4');
  await page.locator('[data-field="countInBetweenReps"]').last().check();
  await action(page, 'down-set');
  await expect(page.locator('[data-field="tempo"]').last()).toHaveValue('40');
  await page.locator('[data-action="up-set"]').last().click();
  await action(page, 'save-routine');
  await page.reload();
  await openView(page, 'practice');
  await action(page, 'edit-routine');
  await expect(page.locator('[data-field="countInBetweenReps"]').last()).toBeChecked();
  await expect(page.locator('[data-field="countIn"]').last()).toHaveValue('4');
  await action(page, 'remove-set');
  await action(page, 'cancel-edit');
  expect((await routines(page))[0].sets).toHaveLength(2);
  await action(page, 'edit-routine');
  await action(page, 'remove-set');
  await page.fill('#routineName', 'Evening');
  await action(page, 'save-routine');
  expect(await routines(page)).toMatchObject([{name:'Evening', sets:[{tempo:80, countIn:4}]}]);
  page.once('dialog', dialog => dialog.accept());
  await action(page, 'delete-routine');
  expect(await routines(page)).toEqual([]);
});

test('seeks notes and iterations while paused and stops after resuming', async ({page}) => {
  await build(page);
  await action(page, 'save-routine');
  await action(page, 'play-routine');
  await page.click('#routinePause');
  const status = page.locator('#routineStatus');
  await expect(page.locator('#routinePreviousNote')).toBeDisabled();
  await page.click('#routineNextNote');
  await expect(status).toContainText('Rest 2 of 2');
  const neck = page.locator('#routineFret .rosewood-neck');
  await expect(neck.locator('.active-fret')).toHaveCount(0);
  await page.click('#routinePreviousNote');
  await expect(status).toContainText('Note 1 of 2');
  await expect(neck.locator('.active-fret')).toHaveCount(1);
  await page.click('#routineNextIteration');
  await expect(status).toContainText('Iteration 2 of 2');
  await page.click('#routinePreviousIteration');
  await expect(status).toContainText('Iteration 1 of 2');
  await page.click('#routinePause');
  await expect(page.locator('#routineNextNote')).toBeDisabled();
  await page.click('#routineStop');
  await expect(status).toContainText('Playback stopped');
});

test('completes a single exercise with count-in, replays and returns', async ({page}) => {
  await action(page, 'play-single-exercise');
  await page.fill('#singleExerciseDialog [name=tempo]', '220');
  await page.check('#singleExerciseDialog [name=countIn]');
  await page.click('#singleExerciseDialog [type=submit]');
  await expect(page.locator('#routineFret .rosewood-neck .planned-fret')).toHaveCount(1);
  await expect(page.locator('#routineStatus')).toContainText('Exercise complete');
  await page.click('#routineReplayExercise');
  await expect(page.locator('#routineStop')).toBeEnabled();
  await page.click('#routineReturnToExercise');
  await expect(page.locator('#exercises')).toBeVisible();
});

for (const failure of ['missing', 'blocked']) {
  test('reports ' + failure + ' Web Audio without starting a routine', async ({page}) => {
    await build(page);
    await action(page, 'save-routine');
    await page.evaluate(mode => {
      window.webkitAudioContext = undefined;
      window.AudioContext = mode === 'missing' ? undefined : class {
        constructor() { throw new Error('Audio blocked'); }
      };
    }, failure);
    await action(page, 'play-routine');
    await expect(page.locator('#routineStatus')).toContainText('Audio is unavailable');
    await expect(page.locator('#routineStop')).toBeDisabled();
    await expect(page.locator('#routinePause')).toBeDisabled();
  });
}

test('reports an audio interruption and recovers when the device returns', async ({page}) => {
  await build(page);
  await action(page, 'save-routine');
  await page.evaluate(() => {
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        window.testAudio = this;
      }
    };
  });
  await action(page, 'play-routine');
  await page.evaluate(() => {
    Object.defineProperty(window.testAudio, 'state', {value:'interrupted', configurable:true});
    window.testAudio.resume = () => Promise.reject(new Error('Device disconnected'));
    window.testAudio.dispatchEvent(new Event('statechange'));
  });
  await expect(page.locator('#routineStatus')).toContainText('Audio is paused');
  await page.evaluate(() => {
    delete window.testAudio.state;
    delete window.testAudio.resume;
    window.testAudio.dispatchEvent(new Event('statechange'));
  });
  await expect(page.locator('#routineStatus')).toContainText('Playback audio restored');
  await page.click('#routineStop');
});

test('dragging a folder moves its exercises and persists the new path', async ({page}) => {
  for (const name of ['Technique', 'Daily']) {
    page.once('dialog', dialog => dialog.accept(name));
    await action(page, 'new-exercise-folder');
  }
  const folder = name => page.locator('[data-folder-drag="' + name + '"]');
  const path = () => page.evaluate(() => JSON.parse(localStorage.getItem('fretwise.customExercises.v1'))[0].folderPath);
  await page.locator('.exercise-drag-handle').dragTo(folder('Technique'));
  expect(await path()).toBe('Technique');
  await folder('Technique').dragTo(folder('Daily'));
  await page.reload();
  expect(await path()).toBe('Daily / Technique');
  await openView(page, 'exercises');
  await folder('Daily').click();
  await folder('Daily / Technique').dragTo(page.locator('.exercise-root-label'));
  expect(await path()).toBe('Technique');
});

test('always warns without adding a repeat count-in and supports pause and stop', async ({page}) => {
  await build(page);
  const choice = page.locator('[data-field="lastWarning"]');
  await expect(choice).toHaveValue('countIn');
  await choice.selectOption('always');
  await action(page, 'save-routine');
  await page.reload();
  await openView(page,'practice');
  await action(page,'edit-routine');
  await expect(choice).toHaveValue('always');
  await action(page,'cancel-edit');
  await action(page,'play-routine');
  const warning = page.locator('#lastIterationWarning');
  await expect(warning).toBeVisible();
  await page.click('#warningPause');
  await expect(warning).toBeHidden();
  await page.click('#routinePause');
  await expect(warning).toBeVisible();
  await page.click('#warningStop');
  await expect(warning).toBeHidden();
  await expect(page.locator('#routineStatus')).toContainText('Playback stopped');
  await action(page,'play-routine');
  await expect(warning).toBeVisible();
  await expect(warning).toBeHidden();
  await expect(page.locator('#routineIterationProgress')).toHaveText('Iteration 2 of 2');
  await expect(page.locator('#routineStatus')).toContainText('Routine complete');
});

test('off keeps repeat count-ins without the final warning', async ({page}) => {
  await build(page);
  await page.selectOption('[data-field="lastWarning"]','off');
  await page.fill('[data-field="tempo"]','120');
  await page.fill('[data-field="countIn"]','2');
  await page.check('[data-field="countInBetweenReps"]');
  await action(page,'save-routine');
  await action(page,'play-routine');
  const popup = page.locator('#routineCountIn');
  await expect(popup).toBeVisible();
  await expect(popup).toBeHidden();
  await expect(popup).toBeVisible({timeout:1600});
  await expect(page.locator('#lastIterationWarning')).toBeHidden();
  await expect(page.locator('#routineStatus')).toContainText('Routine complete');
});
