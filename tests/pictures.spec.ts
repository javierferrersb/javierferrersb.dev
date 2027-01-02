import { expect, test } from '@playwright/test';
import common from '../src/scripts/pictures/common';
import capture from '../src/scripts/pictures/capture';
import ranking from '../src/scripts/pictures/ranking';
import route from '../src/scripts/pictures/route';
import seasons from '../src/scripts/pictures/seasons';
import type { Picture } from '../src/scripts/drawing/tools';
import watch from '../src/scripts/pictures/watch';
import website from '../src/scripts/pictures/website';
import { middle, rowsOf } from '../src/scripts/drawing/letters';
import { DOT, fakeCanvas } from './canvas';

/** Draws the Hércules picture at one moment, and tells where the racket and the ball are. */
const serveAt = (t: number) => {
  let view = [0, 0];
  let racket = { x: 0, y: 0, angle: 0, face: 1, length: 1 };
  let ball = [0, 0];
  let found = false;
  let first = true;
  const calls: Record<string, (...args: number[]) => void> = {
    translate: (x, y) => {
      if (first) view = [x, y];
      else if (!found) racket = { x, y, angle: 0, face: 1, length: 1 };
      first = false;
    },
    rotate: (angle) => void (found || (racket.angle = angle)),
    scale: (face, length) => void (found || (racket = { ...racket, face, length })),
    ellipse: () => void (found = true),
    // The ball is the last circle.
    arc: (x, y) => void (ball = [x - 0.5, y]),
  };
  ranking.draw(fakeCanvas({ calls }), t, DOT);
  const { x, y, angle, face, length } = racket;
  const along = (far: number) => [x + far * length * Math.sin(angle), y - far * length * Math.cos(angle)];
  const [strings, tip] = [along(19), along(27.6)];
  return { t, x, y, angle, face, ball, top: tip[1] + view[1], gap: Math.hypot(ball[0] - strings[0], ball[1] - strings[1]) };
};

test('the racket serves like a player', () => {
  const swing = Array.from({ length: 101 }, (_, i) => serveAt(1.5 + i / 100));
  const hit = swing.reduce((a, b) => (b.gap < a.gap ? b : a));
  const before = swing.filter(({ t }) => t < hit.t);

  // The arm moves too: the racket does not only turn around one place.
  expect(Math.max(...swing.map(({ y }) => y)) - Math.min(...swing.map(({ y }) => y))).toBeGreaterThan(5);
  // First it drops behind the shoulder, below the hand.
  expect(Math.min(...before.map(({ angle }) => angle))).toBeLessThan(-Math.PI / 2);
  // The strings, and not the frame, meet the ball: their face turns away from us.
  expect(hit.face).toBeLessThan(0.6);
  expect(hit.ball[0]).toBeGreaterThan(hit.x);
  // The picture is 33 dots high.
  for (const { t, top } of swing) expect(top, `at ${t}`).toBeGreaterThan(-18);
});

/** Draws the Roast My Run picture at one moment. Gives its full circles, its lines, and if there is a tongue. */
const roastAt = (t: number) => {
  const circles: { x: number; y: number }[] = [];
  const lines: [number, number][][] = [];
  let tongue = false;
  const calls: Record<string, (...args: number[]) => void> = {
    beginPath: () => void lines.push([]),
    lineTo: (x, y) => void lines.at(-1)!.push([x, y]),
    // The border and the ring have other sizes.
    arc: (x, y, r) => void (r === 3.1 && circles.push({ x, y })),
    ellipse: () => void (tongue = true),
  };
  route.draw(fakeCanvas({ calls }), t, DOT);
  return { circles, lines: lines.filter(({ length }) => length), tongue };
};

