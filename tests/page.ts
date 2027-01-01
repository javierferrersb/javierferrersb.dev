import { expect, test as base, type Locator, type Page } from '@playwright/test';

/** Every test also fails on an error in the page. */
export const test = base.extend<{ errors: void }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export const tray = (page: Page) => page.locator('dialog.tray');
export const gallery = (page: Page) => page.locator('dialog.gallery[open]');

/** Waits for the end of a movement, because a finger needs a place that stays. */
export const still = (page: Page) =>
  page.waitForFunction(() => {
    const running = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime));
    return !running.length && !document.querySelector('[data-flying]');
  });

/** The projects on the home page, which it opens for that: the name and the address of each one. */
export async function projectsOf(page: Page) {
  await page.goto('/');
  return page.locator('a[data-slug]').evaluateAll((all) => all.map((a) => ({ slug: (a as HTMLElement).dataset.slug!, path: a.getAttribute('href')! })));
}

/** Without a name, it opens the first project of the list. */
export async function openProject(page: Page, slug?: string) {
  await page.goto('/');
  await page.locator(slug ? `a[data-slug="${slug}"]` : 'a[data-slug]').first().click();
  await expect(tray(page)).toBeVisible();
  await still(page);
}

export async function openGallery(page: Page, slug: string) {
  await openProject(page, slug);
  await page.locator('.reel-all, .tray .show .thumb').first().click();
  await expect(gallery(page)).toBeVisible();
  await still(page);
}

export async function middle(target: Locator) {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Taps a place and not an element, so that whatever covers the element takes the tap, as for a real finger. */
export async function tap(page: Page, target: Locator) {
  const { x, y } = await middle(target);
  await page.touchscreen.tap(x, y);
}

/**
 * A finger that moves, stops and lets go. With `flick`, it is fast and does not stop. Only Chrome has a way to do this.
 *
 * The page gets the speed of a flick from the times of its events. A busy computer sends them late, which makes a slow finger,
 * so a flick says itself when each one was.
 */
export async function drag(page: Page, from: { x: number; y: number }, by: { x?: number; y?: number }, flick = false) {
  const client = await page.context().newCDPSession(page);
  const began = Date.now();
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', part = 0, passed = 0) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      // In seconds
      ...(flick && { timestamp: (began + passed) / 1000 }),
      touchPoints: type === 'touchEnd' ? [] : [{ x: from.x + (by.x ?? 0) * part, y: from.y + (by.y ?? 0) * part }],
    });
  await send('touchStart');
  const steps = flick ? 5 : 12;
  /** The time from one move to the next, in milliseconds. */
  const EACH = 16;
  for (let i = 1; i <= steps; i++) {
    await send('touchMove', i / steps, i * EACH);
    await page.waitForTimeout(EACH);
  }
  if (!flick) await page.waitForTimeout(120);
  await send('touchEnd', 0, (steps + 1) * EACH);
}

/** Catches what hides a game in the open picture. The pointer tells where it is, so this finds it and presses it at once. */
export async function catchIt(page: Page) {
  await tray(page).locator('.figure').evaluate(async (node: HTMLCanvasElement) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    const send = (type: string, clientX: number, clientY: number) =>
      node.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerType: 'mouse', isPrimary: true, bubbles: true }));
    for (;;) {
      await new Promise(requestAnimationFrame);
      for (let x = left + 5; x < left + width; x += 12)
        for (let y = top + 5; y < top + height; y += 12) {
          send('pointermove', x, y);
          if (node.style.cursor !== 'pointer') continue;
          send('pointerdown', x, y);
          return send('pointerup', x, y);
        }
    }
  });
}
