import type { Page } from '@playwright/test';
import { catchIt, drag, expect, openProject, test, tray } from './page';

/** Where a place in a dot picture is on the screen. The same units as in `drawing/tools.ts`, and the same grid as in `figure.ts`. */
async function places(page: Page) {
  const box = (await tray(page).locator('.figure').boundingBox())!;
  const cell = Math.min(box.height / 35, box.width / 66);
  const [cols, rows] = [box.width, box.height].map((size) => Math.floor(size / cell + 0.001));
  const at = (x: number, y: number) => ({
    x: box.x + (box.width - cols * cell) / 2 + (Math.floor(cols / 2) + x) * cell,
    y: box.y + (box.height - rows * cell) / 2 + (Math.floor(rows / 2) + y) * cell,
  });
  /** Tells for each place if there is a large dot. */
  const filled = (...spots: [number, number][]) =>
    tray(page)
      .locator('.figure')
      .evaluate(
        (canvas: HTMLCanvasElement, points) => {
          const scale = canvas.width / canvas.clientWidth;
          const size = Math.round(points.cell * scale);
          return points.spots.map(({ x, y }) => {
            const { data } = canvas.getContext('2d')!.getImageData((x - points.left) * scale, (y - points.top) * scale, size, size);
            let sum = 0;
            for (let i = 3; i < data.length; i += 4) sum += data[i];
            return sum / (size * size * 255) > 0.3;
          });
        },
        { spots: spots.map(([x, y]) => at(x, y)), cell, left: box.x, top: box.y },
      );
  return { at, filled };
}

const CIRCLES: [number, number][] = [0, 1, 2, 3].map((row) => [-17, -12 + 8 * row]);

test('taps tick the tasks, and the last one starts a new list', async ({ page }) => {
  await openProject(page, 'fluenttasks');
  const { at, filled } = await places(page);
  for (const [i, circle] of CIRCLES.entries()) {
    const { x, y } = at(circle[0] + 0.5, circle[1] + 0.5);
    await page.touchscreen.tap(x, y);
    if (i < 3) await expect.poll(() => filled(...CIRCLES)).toEqual(CIRCLES.map((_, k) => k <= i));
  }
  // The burst, and then empty circles again.
  await page.waitForTimeout(2900);
  expect(await filled(...CIRCLES)).toEqual([false, false, false, false]);
  await expect(tray(page)).toBeVisible();
});

/** A pull that ends 10.5 units away, at 60 degrees. */
const PULL = { x: -5.25, y: 9.1 };
/** Three dots of "+3", too far from each other for the ball to be on all of them. */
const SCORE: [number, number][] = [[6, -11], [10, -13], [10, -9]];

for (const hand of ['finger', 'mouse'] as const) {
  test(`a ${hand} can shoot the ball`, async ({ page, browserName }) => {
    test.skip(hand === 'finger' && browserName !== 'chromium', 'Only Chrome can move a finger');
    await openProject(page, 'basketball-shots');
    const { at, filled } = await places(page);
    const big = at(3, 3);
    await page.touchscreen.tap(big.x, big.y);
    await page.waitForTimeout(700);
    const from = at(-15, 0);
    const to = at(-15 + PULL.x, PULL.y);
    if (hand === 'finger') await drag(page, from, { x: to.x - from.x, y: to.y - from.y });
    else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 8 });
      await page.waitForTimeout(60);
      await page.mouse.up();
    }
    await expect.poll(() => filled(...SCORE), { intervals: [50], timeout: 4000 }).toEqual([true, true, true]);
    await expect(tray(page)).toBeVisible();
    expect(await tray(page).evaluate((node) => getComputedStyle(node).translate)).toMatch(/^(none|0px)$/);
  });
}

/** Dots of the large word PLAY!, one in each letter. */
const PLAY: [number, number][] = [[-21, -10], [-13, -10], [-5, -7], [5, -6], [11, -12]];
/** Two dots of the points, when they are 3. */
const POINTS: [number, number][] = [[-9, 12], [-11, 15]];
/** Two dots of the B in BEST, while the best score has one digit. */
const BEST: [number, number][] = [[9, 11], [9, 14]];