test('the route becomes a coach who laughs', () => {
  // One dot runs the whole route, from its start to its end.
  const [whole] = roastAt(0).lines;
  expect(roastAt(0).circles).toEqual([{ x: whole[0][0], y: whole[0][1] }]);
  expect(roastAt(3.9).circles).toEqual([{ x: whole.at(-1)![0], y: whole.at(-1)![1] }]);

  // Then the two ends are eyes at the same height, over a mouth that is a flat line.
  const calm = roastAt(4.75);
  expect(calm.circles).toHaveLength(2);
  expect(calm.circles[0].y).toBe(calm.circles[1].y);
  expect(calm.circles[0].x).toBe(-calm.circles[1].x);
  const heights = (points: [number, number][]) => points.map(([, y]) => y);
  const [flat] = calm.lines;
  expect(Math.max(...heights(flat)) - Math.min(...heights(flat))).toBeLessThan(0.01);
  expect(calm.circles[0].y).toBeLessThan(flat[0][1] - 10);
  expect(calm.tongue).toBe(false);
  // It blinks once before it laughs.
  expect(roastAt(4.9).circles).toHaveLength(0);
  expect(roastAt(5.05).circles).toHaveLength(2);

  // The mouth opens, also in the still picture for people who do not want motion.
  for (const t of [5.6, route.still, 6.8]) {
    const { circles, lines, tongue } = roastAt(t);
    const [mouth, ...eyes] = lines;
    expect(tongue).toBe(true);
    expect(circles).toHaveLength(0);
    expect(eyes.filter(({ length }) => length === 3)).toHaveLength(2);
    expect(Math.max(...heights(mouth)) - Math.min(...heights(mouth))).toBeGreaterThan(9);
  }
  // The picture is 33 dots high.
  const farthest = Array.from({ length: 88 }, (_, i) => Math.max(...roastAt(i / 10).lines.flatMap(heights).map(Math.abs)));
  expect(Math.max(...farthest)).toBeLessThan(16);
});

/**
 * Draws the Dot Workout picture at one moment. Gives the bars of the workout, and the dots of the logo beside the
 * watch. The watch is in the middle, at 0.
 */
const workoutAt = (t: number) => {
  const bars: { x: number; tall: number; solid: boolean }[] = [];
  const logo: string[] = [];
  let alpha = 1;
  const context = fakeCanvas({
    calls: {
      fillRect: (x: number, y: number, wide: number, tall: number) => {
        if (wide === 3 && tall > 5) bars.push({ x, tall, solid: alpha === 1 });
        if (wide === 1 && tall === 1 && x < -20) logo.push(`${x} ${y}`);
      },
    },
    set: (name, value) => {
      if (name === 'globalAlpha') alpha = value;
    },
  });
  watch.draw(context, t, DOT);
  return { bars, logo };
};

const ROUND = 8.7;

test('Claude and ChatGPT take turns to make the workout', () => {
  const claude = workoutAt(2.7).logo;
  const chatgpt = workoutAt(2.7 + ROUND).logo;
  expect(claude.length).toBeGreaterThan(100);
  expect(chatgpt.length).toBeGreaterThan(100);
  expect(chatgpt).not.toEqual(claude);
  expect(workoutAt(2.7 + 2 * ROUND).logo).toEqual(claude);
  // The logo is there while it throws the bars, and then it goes away.
  expect(workoutAt(3.2).logo).toEqual(claude);
  expect(workoutAt(3.9).logo).toHaveLength(0);
});

test('the workout flies out of the logo and into the watch', () => {
  for (const round of [0, ROUND]) {
    const barsAt = (t: number) => workoutAt(t + round).bars;
    // First there is only the message, and then the logo that thinks.
    expect(barsAt(1.3)).toHaveLength(0);
    expect(barsAt(2.7)).toHaveLength(0);
    // The first bar starts at the logo.
    const [first, ...more] = barsAt(2.85);
    expect(more).toHaveLength(0);
    expect(first.x).toBeLessThan(-30);
    // They all land on the screen.
    const landed = barsAt(3.86);
    expect(landed).toHaveLength(5);
    for (const { x } of landed) expect(Math.abs(x + 1.5)).toBeLessThan(12);
    // Then they get full, one after the other. A bar counts once more than 5 dots of it are full.
    const full = [4.1, 4.65, 5.1, 5.55, 6, 6.42].map((t) => barsAt(t).filter(({ solid }) => solid).length);
    expect(full).toEqual([0, 1, 2, 3, 4, 5]);
    // The end meets the start.
    expect(barsAt(ROUND - 0.01)).toHaveLength(0);
  }
});

/** Everything that a picture draws at one moment, as text. */
const inkOf = (picture: Picture, t: number) => {
  const calls: string[] = [];
  const short = (value: unknown) => (typeof value === 'number' ? Math.round(value * 100) / 100 + 0 : value);
  const context = fakeCanvas({
    other: (name, values) => calls.push(`${name} ${values.map(short)}`),
    set: (name, value) => calls.push(`${name} = ${short(value)}`),
  });
  picture.draw(context, t, DOT);
  return calls.join('\n');
};

