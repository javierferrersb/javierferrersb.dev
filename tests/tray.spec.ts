import type { Page } from '@playwright/test';
import { drag, expect, middle, openProject, still, tap, test, tray } from './page';

declare global {
  interface Window {
    /** How often the flag was drawn. */
    draws?: number;
  }
}

test('the buttons and the keys go through the projects', async ({ page }) => {
  await openProject(page);
  const count = page.locator('[data-count]');
  const all = await page.locator('a[data-slug]').count();
  await expect(count).toHaveText(`1 of ${all}`);
  await tap(page, tray(page).locator('[data-next]'));
  await expect(count).toHaveText(`2 of ${all}`);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(count).toHaveText(`${all} of ${all}`);
});

const closers: Record<string, (page: Page) => Promise<unknown>> = {
  'the close button': (page) => tap(page, tray(page).locator('[data-close]')),
  Escape: (page) => page.keyboard.press('Escape'),
  'the back button': (page) => page.goBack(),
  'a tap outside': (page) => page.touchscreen.tap(3, page.viewportSize()!.height / 2),
};
for (const [name, close] of Object.entries(closers)) {
  test(`${name} closes a project`, async ({ page }) => {
    await openProject(page, 'fluenttasks');
    await close(page);
    await expect(tray(page)).toBeHidden();
    await expect(page).toHaveURL('/');
  });
}

test('nothing lies over the dot picture', async ({ page }) => {
  await openProject(page, 'fluenttasks');
  const { x, y } = await middle(tray(page).locator('.figure'));
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [x, y])).toBe('figure');
});

test('a pull on the dot picture closes the project, and a short one does not', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openProject(page, 'fluenttasks');
  const from = await middle(tray(page).locator('.figure'));
  await drag(page, from, { y: 50 });
  await still(page);
  await expect(tray(page)).toBeVisible();
  await drag(page, from, { y: 150 });
  await expect(tray(page)).toBeHidden();
});

test('on a tablet, a tap outside closes the project and does not open the one below', async ({ page }) => {
  // High enough to show rows below the project.
  await page.setViewportSize({ width: 1024, height: 1366 });
  await openProject(page, 'fluenttasks');
  const spot = await page.evaluate(() => {
    const tray = document.querySelector('dialog.tray')!.getBoundingClientRect();
    for (const row of document.querySelectorAll('a.row')) {
      const { left, right, top, bottom } = row.getBoundingClientRect();
      const y = (top + bottom) / 2;
      if (y < 5 || y > innerHeight - 5) continue;
      for (let x = left + 2; x < right; x += 10)
        if (x < tray.left - 4 || x > tray.right + 4 || y < tray.top - 4 || y > tray.bottom + 4) return { x, y };
    }
  });
  expect(spot).toBeTruthy();
  await page.touchscreen.tap(spot!.x, spot!.y);
  await expect(tray(page)).toBeHidden();
  await page.waitForTimeout(600);
  await expect(tray(page)).toBeHidden();
  await expect(page).toHaveURL('/');
});

test('fast presses on the arrow do not hold the dots at the first picture', async ({ page }) => {
  await page.goto('/');
  await page.locator('a.row').first().click();
  await expect(page.locator('dialog[open] canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  const moved = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('dialog[open] canvas')!;
    const next = document.querySelector<HTMLElement>('[data-next]')!;
    /** The dots in the right part of the picture, where the wave comes last. */
    const right = () => {
      const { width, height } = canvas;
      const { data } = canvas.getContext('2d')!.getImageData(width * 0.6, 0, width * 0.4, height);
      return data.filter((_, i) => i % 4 === 3);
    };
    const first = right();
    let most = 0;
    for (let i = 0; i < 12; i++) {
      next.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const now = right();
      most = Math.max(most, now.filter((alpha, j) => Math.abs(alpha - first[j]) > 100).length / now.length);
    }
    return most;
  });
  expect(moved).toBeGreaterThan(0.05);
});

test('the projects move the way of the arrow, also from the last one to the first', async ({ page }) => {
  await openProject(page);
  /** Where the new project comes from: above 0 is the right side. */
  const press = (button: string) =>
    page.evaluate((button) => {
      document.querySelector<HTMLElement>(button)!.click();
      const project = document.querySelector('dialog[open] .tray-page:not([data-leaving])')!;
      const [{ transform }] = (project.getAnimations()[0].effect as KeyframeEffect).getKeyframes();
      return parseFloat(String(transform).replace('translateX(', ''));
    }, button);
  expect(await press('[data-previous]')).toBeLessThan(0);
  await expect(page.locator('[data-count]')).not.toHaveText(/^1 of/);
  expect(await press('[data-next]')).toBeGreaterThan(0);
  await expect(page.locator('[data-count]')).toHaveText(/^1 of/);
});

