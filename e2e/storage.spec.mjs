import {test, expect, openView} from './gainly.mjs';

test('reads existing preferences and tolerates a corrupt library on reload', async ({page}) => {
  await page.evaluate(() => {
    localStorage.setItem('gainly-theme', 'dark');
    localStorage.setItem('fretwise.playNotes.v1', 'true');
    localStorage.setItem('fretwise.customExercises.v1', 'invalid JSON');
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await openView(page, 'practice');
  await expect(page.locator('#routinePlayNotes')).toBeChecked();
  await page.uncheck('#routinePlayNotes');
  await page.reload();
  await openView(page, 'practice');
  await expect(page.locator('#routinePlayNotes')).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem('fretwise.customExercises.v1'))).toBe('invalid JSON');
});

test('works offline when the browser denies access to storage', async ({page, context}) => {
  await context.setOffline(true);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Blocked', 'SecurityError'); }
    });
  });
  await page.emulateMedia({colorScheme:'light'});
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.click('#themeToggle');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await openView(page, 'practice');
  await page.check('#routinePlayNotes');
  await expect(page.locator('#routinePlayNotes')).toBeChecked();
  await openView(page, 'exercises');
  await expect(page.locator('[data-action="new-exercise"]:visible')).toBeEnabled();
});
