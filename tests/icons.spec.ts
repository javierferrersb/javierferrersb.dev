import { type Locator, type Page } from '@playwright/test';
import { expect, gallery, openGallery, openProject, still, test, tray } from './page';

/**
 * The browser draws a part once if its `translate`, `scale`, `rotate` or `transform` changes over time, and then moves or
 * stretches that picture. An icon is blurry until the end of that. How blurry depends on the computer and on its scaling,
 * so these tests look at the cause and not at the pixels.
 */
const BLURRY = ['translate', 'scale', 'rotate', 'transform'];

/** A press only moves an icon, and does not open or close anything. */
const only = (page: Page) =>
  page.evaluate(() =>
    window.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    ),
  );

/** Notes which properties change over time from now on, in the buttons and in what is inside them. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const changed = new Set<string>();
    const inButton = (event: Event) => (event.target as Element).closest('a, button');
    document.addEventListener('transitionrun', (event) => inButton(event) && changed.add(event.propertyName));
    document.addEventListener('animationstart', (event) => {
      if (!inButton(event)) return;
      for (const animation of (event.target as Element).getAnimations())
        if (animation instanceof CSSAnimation && animation.animationName === event.animationName)
          for (const frame of (animation.effect as KeyframeEffect).getKeyframes()) Object.keys(frame).forEach((name) => changed.add(name));
    });
    Object.assign(window, { changed });
  });
const changes = (page: Page) => page.evaluate(() => [...(window as unknown as { changed: Set<string> }).changed]);

/** Points at each one, presses it and lets it go. */
async function play(page: Page, controls: Locator) {
  await expect(controls.first()).toBeVisible();
  await only(page);
  await watch(page);
  for (const control of await controls.all()) {
    await control.hover();
    await still(page);
    await page.mouse.down();
    await still(page);
    await page.mouse.up();
    await still(page);
  }
  const seen = await changes(page);
  expect(seen.filter((name) => BLURRY.includes(name))).toEqual([]);
  expect(seen).toContain('--size');
}

for (const [slug, icons] of [
  ['dotworkout', 'the star, the globe, the knot, the cat and the list'],
  ['trivia', 'the play button and the four tiles'],
])
  test(`${icons} stay sharp while they move`, async ({ page }) => {
    await page.goto(`/projects/${slug}/`);
    await play(page, page.locator('.button:has([data-icon]):visible'));
  });

test('the icons and the previews of an open project stay sharp while they move', async ({ page }) => {
  await openProject(page, 'freshquet');
  await play(page, tray(page).locator('.tray-bar button, .reel-all, .reel .thumb:visible'));
});

test('the icons and the previews of the gallery stay sharp while they move', async ({ page }) => {
  await openGallery(page, 'freshquet');
  await play(page, gallery(page).locator('.round, .thumb'));
});

test('an arrow still slides, and an X still gets smaller', async ({ page }) => {
  await openProject(page, 'freshquet');
  await only(page);
  const sizes = async (name: string) => {
    const icon = tray(page).locator(`.tray-bar [data-icon="${name}"]`);
    const before = (await icon.boundingBox())!;
    await icon.hover();
    await page.mouse.down();
    await still(page);
    const after = (await icon.boundingBox())!;
    await page.mouse.up();
    await page.mouse.move(1, 1);
    await still(page);
    return { slid: after.x + after.width / 2 - before.x - before.width / 2, size: after.width / before.width };
  };
  // The button itself also gets a little smaller: 0.96
  const next = await sizes('next');
  expect(next.slid).toBeCloseTo(5 * 0.96, 0);
  expect(next.size).toBeCloseTo(0.82 * 0.96, 1);
  expect((await sizes('close')).size).toBeCloseTo(0.72 * 0.96, 1);
});

test('an arrow of the gallery stays still at the first and the last picture, and moves at the others', async ({ page }) => {
  await openGallery(page, 'freshquet');
  const look = (step: number) =>
    gallery(page)
      .locator(`[data-step="${step}"]`)
      .evaluate((button) => {
        const places = [button, button.querySelector('[data-icon]')!].map((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return [x, y, width, height];
        });
        return { places, color: getComputedStyle(button).backgroundColor };
      });
  /** What the arrow looks like alone, under the mouse and pressed. */
  const react = async (step: number) => {
    await page.mouse.move(1, 1);
    await still(page);
    const alone = await look(step);
    await gallery(page).locator(`[data-step="${step}"]`).hover();
    await still(page);
    const pointed = await look(step);
    await page.mouse.down();
    await still(page);
    const pressed = await look(step);
    await page.mouse.up();
    await still(page);
    return { alone, pointed, pressed };
  };
  const first = await react(-1);
  expect(first.pointed).toEqual(first.alone);
  expect(first.pressed).toEqual(first.alone);
  // This press goes one picture on.
  const next = await react(1);
  expect(next.pressed).not.toEqual(next.alone);

  const arrow = gallery(page).locator('[data-step="1"]');
  while ((await arrow.getAttribute('aria-disabled')) !== 'true') {
    await arrow.click();
    await still(page);
  }
  const last = await react(1);
  expect(last.pointed).toEqual(last.alone);
  expect(last.pressed).toEqual(last.alone);
});
