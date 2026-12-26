import { type Page } from '@playwright/test';
import { expect, gallery, openGallery, openProject, test, tray } from './page';

const selected = (page: Page) => page.evaluate(() => String(getSelection()));

/** Which parts could get the colour of a selection. The browser gives a part the value of what is around it. */
const marked = (page: Page, parts: string) =>
  page.locator(parts).evaluateAll((all) =>
    all.filter((part) => getComputedStyle(part).getPropertyValue('-webkit-user-select') !== 'none').map((part) => part.outerHTML.slice(0, 80)),
  );
const NOT_TEXT = 'canvas, img, video, svg, button, .button, .top nav a, .skip, .tray-bar *, .gallery *';

for (const [name, path] of [
  ['the home page', '/'],
  ['the page of a project', '/projects/hercules/'],
  ['the page for an unknown address', '/nothing-here/'],
]) {
  test(`a selection on ${name} takes the text, and no picture or control`, async ({ page }) => {
    await page.goto(path);
    expect(await page.locator(NOT_TEXT).count()).toBeGreaterThan(5);
    expect(await marked(page, NOT_TEXT)).toEqual([]);
    await page.keyboard.press('ControlOrMeta+a');
    const text = await selected(page);
    expect(text).not.toContain('Skip to content');
    for (const control of await page.locator('.button:visible, .reel-all:visible').allInnerTexts()) expect(text).not.toContain(control.trim());
    for (const words of await page.locator('h1, h2, .prose p, .details dd, .lead, .meta span:visible, .row-title, .row-year, .bottom p, .bottom .link').allInnerTexts())
      expect(text.replace(/\s+/g, ' ')).toContain(words.replace(/\s+/g, ' ').trim());
  });
}

test('a selection in an open project takes the text, and no picture or control', async ({ page }) => {
  await openProject(page, 'freshquet');
  expect(await marked(page, NOT_TEXT)).toEqual([]);
  await page.keyboard.press('ControlOrMeta+a');
  const text = await selected(page);
  expect(text).toContain('Technical details');
  expect(text).toContain('straight from the farmers near you');
  expect(text).not.toContain('Gallery');
  await tray(page).locator('.how').dblclick({ position: { x: 12, y: 12 } });
  expect((await selected(page)).trim()).toMatch(/^(Technical|details)$/);
});

test('nothing in the gallery gets the colour of a selection', async ({ page }) => {
  await openGallery(page, 'freshquet');
  for (const part of ['.slide img', '.thumbs']) await expect(gallery(page).locator(part).first()).toBeVisible();
  await expect.poll(() => gallery(page).locator('.slide img').first().evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  const look = async () => (await page.screenshot()).toString('base64');
  await expect.poll(async () => (await look()) === (await look())).toBe(true);
  const before = await look();
  await page.keyboard.press('ControlOrMeta+a');
  expect((await look()) === before, 'the gallery looks the same').toBe(true);
  const { x, y, width, height } = (await gallery(page).locator('.slide').first().boundingBox())!;
  // From the space beside the picture and over it
  await page.mouse.move(x + 4, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2, y + height / 2 + 40, { steps: 4 });
  expect(await page.evaluate(() => getSelection()!.type)).not.toBe('Range');
});
