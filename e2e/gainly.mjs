import { test as base, expect } from '@playwright/test';

export { expect };
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('../index.html', import.meta.url).href);
    await use(page);
    expect(errors, 'uncaught browser errors').toEqual([]);
  }
});

export async function openView(page, view) {
  const menu = page.locator('#menu');
  if (await menu.isVisible() && !await page.locator('#side.open').count()) await menu.click();
  await page.locator('#side [data-view="' + view + '"]').click();
  await expect(page.locator('#' + view)).toBeVisible();
}
