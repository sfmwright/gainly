import {test, expect, openView} from './gainly.mjs';

for (const width of [1280, 390]) {
  test('knowledge menu and tuner navigation at ' + width + 'px', async ({page}) => {
    await page.setViewportSize({width, height: 800});
    await openView(page, 'anatomy');
    const side = page.locator('#side');
    if (await page.locator('#menu').isVisible()) await page.click('#menu');
    const placeholders = side.locator('.nav-placeholder');
    await expect(placeholders).toHaveCount(2);
    for (const [index, label] of ['Learning Pathways', 'Essential Music Theory'].entries()) {
      const item = placeholders.nth(index);
      await expect(item).toContainText(label);
      await expect(item).toContainText('COMING SOON');
      await expect(item).toHaveAttribute('aria-disabled', 'true');
      await item.click({force: true});
      await expect(page.locator('#anatomy')).toBeVisible();
      await expect(side).toBeVisible();
    }
    const group = side.getByRole('group', {name: 'Foundation'});
    await expect(group.getByRole('button', {name: 'Anatomy'})).toBeVisible();
    await expect(group.locator('.nav-placeholder')).toContainText('Essential Music Theory');
    await expect(side.locator('.menu-heading + .nav-placeholder')).toContainText('Learning Pathways');
    await expect(group.locator('button + .nav-placeholder')).toHaveCount(1);
    await expect(side.locator('[data-view="anatomy"]')).toHaveCount(1);
    await expect(side.locator('[data-view="tuning"]')).toHaveCount(1);
    await expect(side.locator('.nav-placeholder + [role="group"]')).toHaveCount(1);
    await expect(side.getByRole('button', {name: 'Guitar Tuner'})).toHaveAttribute('data-view', 'tuning');
    await openView(page, 'tuning');
    await expect(page.locator('#guitarTuning')).toBeVisible();
  });
}