test('the ball game invites, counts the points, and keeps the best score', async ({ page }) => {
  const shoot = async (x: number, y: number) => {
    const [from, to] = [at(-15, 0), at(-15 + x, y)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.waitForTimeout(60);
    await page.mouse.up();
  };
  await openProject(page, 'basketball-shots');
  let { at, filled } = await places(page);
  const start = async () => {
    const big = at(3, 3);
    await page.touchscreen.tap(big.x, big.y);
  };

  await start();
  await expect.poll(() => filled(...PLAY), { intervals: [50] }).toEqual(PLAY.map(() => true));
  await expect.poll(() => filled(...PLAY), { intervals: [50] }).toEqual(PLAY.map(() => false));
  const [none, points, best] = [[false, false, false, false], [true, true, false, false], [false, false, true, true]];
  const score = () => filled(...POINTS, ...BEST);
  expect(await score()).toEqual(none);

  // The points come with the first basket.
  await shoot(PULL.x, PULL.y);
  await expect.poll(score, { intervals: [50] }).toEqual(points);
  // The new ball needs a moment. Then a short shot misses: the points go, and the best score comes.
  await page.waitForTimeout(3000);
  expect(await score()).toEqual(points);
  await shoot(-3, 4);
  await expect.poll(score, { intervals: [50] }).toEqual(best);

  // The next visit starts empty, and the first miss shows the best score from before.
  await openProject(page, 'basketball-shots');
  ({ at, filled } = await places(page));
  await start();
  await page.waitForTimeout(700);
  expect(await score()).toEqual(none);
  await shoot(-3, 4);
  await expect.poll(score, { intervals: [50] }).toEqual(best);
});

test('a pull that ends outside the panel does not close it', async ({ page }) => {
  await openProject(page, 'basketball-shots');
  const { at } = await places(page);
  const big = at(3, 3);
  await page.touchscreen.tap(big.x, big.y);
  await page.waitForTimeout(700);
  const from = at(-15, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(2, from.y + 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(tray(page)).toBeVisible();
});

test('a pull on the large ball still closes the project', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome can move a finger');
  await openProject(page, 'basketball-shots');
  const { at } = await places(page);
  await drag(page, at(3, 3), { y: 150 });
  await expect(tray(page)).toBeHidden();
});

for (const [column, right] of [[-16, true], [16, false]] as const) {
  test(`the quiz counts ${right ? 'five right answers' : 'five wrong answers'}`, async ({ page }) => {
    // Without chance, the first answer is always the right one.
    await page.addInitScript(() => (Math.random = () => 0.5));
    // The quiz moves on with the frames, and WebKit on a busy computer draws few of them, or none for seconds. So the test holds
    // the clock, and gives the quiz its frames itself. 50 is the longest step that a picture takes in one frame.
    await page.clock.install();
    await openProject(page, 'trivia');
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 60_000);
    const pass = async (time: number) => {
      for (let passed = 0; passed < time; passed += 50) await page.clock.fastForward(50);
    };
    const { at, filled } = await places(page);
    const start = at(0, 0);
    await page.touchscreen.tap(start.x, start.y);
    await pass(800);
    for (let i = 0; i < 5; i++) {
      const { x, y } = at(column, 2);
      // The dot of the question gets wide when it has its answer.
      expect(await filled([-10 + i * 4, 16])).toEqual([false]);
      await page.touchscreen.tap(x, y);
      await pass(300);
      expect(await filled([-10 + i * 4, 16])).toEqual([true]);
      // The answer closes, and then the next question opens, or the score. A wrong answer stays longer.
      await pass(right ? 1500 : 2300);
    }
    // The large 5 has a hole where the large 0 has none.
    expect(await filled([-13, -6], [-7, -3])).toEqual([true, !right]);
    await expect(tray(page)).toBeVisible();
  });
}

/** Four dots at the top left: the first three are part of a 0, and the last one is its hole. */
const ZERO: [number, number][] = [[-31, -16], [-31, -12], [-29, -12], [-30, -14]];
/** Two dots of the speaker, one of the first note, and the empty corner above the speaker. */
const BEATS: [number, number][] = [[20, -2], [23, -1], [-29, 10], [20, -4]];
/** The Y of YOU. */
const YOU: [number, number][] = [[-31, -16], [-29, -16], [-30, -12], [-31, -12]];

for (const [slug, dots] of [['hercules', YOU], ['clientvision', ZERO], ['slack-to-spotify', BEATS], ['llm-bug-detection', ZERO], ['freshquet', ZERO], ['quizify', ZERO]] as const)
  test(`on the page, the hidden game of ${slug} starts`, async ({ page }) => {
    await openProject(page, slug);
    const { filled } = await places(page);
    const there = () => filled(...dots);
    expect(await there()).not.toEqual([true, true, true, false]);
    await catchIt(page);
    // Some games show words first, or a ball that spins.
    await expect.poll(there, { intervals: [50], timeout: 6000 }).toEqual([true, true, true, false]);
    await expect(tray(page)).toBeVisible();
  });
