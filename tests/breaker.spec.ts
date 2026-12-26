import { Breaker } from '../src/scripts/games/breaker';
import { DOT, fakeCanvas } from './canvas';
import { expect, test } from './page';

/** Plays without a screen, always below the lowest ball or never moving, and tells how the game goes. */
const play = (follow: boolean, seconds: number, chance = 0.5) => {
  const random = Math.random;
  Math.random = () => chance;
  const context = fakeCanvas({ rows: 42 });
  const game = new Breaker(0, 0);
  const inside = game as unknown as { balls: { x: number; y: number; dy: number }[]; level: number; points: number; spare: number; caught?: { power: string } };
  const powers = new Set<string>();
  let most = 0;
  let out = false;
  for (let t = 0; t < seconds && game.playing; t += 1 / 60) {
    game.draw(context, t, DOT);
    const { balls, caught } = inside;
    if (caught) powers.add(caught.power);
    most = Math.max(most, balls.length);
    out ||= balls.some(({ x, y }) => Math.abs(x) > 33 || y < -21);
    const low = balls.filter(({ dy }) => dy > 0).sort((a, b) => b.y - a.y)[0];
    // A little beside the middle, or the ball only goes up and down.
    if (follow && low) game.move(low.x + 3 * Math.sin(t * 2));
  }
  Math.random = random;
  return { playing: game.playing, level: inside.level, points: inside.points, spare: inside.spare, powers, most, out };
};

test('the brick breaker: someone who gets every ball finds the page, and the next 404 comes', () => {
  const { level, out, powers } = play(true, 180);
  expect(level).toBeGreaterThan(0);
  expect(out).toBe(false);
  expect(powers.size).toBeGreaterThan(0);
});

test('the brick breaker: without anyone, the three balls run out and the game ends', () => {
  const { playing, spare, level } = play(false, 120);
  expect({ playing, spare, level }).toEqual({ playing: false, spare: 0, level: 0 });
});

for (const [i, power] of ['WIDE', 'MULTI', 'FIRE', 'LASER', 'SLOW', 'LIFE'].entries())
  test(`the brick breaker: ${power} does its work`, () => {
    const { powers, most, spare, out } = play(true, 60, (i + 0.5) / 6);
    expect([...powers]).toEqual([power]);
    expect(out).toBe(false);
    if (power === 'MULTI') expect(most).toBeGreaterThan(1);
    else expect(most).toBe(1);
    if (power === 'LIFE') expect(spare).toBeGreaterThan(2);
  });

test('a tap on the 404 starts the game, in view, and the score stays for the next visit', async ({ page }) => {
  await page.goto('/nothing-here/');
  const canvas = page.locator('.lost');
  await page.waitForTimeout(600);
  const { width } = (await canvas.boundingBox())!;
  /** The paddle: the lower two lines of dots, in the middle. */
  const paddle = () =>
    canvas.evaluate((node: HTMLCanvasElement) => {
      const cell = Math.min(node.clientHeight / 35, node.clientWidth / 66);
      const scale = node.width / node.clientWidth;
      const [w, h] = [8 * cell * scale, 4 * cell * scale].map(Math.round);
      const { data } = node.getContext('2d')!.getImageData(Math.round(node.width / 2 - w / 2), node.height - h, w, h);
      return data.filter((value, i) => i % 4 === 3 && value > 200).length / (w * h);
    });
  expect(await paddle()).toBeLessThan(0.05);
  await canvas.click({ position: { x: width / 2, y: 90 } });
  await expect.poll(paddle).toBeGreaterThan(0.15);
  await expect(canvas).toBeInViewport({ ratio: 0.99 });
  // Nobody plays, so it ends by itself.
  await expect.poll(() => page.evaluate(() => Number(localStorage.getItem('404-best'))), { timeout: 25_000 }).toBeGreaterThan(0);
});

test('the game on the 404 has room for the score, except on a phone on its side', async ({ page }, { project }) => {
  test.skip(project.name.includes('sideways'));
  await page.goto('/nothing-here/');
  const { width, height } = (await page.locator('.lost').boundingBox())!;
  // The score needs 40 lines of dots, and a picture is at least 66 dots wide.
  expect(height / Math.min(height / 35, width / 66)).toBeGreaterThan(40);
});

test('without motion, the 404 is only a picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/nothing-here/');
  const canvas = page.locator('.lost');
  const shot = () => canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL());
  await page.waitForTimeout(600);
  const before = await shot();
  await canvas.click();
  await page.waitForTimeout(800);
  expect(await shot()).toBe(before);
});
