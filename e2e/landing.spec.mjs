import {test, expect, openView} from './gainly.mjs';

test('the Wrightcraft watermark follows the theme and only appears on Home', async ({page}) => {
  const logo = page.getByRole('img', {name: 'Wrightcraft'});
  for (const [theme, variant] of [['light', 'ink'], ['dark', 'white']]) {
    if (await page.locator('html').getAttribute('data-theme') !== theme) {
      await page.click('#themeToggle');
    }
    await expect(logo).toHaveCount(1);
    await expect(logo).toHaveAttribute('src', 'assets/wrightcraft-logo-horizontal-transparent-' + variant + '.png');
    await logo.evaluate(image => image.decode());
    await expect(logo).toBeVisible();
  }
  await openView(page, 'scales');
  await expect(page.locator('.landing-watermark')).toBeHidden();
  await page.click('.brand-home');
  await expect(logo).toBeVisible();
});

test('the watermark fits below the tagline in the lower right on desktop and phones', async ({page}) => {
  for (const [width, height] of [[1440, 900], [390, 844], [667, 320]]) {
    await page.setViewportSize({width, height});
    const logo = page.getByRole('img', {name: 'Wrightcraft'});
    await expect(logo).toBeInViewport({ratio: 1});
    const box = await logo.boundingBox();
    const tagline = await page.locator('#landingTagline').boundingBox();
    expect(box.y).toBeGreaterThan(tagline.y + tagline.height);
    expect(width - box.x - box.width).toBeLessThan(32);
    expect(height - box.y - box.height).toBeLessThan(32);
  }
});