/** With the moments when the picture is at rest again: at the end of its loop, and in the next round. */
const RESTS: [string, Picture, number[]][] = [
  ['Cornershot', capture, [8.6, 9.4]],
  ['Roast My Run', route, [8.75, 9.5]],
  ['the season colors', seasons, [8.6, 9.4]],
  ['the government website', common, [8.6, 9.4]],
  ['Dot Workout', watch, [8.65, 9.4]],
  // At its end, this one shows the same page in another way: the small window, as large as the first one.
  ['this website', website, [7.9]],
];
for (const [name, picture, rests] of RESTS)
  test(`the picture of ${name} starts at rest, and comes back to that`, () => {
    const start = inkOf(picture, 0);
    for (const t of [0.4, 0.8, 1.2, 1.38, ...rests]) expect(inkOf(picture, t)).toBe(start);
    expect(inkOf(picture, 2.2)).not.toBe(start);
  });

/** Draws the Cornershot picture at one moment. Gives the frames of its photos: the one in the window, and then the capture. */
const photosAt = (t: number) => {
  const frames: { left: number; top: number; width: number }[] = [];
  let clip = 0;
  const calls: Record<string, (...args: number[]) => void> = {
    // The frame of a photo comes right after its clip.
    clip: () => void (clip = 1),
    fillRect: (x, y, width, height) => {
      if (height === 1 && width > 8 && clip) frames.push({ left: x - 1, top: y, width: width + 2 });
      if (height === 1) clip = 0;
    },
  };
  capture.draw(fakeCanvas({ calls }), t, DOT);
  return frames;
};

test('the capture of Cornershot floats in the corner, opens large, and leaves', () => {
  const [home, ...none] = photosAt(0);
  expect(none).toHaveLength(0);
  const captured = (t: number) => photosAt(t).at(-1)!;
  // It starts where the photo is, and gets small in the corner on the right.
  expect(captured(3.05)).toEqual(home);
  const corner = captured(3.9);
  expect(corner.width).toBeLessThan(home.width * 0.6);
  expect(corner.left).toBeGreaterThan(home.left + home.width);
  expect(corner.top).toBeGreaterThan(home.top + 10);
  // A click makes it large, also in the still picture for people who do not want motion.
  expect(captured(capture.still).width).toBeGreaterThan(home.width * 1.6);
  // It goes back to the corner, and then only the photo in the window is left.
  expect(captured(7.88)).toEqual(corner);
  expect(photosAt(8.4)).toEqual([home]);
});

test('the handle of the season colors stops in each season, and the phones change with it', () => {
  const at = (t: number) => {
    let handle = 0;
    const shades = new Set<number>();
    let alpha = 1;
    const calls: Record<string, (...args: number[]) => void> = {
      fillRect: (x, _, width, height) => {
        if (width === 1 && height === 5) handle = x;
        // The large message in the chat, and the last keys of the calculator
        if ((width === 9 && height === 4) || (x === 12 && height === 3 && width === 3)) shades.add(alpha);
      },
    };
    seasons.draw(fakeCanvas({ calls, set: (name, value) => void (name === 'globalAlpha' && (alpha = value as number)) }), t, DOT);
    // Everything with the color of the season has the same shade.
    expect(shades.size).toBe(1);
    return { handle, shade: [...shades][0] };
  };
  const stops = [0, 2.6, 4.5, 6.4].map(at);
  for (let i = 1; i < 4; i++) expect(stops[i].handle).toBeGreaterThan(stops[i - 1].handle + 10);
  expect(new Set(stops.map(({ shade }) => shade)).size).toBe(4);
  // After December comes January.
  expect(at(8.4)).toEqual(stops[0]);
});

test('the three government websites join into one page, and the coat of arms comes up in it', () => {
  const at = (t: number) => {
    const lines = new Set<string>();
    let dots = 0;
    const fillRect = (x: number, y: number, width: number, height: number) => {
      // Only the top and the bottom of a website are this long and thin.
      if (height === 1 && width > 15) lines.add([x, y, width].map(Math.round).join());
      if (height === 1 && width === 1) dots += 1;
    };
    common.draw(fakeCanvas({ calls: { fillRect } }), t, DOT);
    return { sites: lines.size / 2, dots };
  };
  expect(at(0)).toEqual({ sites: 3, dots: 0 });
  expect(at(common.still).sites).toBe(1);
  expect(at(common.still).dots).toBeGreaterThan(150);
  expect(at(8.4)).toEqual(at(0));
});

