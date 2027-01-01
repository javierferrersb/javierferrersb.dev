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
      return {
        moving: parts.length,
        height: parseFloat(style('old(page)').height),
        shown: Number(style('new(root)').opacity),
        rest: Number(style('old(page)').opacity),
        size: new DOMMatrix(style('old(page)').transform).m11,
        radius: parseFloat(style('group(root)').width) / 2,
      };
    }, time);
  await expect.poll(async () => (await at(0)).moving).toBe(6);
  expect(await at(0)).toMatchObject({ size: 1, shown: 0, rest: 1 });
  // In the breath the old page gets much smaller, and nothing of the new page shows.
  const held = await at(680);
  // The link that waits above the page does not show in the small page.
  await expect(page.locator('.skip')).toHaveCSS('visibility', 'hidden');
  // Also with what is above the screen.
  expect(held.height).toBeGreaterThan(tall - 2);
  expect(held.size).toBeCloseTo(page.viewportSize()!.height > page.viewportSize()!.width ? 0.44 : 0.32);
  expect(held.shown).toBe(0);
  const crossing = await at(1300);
  // A blur of such a long page is too much work for a laptop, and a phone does not show it.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement, '::view-transition-old(page)').filter)).toBe('none');
  // Nothing of the old page stays beside the new one.
  expect((await at(1920)).rest).toBeLessThan(0.02);
  expect(crossing.radius).toBeGreaterThan(100);
  expect(crossing.shown).toBe(1);
  // Behind the wave, the page is at its top.
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('the new page has its true size in every wave, not only in the first one', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Spain', 'European Union']) {
    await flag(page, name).click();
    await expect(page.locator('html')).toHaveAttribute('data-waving', 'new');
    const width = () =>
      page.evaluate(() => parseFloat(getComputedStyle(document.documentElement, '::view-transition-new(root)').width) - innerWidth);
    await expect.poll(async () => Math.abs(await width())).toBeLessThan(1);
    await expect(page.locator('html')).not.toHaveAttribute('data-waving');
    await expect(page.locator('.wave')).toHaveCount(0);
  }
});

test('the page prepares the wave near the flags, and leaves nothing behind', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver((changes) =>
      changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => node instanceof HTMLElement && seen.push(node.className))),
    ).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  await flag(page, 'Spain').scrollIntoViewIfNeeded();
  await expect.poll(seen).toEqual(expect.arrayContaining(['wave', 'rehearsal']));
  await expect(page.locator('.wave, .rehearsal')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveAttribute('data-waving');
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

test('the bars of a phone change with the wave, and the wave ends softly at them', async ({ page, hasTouch }) => {
  // This keeps what the wave draws, so that the test can read it.
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as (...all: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options: object) {
      return get.call(this, kind, { ...options, preserveDrawingBuffer: true });
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/projects/website/');
  /** As red, green and blue, because a colour that moves has another notation. */
  const bars = () =>
    page.evaluate(() => {
      const pen = document.createElement('canvas').getContext('2d')!;
      pen.fillStyle = getComputedStyle(document.body).backgroundColor;
      pen.fillRect(0, 0, 1, 1);
      return [...pen.getImageData(0, 0, 1, 1).data].join();
    });
  const blue = await bars();
  await flag(page, 'Spain').click();
  await expect(page.locator('.wave')).toHaveCount(1);
  expect(await bars()).toBe(blue);
  /** The first row at the top at a moment of the wave: its weakest place, and how far it is from the colour of the bars. */
  const top = async (time: number) => {
    await page.evaluate(async (time) => {
      document.getAnimations().forEach((one) => {
        const { pseudoElement, target } = one.effect as KeyframeEffect;
        if (!pseudoElement?.startsWith('::view-transition') && !(target as Element).matches('.wave, body')) return;
        one.pause();
        one.currentTime = time;
      });
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    }, time);
    return page.locator('.wave').evaluate((canvas: HTMLCanvasElement) => {
      const copy = Object.assign(document.createElement('canvas'), { width: canvas.width, height: 1 });
      const pen = copy.getContext('2d')!;
      pen.fillStyle = getComputedStyle(document.body).backgroundColor;
      pen.fillRect(0, 0, 1, 1);
      const bar = pen.getImageData(0, 0, 1, 1).data;
      pen.clearRect(0, 0, 1, 1);
      pen.drawImage(canvas, 0, 0);
      const row = pen.getImageData(0, 0, copy.width, 1).data;
      let [weakest, off] = [255, 0];
      for (let i = 0; i < row.length; i += 4) {
        weakest = Math.min(weakest, row[i + 3]);
        for (let part = 0; part < 3; part++) off = Math.max(off, (Math.abs(row[i + part] - bar[part]) * row[i + 3]) / 255);
      }
      return { weakest, off };
    });
  };
  // The colour at the border is still there at the second moment, when the page already shows at the bars.
  const [during, after] = [await top(1880), await top(2300)];
  expect(await bars()).not.toBe(blue);
  if (hasTouch) {
    expect(during.weakest).toBeGreaterThan(250);
    expect(during.off).toBeLessThan(8);
    expect(after.off).toBeLessThan(16);
  } else expect(after.off).toBeGreaterThan(60);
});
