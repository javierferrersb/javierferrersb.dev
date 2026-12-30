import type { Page } from '@playwright/test';
import { expect, test } from './page';

const flag = (page: Page, name: string) => page.getByRole('group', { name: 'Colors of the page' }).getByRole('button', { name });
/** The main colour of the page, as the browser shows it. */
const accent = (page: Page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--accent)';
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
const icon = (page: Page) => page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href');
const BLUE = 'rgb(31, 92, 255)';

test('a flag gives its colors to the whole site, and a second press takes them away', async ({ page }) => {
  await page.goto('/projects/website/');
  expect(await accent(page)).toBe(BLUE);
  const background = () => page.evaluate(() => getComputedStyle(document.body, '::before').backgroundColor);
  const white = await background();

  const all = new Set([BLUE]);
  for (const name of ['Valencia', 'Madrid', 'Spain', 'European Union']) {
    await flag(page, name).click();
    await expect(flag(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.flags [aria-pressed="true"]')).toHaveCount(1);
    all.add(await accent(page));
  }
  expect(all.size).toBe(5);
  expect(await background()).not.toBe(white);
  expect(await icon(page)).toContain(encodeURIComponent('rgb(0 51 153)'));

  // The next page has them too, from its first frame.
  await page.goto('/projects/cloth-manipulation/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-colors', 'europe');
  expect(await accent(page)).toBe('rgb(0, 51, 153)');

  await flag(page, 'European Union').click();
  await expect(flag(page, 'European Union')).toHaveAttribute('aria-pressed', 'false');
  expect(await accent(page)).toBe(BLUE);
  expect(await background()).toBe(white);

  // A reload brings the usual colours back, also on the next page.
  await flag(page, 'Spain').click();
  await expect(page.locator('html')).toHaveAttribute('data-colors', 'spain');
  await page.reload();
  expect(await accent(page)).toBe(BLUE);
  expect(await background()).toBe(white);
  await page.goto('/projects/website/');
  expect(await accent(page)).toBe(BLUE);
});

test('the striped flag and its colors change with the small flag', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  /** How many dots of the flag are more red than blue. */
  const red = async () => {
    const shot = (await page.locator('.flag').screenshot()).toString('base64');
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const { width, height } = image;
      const c = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
      c.drawImage(image, 0, 0);
      const { data: pixels } = c.getImageData(0, 0, width, height);
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > pixels[i + 2] + 60) count++;
      return count;
    }, shot);
  };
  expect(await red()).toBe(0);
  await flag(page, 'Spain').click();
  await expect.poll(red).toBeGreaterThan(300);
});

test('the wave goes away, and the page works while it runs', async ({ page }) => {
  await page.goto('/projects/website/');
  await flag(page, 'Madrid').click();
  await flag(page, 'Spain').click();
  await expect(flag(page, 'Spain')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.flags [aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.wave')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-waving');

  // A press on a link in the middle of a wave opens the link, and does not wait for the end.
  await page.evaluate(() => {
    document.querySelector('.top nav a')!.addEventListener('click', (event) => {
      event.preventDefault();
      document.title = 'pressed';
    });
  });
  await flag(page, 'Madrid').click();
  await expect(page.locator('.wave')).toHaveCount(1);
  const link = (await page.getByRole('link', { name: 'About' }).boundingBox())!;
  await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
  await expect(page).toHaveTitle('pressed', { timeout: 600 });
  await expect(page.locator('.wave')).toHaveCount(0);
});

test('with less motion there is no wave', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/projects/website/');
  await page.evaluate(() => {
    document.startViewTransition = () => {
      throw new Error('There is a transition.');
    };
  });
  await flag(page, 'Valencia').click();
  expect(await accent(page)).toBe('rgb(184, 92, 0)');
});

test('a name in the storage that is not a flag changes nothing', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('colors', 'nowhere'));
  await page.goto('/projects/website/');
  await expect(page.locator('html')).not.toHaveAttribute('data-colors');
  expect(await accent(page)).toBe(BLUE);
});

test('the page breathes in towards the flag before the wave leaves it', async ({ page }) => {
  await page.goto('/projects/website/');
  const tall = await page.evaluate(() => document.body.offsetHeight);
  expect(tall).toBeGreaterThan(page.viewportSize()!.height);
  await flag(page, 'Spain').click();
  /** The size of the old page and the radius of the new one, at a moment of the wave. */
  const at = (time: number) =>
    page.evaluate((time) => {
      const parts = document.getAnimations().filter(({ effect }) => {
        const { pseudoElement, target } = effect as KeyframeEffect;
        return pseudoElement?.startsWith('::view-transition') || (target as Element).matches('.wave');
      });
      parts.forEach((one) => {
        one.pause();
        one.currentTime = time;
      });
      const style = (part: string) => getComputedStyle(document.documentElement, `::view-transition-${part}`);
      return { moving: parts.length, height: parseFloat(style('old(page)').height), size: new DOMMatrix(style('old(page)').transform).m11, radius: parseFloat(style('new(root)').clipPath.slice('circle('.length)) };
    }, time);
  await expect.poll(async () => (await at(0)).moving).toBe(4);
  expect(await at(0)).toMatchObject({ size: 1, radius: 0 });
  // In the breath the old page gets much smaller, and nothing of the new page shows.
  const held = await at(680);
  // Also with what is above the screen.
  expect(held.height).toBeGreaterThan(tall - 2);
  expect(held.size).toBeCloseTo(page.viewportSize()!.height > page.viewportSize()!.width ? 0.44 : 0.32);
  expect(held.radius).toBe(0);
  const crossing = await at(1300);
  expect(crossing.radius).toBeGreaterThan(100);
  // Behind the wave, the page is at its top.
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('after the wave, its color stays at the border for a moment, and the page is free', async ({ page }) => {
  await page.goto('/projects/website/');
  await flag(page, 'Spain').click();
  await expect(page.locator('html')).toHaveAttribute('data-waving');
  await expect(page.locator('html')).not.toHaveAttribute('data-waving');
  await expect(page.locator('.wave')).toHaveCount(1);
  expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)!.closest('.wave'))).toBeNull();
  await expect(page.locator('.wave')).toHaveCount(0);
});
