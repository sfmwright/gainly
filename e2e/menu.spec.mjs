import {test, expect, openView} from './gainly.mjs';

for (const width of [1280, 390]) {
  test('knowledge menu and tuner navigation at ' + width + 'px', async ({page}) => {
    await page.setViewportSize({width, height: 800});
    await expect(page.locator('#side')).toBeVisible({visible: width === 1280});
    await expect(page.locator('#menu')).toBeVisible({visible: width === 390});
    await openView(page, 'anatomy');
    const side = page.locator('#side');
    if (await page.locator('#menu').isVisible()) await page.click('#menu');
    await expect(side.locator('[data-view="drone"]')).toHaveCount(0);
    await expect(page.locator('#drone')).toHaveCount(0);
    const placeholders = side.locator('.nav-placeholder');
    await expect(placeholders).toHaveCount(2);
    for (const [index, label] of ['Essential Music Theory', 'Learning Pathways'].entries()) {
      const item = placeholders.nth(index);
      await expect(item).toContainText(label);
      await expect(item).toContainText('COMING SOON');
      await expect(item).toHaveAttribute('aria-disabled', 'true');
      await item.click({force: true});
      await expect(page.locator('#anatomy')).toBeVisible();
      await expect(side).toBeVisible();
    }
    await expect(side.locator(':scope > .menu-heading')).toHaveText([
      'Gain Foundations', 'Gain Knowledge', 'Gain Skill', 'Gain Momentum'
    ]);
    await expect(side.locator('.menu-heading + [data-view="anatomy"] + .nav-placeholder'))
      .toContainText('Essential Music Theory');
    await expect(side.locator('.nav-placeholder + .menu-heading + .nav-placeholder'))
      .toContainText('Learning Pathways');
    await expect(page.locator('#anatomy > .eyebrow')).toHaveText('GAIN FOUNDATIONS - ANATOMY');
    await expect(page.locator('#crumb')).toHaveText('GAIN FOUNDATIONS - ANATOMY');
    await expect(side.locator('[data-view="anatomy"]')).toHaveCount(1);
    await expect(side.locator('[data-view="tuning"]')).toHaveCount(1);
    await expect(side.getByRole('button', {name: 'Guitar Tuner'})).toHaveAttribute('data-view', 'tuning');
    await openView(page, 'tuning');
    await expect(page.locator('#guitarTuning')).toBeVisible();
  });

  test('metronome follows the tuner under Gain Skill at ' + width + 'px', async ({page}) => {
    await page.setViewportSize({width, height: 800});
    const side = page.locator('#side');
    const skill = side.locator('.menu-heading', {hasText: 'Gain Skill'});
    const momentum = side.locator('.menu-heading', {hasText: 'Gain Momentum'});
    await expect(side.locator('[data-view="metronome"]')).toHaveCount(1);
    await expect(skill.locator('xpath=following-sibling::button[position() <= 3]'))
      .toHaveText([/Guitar Tuner/, /Metronome/, /Skill games/]);
    await expect(momentum.locator('xpath=following-sibling::*[1]')).toContainText('Practice routines');
    await openView(page, 'metronome');
    await expect(page.locator('#crumb')).toHaveText('GAIN SKILL - METRONOME');
    await expect(page.locator('#metronome > .eyebrow')).toHaveText('GAIN SKILL - METRONOME');
  });
}

test.describe('touch navigation', () => {
  test.use({isMobile: true, hasTouch: true, viewport: {width: 390, height: 844}});

  test('rotation closes navigation and preserves the full-width Fretboard Finder', async ({page}) => {
    const menu = page.locator('#menu');
    const side = page.locator('#side');
    await openView(page, 'skillgames');
    await page.tap('#skillNext');
    await menu.tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page.setViewportSize({width: 844, height: 390});
    await expect(side).toBeHidden();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#skillGames [data-game=finder]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.shell > main')).toHaveCSS('width', '844px');
    await menu.tap();
    await page.touchscreen.tap(600, 180);
    await expect(side).toBeHidden();
    await menu.tap();
    await page.keyboard.press('Escape');
    await expect(side).toBeHidden();
    await expect(menu).toBeFocused();
  });

  test('Practice routines stays reachable as the visible screen height shrinks', async ({page}) => {
    const side = page.locator('#side');
    const practice = side.getByRole('button', {name: 'Practice routines'});
    await page.tap('#menu');
    for (const height of [720, 560]) {
      await page.setViewportSize({width: 390, height});
      await expect(side).toHaveCSS('height', height + 'px');
      await side.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await expect(practice).toBeInViewport({ratio: 1});
    }
    await practice.tap();
    await expect(side).toBeHidden();
    await expect(page.locator('#practice')).toBeVisible();
  });
});