test('a project tells when, where and in which group it was made, on one line on a phone', async ({ page }) => {
  await openProject(page, 'quizify');
  const first = tray(page).locator('.meta span').filter({ visible: true }).first();
  await expect(first).toHaveText(/^Feb 2022 – Jun 2022 · (UPV|Universitat Politècnica de València) · Group of 4$/);
  if (page.viewportSize()!.width < 560) expect((await first.boundingBox())!.height).toBeLessThan(26);
  await expect(tray(page).locator('.prose > :last-child')).toHaveText(/^Built with C#, .NET 6/);
});

test('a project that was not made in a group does not say so', async ({ page }) => {
  await openProject(page, 'fluenttasks');
  await expect(tray(page).locator('.meta')).not.toContainText('Group');
});

test('arrows show that the row of links goes on, and bring the rest', async ({ page }) => {
  await openProject(page, 'dotworkout');
  const row = tray(page).locator('.actions');
  const [back, on] = [row.locator('[data-scroll="-1"]'), row.locator('[data-scroll="1"]')];
  await expect(back).toBeHidden();
  if ((await row.evaluate((element) => element.scrollWidth - element.clientWidth)) <= 4) return expect(on).toBeHidden();
  for (const [arrow, other, link] of [[on, back, 'ChatGPT'], [back, on, 'Web app']] as const) {
    await expect(arrow).toBeVisible();
    for (let i = 0; i < 4 && (await arrow.isVisible()); i++) {
      await tap(page, arrow);
      await still(page);
      await page.waitForTimeout(100);
    }
    await expect(arrow).toBeHidden();
    await expect(other).toBeVisible();
    await expect(row.getByRole('link', { name: link })).toBeInViewport({ ratio: 1 });
  }
  // An iPhone draws the scroll bar in the last few pixels of the tray, below everything that lies there.
  const free = await row.evaluate((element) => element.closest('.tray-content')!.getBoundingClientRect().right - element.getBoundingClientRect().right);
  expect(free).toBeGreaterThanOrEqual(8);
});

test('the row of links glides to the next one, and does not jump or go back', async ({ page }) => {
  // So narrow that the row needs more than one press.
  await page.setViewportSize({ width: 320, height: 660 });
  await openProject(page, 'dotworkout');
  const { places, stop } = await page.evaluate(async () => {
    const row = document.querySelector<HTMLElement>('dialog.tray .actions')!;
    const links = [...row.querySelectorAll('a')];
    const left = () => links[0].getBoundingClientRect().left;
    const places = [left()];
    row.querySelector<HTMLElement>('[data-scroll="1"]')!.click();
    // The row itself is at its new place already, but the links must still be where they were.
    places.push(left());
    // Step by step and not in real time: at the very end of an animation, WebKit can give an old place for one frame.
    const glides = row.getAnimations({ subtree: true }).filter((one) => !(one instanceof CSSTransition));
    glides.forEach((glide) => glide.pause());
    const length = Number(glides[0]?.effect!.getTiming().duration);
    for (let step = 1; step < 30; step++) {
      glides.forEach((glide) => (glide.currentTime = (length * step) / 30));
      places.push(left());
    }
    glides.forEach((glide) => glide.finish());
    places.push(left());
    // The first link that the fade at the left does not cover starts next to it.
    const from = row.getBoundingClientRect().left;
    return { places, stop: Math.min(...links.map((link) => link.getBoundingClientRect().left - from).filter((x) => x > 50)) };
  });
  expect(Math.abs(places[1] - places[0])).toBeLessThan(2);
  expect(places.at(-1)!).toBeLessThan(places[0] - 40);
  places.slice(1).forEach((place, i) => expect(place).toBeLessThanOrEqual(places[i] + 0.5));
  expect(new Set(places.map(Math.round)).size).toBeGreaterThan(5);
  expect(stop).toBeLessThan(70);
});

test('without motion, the row of links is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 660 });
  await openProject(page, 'dotworkout');
  const moving = await page.evaluate(() => {
    const row = document.querySelector<HTMLElement>('dialog.tray .actions')!;
    row.querySelector<HTMLElement>('[data-scroll="1"]')!.click();
    return { by: row.scrollLeft, links: [...row.children].filter((item) => item.getAnimations().some((a) => !(a instanceof CSSTransition))).length };
  });
  expect(moving.by).toBeGreaterThan(40);
  expect(moving.links).toBe(0);
});