/** Draws the picture of this website at one moment. Gives the browser windows in it, in dots, and if it writes a name. */
const windowsAt = (t: number) => {
  let view = { x: 0, y: 0, scale: 1 };
  const before: (typeof view)[] = [];
  const all: { left: number; top: number; width: number }[] = [];
  let name = false;
  const calls: Record<string, (...args: number[]) => void> = {
    save: () => void before.push(view),
    restore: () => void (view = before.pop()!),
    setTransform: () => void (view = { x: 0, y: 0, scale: 1 }),
    translate: (x, y) => void (view = { ...view, x: view.x + x * view.scale, y: view.y + y * view.scale }),
    scale: (by) => void (view = { ...view, scale: view.scale * by }),
    fillRect: (x, y, width, height) => {
      // The top line of a window, which leaves out the two corners.
      if (y === 0 && x > 0 && width > 50) all.push({ left: view.x, top: view.y, width: (width + 2 * height) * view.scale });
      if (x === 6 && y === 14 && width === 1 && view.scale === 1) name = true;
    },
  };
  website.draw(fakeCanvas({ calls }), t, DOT);
  return { all, name };
};

test('this website shows itself, and the view goes into the small window until it is the large one', () => {
  const [large, ...more] = windowsAt(0).all;
  expect(more).toHaveLength(0);
  expect(windowsAt(0).name).toBe(true);
  expect(large.width).toBe(57);

  // The project is open, also in the still picture for people who do not want motion: a window in the window.
  const [outer, inner] = windowsAt(website.still).all;
  expect(outer).toEqual(large);
  expect(inner.width).toBeCloseTo(large.width / 3, 5);
  expect(inner.left).toBeGreaterThan(outer.left + 10);

  // The small one only grows, and ends exactly where the large one was.
  const widths = Array.from({ length: 30 }, (_, i) => windowsAt(5.2 + i / 15).all[1].width);
  widths.forEach((width, i) => i && expect(width).toBeGreaterThanOrEqual(widths[i - 1]));
  const [, last] = windowsAt(7.15).all;
  for (const side of ['left', 'top', 'width'] as const) expect(last[side], side).toBeCloseTo(large[side], 5);
});

// Between a phone and a wide screen, the picture has more room than its 33 dots need.
for (const start of ['/', '/projects/dotworkout/'])
  test(`one mark of a letter is one dot, also in a large picture, from ${start}`, async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(start);
    if (start === '/') await page.locator('a[href="/projects/dotworkout/"]').first().click();
    const figure = page.locator('.figure:visible').first();
    // The still picture has the time on the watch, 13 dots to the right of the middle.
    const word = '10:09';
    const time = () =>
      figure.evaluate(
        (canvas: HTMLCanvasElement, { cols, rows, left, top }) => {
          const { clientWidth: width, clientHeight: height } = canvas;
          const cell = Math.min(height / 35, width / 66);
          const scale = canvas.width / width;
          const edge = (size: number) => (size - Math.floor(size / cell + 0.001) * cell) / 2 + Math.floor(Math.floor(size / cell + 0.001) / 2) * cell;
          const c = canvas.getContext('2d')!;
          return Array.from({ length: rows }, (_, j) =>
            Array.from({ length: cols }, (_, i) => {
              const size = Math.round(cell * scale);
              const [x, y] = [edge(width) + (left + i) * cell, edge(height) + (top + j) * cell];
              const { data } = c.getImageData(Math.round(x * scale), Math.round(y * scale), size, size);
              return data.filter((value, k) => k % 4 === 3 && value > 128).length / (size * size) > 0.2 ? '#' : '.';
            }).join(''),
          );
        },
        // With one empty dot on each side.
        { cols: rowsOf(word)[0].length + 2, rows: 7, left: 13 + middle(word) - 1, top: -3 },
      );
    const empty = '.'.repeat(rowsOf(word)[0].length + 2);
    await expect.poll(time).toEqual([empty, ...rowsOf(word).map((row) => `.${row}.`), empty]);
  });
