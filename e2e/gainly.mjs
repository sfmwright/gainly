import { writeFile } from 'node:fs/promises';
import { test as base, expect } from '@playwright/test';

export { expect };
export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const collect = process.env.GAINLY_COVERAGE === '1';
    if (collect) await page.coverage.startJSCoverage({resetOnNavigation: false});
    await page.goto(new URL('../index.html', import.meta.url).href);
    await use(page);
    if (collect) {
      const scripts = await page.coverage.stopJSCoverage();
      const local = scripts.filter(entry => entry.url.startsWith('file:'));
      await writeFile(testInfo.outputPath('browser-coverage.json'), JSON.stringify(local));
    }
    expect(errors, 'uncaught browser errors').toEqual([]);
  }
});

export async function openView(page, view) {
  const menu = page.locator('#menu');
  if (await menu.isVisible() && !await page.locator('#side.open').count()) await menu.click();
  await page.locator('#side [data-view="' + view + '"]').click();
  await expect(page.locator('#' + view)).toBeVisible();
}