test('on a small phone, every project has one short line and its technologies at the end', async ({ page, isMobile }) => {
  // On a computer, the scroll bar takes 15 pixels of the window.
  await page.setViewportSize({ width: isMobile ? 360 : 375, height: 740 });
  await openProject(page);
  const all = await page.locator('a[data-slug]').count();
  for (let i = 1; i <= all; i++) {
    await expect(page.locator('[data-count]')).toHaveText(`${i} of ${all}`);
    const project = tray(page).locator('.tray-page:not([data-leaving])');
    const name = await project.locator('#tray-title').innerText();
    const line = project.locator('.meta span').filter({ visible: true });
    await expect(line, name).toHaveCount(1);
    expect((await line.boundingBox())!.height, name).toBeLessThan(26);
    // The short pages of the playground do not tell it.
    if (!(await project.locator('.show').count())) await expect(project.locator('.prose > :last-child'), name).toHaveText(/^Built with \S/);
    await tray(page).locator('[data-next]').click();
  }
});

test('on a phone, the description starts in the upper part of the project', async ({ page }) => {
  // An iPhone with the bars of Safari
  await page.setViewportSize({ width: 393, height: 660 });
  await openProject(page, 'dotworkout');
  const text = (await tray(page).locator('.prose').boundingBox())!;
  const reel = (await tray(page).locator('.reel').boundingBox())!;
  // At least six lines without a scroll.
  expect(reel.y - text.y).toBeGreaterThan(6 * 26);
});

test('the name of a technical detail is next to its text on a computer, and above it on a phone', async ({ page }) => {
  await openProject(page, 'hercules');
  const name = (await tray(page).locator('.details dt').first().boundingBox())!;
  const text = (await tray(page).locator('.details dd').first().boundingBox())!;
  if (page.viewportSize()!.width < 480) {
    expect(text.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
    expect(Math.abs(text.x - name.x)).toBeLessThan(1);
  } else {
    expect(Math.abs(text.y - name.y)).toBeLessThan(1);
    expect(text.x).toBeGreaterThan(name.x + name.width);
  }
});

test('the up and down keys scroll the text of a project, to its end and back', async ({ page }) => {
  await openProject(page, 'dotworkout');
  const first = tray(page).locator('.prose > :first-child');
  const top = (await first.boundingBox())!.y;
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await first.boundingBox())!.y).toBeLessThan(top - 20);
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => (await first.boundingBox())!.y).toBeCloseTo(top, 0);
  for (let i = 0; i < 25; i++) await page.keyboard.press('PageDown');
  await expect(tray(page).locator('.built')).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 25; i++) await page.keyboard.press('PageUp');
  await expect.poll(async () => (await first.boundingBox())!.y).toBeCloseTo(top, 0);
});

test('the rows of buttons look equally far apart in both directions', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1000 });
  await openProject(page, 'dotworkout');
  const boxes = await tray(page).locator('.actions a').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect));
  const below = boxes.find(({ top }) => top > boxes[0].bottom)!;
  // The round ends add to the space at the sides, so that number is a little smaller.
  expect(Math.round(boxes[1].left - boxes[0].right)).toBe(6);
  expect(Math.round(below.top - boxes[0].bottom)).toBe(10);
});

for (const [width, height] of [[2320, 1344], [820, 1180]])
  test(`the projects are in the middle of a window of ${width} by ${height}, with the bar in one place`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'These windows are not on a phone');
    await page.setViewportSize({ width, height });
    await openProject(page);
    const all = await page.locator('a[data-slug]').count();
    const above: number[] = [];
    const below: number[] = [];
    for (let i = 1; i <= all; i++) {
      await expect(tray(page).locator('[data-count]')).toHaveText(`${i} of ${all}`);
      await still(page);
      const box = (await tray(page).boundingBox())!;
      above.push(box.y);
      below.push(height - box.y - box.height);
      // A large screen has space for all of the text.
      if (width > 960) expect(await tray(page).locator('.prose').evaluate((text) => text.scrollHeight - text.clientHeight)).toBeLessThanOrEqual(1);
      await tray(page).locator('[data-next]').click();
    }
    expect(Math.min(...above)).toBeGreaterThanOrEqual(23);
    expect(Math.max(...below) - Math.min(...below)).toBeLessThanOrEqual(1);
    // The heights are different, so the middle is that of a usual project.
    const usual = above.toSorted((a, b) => a - b)[6];
    expect(Math.abs(usual - below[0])).toBeLessThan(80);
  });

test('quick clicks in one place go through all projects, because the arrow stays there', async ({ page }) => {
  await openProject(page);
  const all = await page.locator('a[data-slug]').count();
  const { x, y } = await middle(tray(page).locator('[data-next]'));
  const count = tray(page).locator('[data-count]');
  for (let i = 2; i <= all; i++) {
    await page.mouse.click(x, y);
    await expect(count).toHaveText(`${i} of ${all}`);
    // The tray never leaves the screen.
    expect((await tray(page).boundingBox())!.y).toBeGreaterThanOrEqual(0);
  }
});

