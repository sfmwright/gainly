import { test, expect, openView } from './gainly.mjs';

const diagram = '#anatomyDiagram';
const type = (page, id) => page.locator('#anatomyTypes [data-type="' + id + '"]');
const part = (page, id) => page.locator(diagram + ' button[data-part="' + id + '"]');

test.beforeEach(async ({page}) => {
  await openView(page, 'anatomy');
  await type(page, 'acoustic').click();
  await expect(page.locator('#anatomyTypeTitle')).toHaveText('Acoustic');
});

test('each acoustic component selects its own outline and explanation', async ({page}) => {
  // Approximate centres in the supplied 1344 × 756 illustration. A path can be
  // inside the viewBox but still point at the wrong part of the instrument.
  const components = [
    ['headstock', 'Headstock', 1192, 380],
    ['tuners', 'Tuning machines', 1188, 382],
    ['nut', 'Nut', 1096, 379],
    ['neck', 'Neck', 871, 380],
    ['frets', 'Frets', 788, 380],
    ['fretboard', 'Fretboard', 809, 380],
    ['inlays', 'Fretboard Inlays', 790, 379],
    ['body', 'Body', 352, 379],
    ['soundhole', 'Soundhole', 463, 379],
    ['rosette', 'Rosette', 462, 379],
    ['bridge', 'Bridge', 283, 379],
    ['saddle', 'Saddle', 294, 378],
    ['pickguard', 'Pickguard', 413, 464]
  ];
  await expect(page.locator(diagram + ' button[data-part]')).toHaveCount(components.length);
  const outlines = new Set();
  const descriptions = new Set();
  for (const [id, title, x, y] of components) {
    await test.step(title, async () => {
      const button = part(page, id);
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator(diagram + ' [aria-pressed="true"]')).toHaveCount(1);
      await expect(page.locator('#anatomyComponentTitle')).toHaveText(title);
      const text = await page.locator('#anatomyComponentDescription').innerText();
      expect(text.trim()).not.toBe('');
      descriptions.add(text);
      const edge = page.locator(diagram + ' .anatomy-outline-edge');
      const path = await edge.getAttribute('d');
      expect(path).toBeTruthy();
      await expect(page.locator(diagram + ' .anatomy-outline-halo')).toHaveAttribute('d', path);
      outlines.add(path);
      const box = await edge.evaluate(el => {
        const {x, y, width, height} = el.getBBox();
        return {x, y, width, height};
      });
      expect(box.width).toBeGreaterThan(0);
      expect(box.height).toBeGreaterThan(0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1344);
      expect(box.y + box.height).toBeLessThanOrEqual(756);
      expect(Math.abs(box.x + box.width / 2 - x)).toBeLessThan(15);
      expect(Math.abs(box.y + box.height / 2 - y)).toBeLessThan(15);
    });
  }
  expect(outlines.size).toBe(components.length);
  expect(descriptions.size).toBe(components.length);
});

test('Enter and Space activate acoustic labels without losing focus', async ({page}) => {
  for (const [key, id, title] of [['Enter', 'rosette', 'Rosette'], ['Space', 'saddle', 'Saddle']]) {
    const button = part(page, id);
    await button.press(key);
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#anatomyComponentTitle')).toHaveText(title);
  }
});

test('switching guitar types replaces acoustic-only parts and keeps shared selections', async ({page}) => {
  await expect(part(page, 'soundhole')).toHaveAttribute('aria-pressed', 'true');
  await part(page, 'rosette').click();
  for (const id of ['solid', 'semi', 'bass']) {
    await type(page, id).click();
    await expect(part(page, 'rosette')).toHaveCount(0);
    await expect(part(page, 'body')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#anatomyComponentTitle')).toHaveText('Body');
  }
  await type(page, 'acoustic').click();
  await expect(part(page, 'body')).toHaveAttribute('aria-pressed', 'true');
  await expect(part(page, 'rosette')).toBeVisible();
});

test('the acoustic illustration and overlay share the same frame on desktop and mobile', async ({page}) => {
  const image = page.getByRole('img', {name: 'Acoustic guitar illustration'});
  const overlay = page.locator(diagram + ' .anatomy-component-outline');
  await image.evaluate(el => el.decode());
  expect(await image.evaluate(el => [el.naturalWidth, el.naturalHeight])).toEqual([1344, 756]);
  await expect(overlay).toHaveAttribute('viewBox', '0 0 1344 756');
  for (const width of [1280, 375]) {
    await page.setViewportSize({width, height: 800});
    const frame = await image.boundingBox();
    expect(frame.width).toBeGreaterThan(0);
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 2);
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.width).toBeLessThanOrEqual(width);
    expect(await overlay.boundingBox()).toEqual(frame);
    for (const id of ['solid', 'semi', 'bass']) {
      await type(page, id).click();
      const stage = page.locator(diagram + ' .anatomy-photo-stage');
      expect(await overlay.boundingBox()).toEqual(await stage.boundingBox());
    }
    await type(page, 'acoustic').click();
  }
});