test('in a window with an odd height, the tray ends on a whole pixel, so its corners stay sharp', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1343 });
  await openProject(page, 'roast-my-run');
  await expect(tray(page)).toHaveCSS('margin-bottom', '251px');
  // The tray is there before the end of its movement.
  await expect.poll(() => tray(page).evaluate((element) => element.getBoundingClientRect().bottom)).toBe(1343 - 251);
});

test('the text in the bar of the project cannot be selected, and the text of the project can', async ({ page }) => {
  await openProject(page, 'dotworkout');
  const selected = (target: string) =>
    tray(page).locator(target).evaluate((element) => getComputedStyle(element).getPropertyValue('-webkit-user-select'));
  expect(await selected('.tray-bar')).toBe('none');
  expect(await selected('.tray-content')).not.toBe('none');
  await tray(page).locator('[data-count]').dblclick();
  expect(await page.evaluate(() => String(getSelection()))).toBe('');
});

test('with the switch of Safari, one tap on an arrow ticks once and goes one project on', async ({ page }) => {
  // Neither browser here has this switch, so they only say that they do. WebKit also says that it has no touch screen.
  await page.addInitScript(() => {
    if (!navigator.maxTouchPoints) Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });
    if (!('switch' in HTMLInputElement.prototype)) Object.defineProperty(HTMLInputElement.prototype, 'switch', { value: false });
  });
  await openProject(page);
  const all = await page.locator('a[data-slug]').count();
  const flips = tray(page).locator('.tray-bar input[switch]');
  await expect(flips).toHaveCount(2);
  await flips.evaluateAll((all) => all.forEach((flip) => flip.addEventListener('change', () => (flip.dataset.flips = String(Number(flip.dataset.flips ?? 0) + 1)))));
  const count = tray(page).locator('[data-count]');
  await expect(count).toHaveText(`1 of ${all}`);
  await tap(page, tray(page).locator('[data-next]'));
  await expect(count).toHaveText(`2 of ${all}`);
  await tap(page, tray(page).locator('[data-next]'));
  await expect(count).toHaveText(`3 of ${all}`);
  await tap(page, tray(page).locator('[data-previous]'));
  await expect(count).toHaveText(`2 of ${all}`);
  expect(await flips.evaluateAll((all) => all.map((flip) => flip.dataset.flips))).toEqual(['1', '2']);
  // For a screen reader and the keyboard, there is only the button.
  await expect(tray(page).getByRole('button', { name: 'Next project' })).toBeVisible();
  await expect(tray(page).getByRole('switch')).toHaveCount(0);
  await expect(tray(page).getByRole('checkbox')).toHaveCount(0);
});

test('on a computer the flag goes on while a project or the gallery opens and closes, and on a phone it waits', async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const { drawArrays } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.drawArrays = function (...values) {
      window.draws = (window.draws ?? 0) + 1;
      return drawArrays.apply(this, values);
    };
  });
  // The test moves the clock, so a slow computer draws as often as a fast one.
  await page.clock.install({ time: 0 });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => window.draws ?? 0)).toBeGreaterThan(0);
  // The gallery needs a clock that runs.
  if (isMobile) await page.clock.pauseAt(60_000);
  /** Tells if the flag moves in the 300 ms after a click. A new size of the page can draw it once more. */
  const moves = async (selector?: string) => {
    const before = await page.evaluate((selector) => {
      const { draws } = window;
      if (selector) document.querySelector<HTMLElement>(selector)!.click();
      return draws!;
    }, selector);
    await page.clock.runFor(300);
    return (await page.evaluate(() => window.draws!)) - before > 5;
  };
  expect(await moves(), 'before').toBe(true);
  expect(await moves('a[data-slug="fluenttasks"]'), 'a project opens').toBe(!isMobile);
  await still(page);
  await page.clock.runFor(600);
  expect(await moves(), 'a project is open').toBe(true);
  if (!isMobile) {
    expect(await moves('dialog.tray .reel-all'), 'the gallery opens').toBe(true);
    await still(page);
    expect(await moves(), 'the gallery is open').toBe(false);
    expect(await moves('dialog.gallery[open] [data-gallery-close]'), 'the gallery closes').toBe(true);
    await still(page);
  }
  expect(await moves('dialog.tray > .tray-inner [data-close]'), 'the project closes').toBe(!isMobile);
  await page.clock.runFor(600);
  expect(await moves(), 'after').toBe(true);
});
