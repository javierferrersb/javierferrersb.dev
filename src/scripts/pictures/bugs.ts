/**
 * The picture for LLMs vs. static bug detectors: a page of code with bugs in it. SonarQube scans it from the
 * top to the bottom, and then GPT-4o reads it line by line. What each one catches goes to its bar.
 *
 * The bars at rest are the real result, to scale: 58.75% and 7.5%. The page has 12 bugs, because then
 * 7 and 1 of them are the nearest to that. The bugs themselves are only a drawing.
 *
 * Someone who catches a bug before the models do gets to shoot them, with ChatGPT as a helper.
 */
import { type Context, type Picture, STAR, erase, inDots, ramp, stamp } from '../drawing/tools';
import { Invaders } from '../games/invaders';
import { type Spot, playable } from '../games/playable';
import { clamp } from '../math';

const GPT = 0;
const SONAR = 1;
const RESULTS = [58.75, 7.5];

const SCAN = { start: 2.9, length: 1.8 };
const READ = { start: 5.3, line: 0.6 };
const FLIGHT = 0.5;
const CLOSE = 10.7;
const LOOP = 12.4;

/** The lines of code: the start and the length of each part. */
const CODE = [
  [[0, 6], [8, 12]],
  [[2, 9], [13, 7]],
  [[4, 14]],
  [[4, 5], [11, 10]],
  [[6, 13]],
  [[2, 4], [8, 9]],
  [[0, 5]],
];
/** Each bug: its line, its place in the line, and who finds it. */
const BUGS: [number, number, number?][] = [
  [0, 5, GPT],
  [0, 16],
  [1, 1],
  [1, 11, GPT],
  [2, 5, GPT],
  [2, 15, SONAR],
  [3, 9, GPT],
  [3, 19, GPT],
  [4, 3],
  [4, 13, GPT],
  [5, 7, GPT],
  [5, 18],
];
const PAGE = { left: -29, top: -15, width: 28, height: 31 };
const lineY = (line: number) => -12 + line * 4;
const placeX = (place: number) => PAGE.left + 3 + place;

const BUG = [
  ['#.#', '###', '#.#'],
  ['.#.', '###', '#.#'],
];

const caughtAt = ([line, place, by]: (typeof BUGS)[number]) =>
  by === SONAR
    ? SCAN.start + (SCAN.length * (lineY(line) - PAGE.top)) / PAGE.height
    : by === GPT
      ? READ.start + READ.line * (line + 0.1 + (0.8 * (place + 1)) / 22)
      : Infinity;

/** They walk a little along their line. */
const walkAt = (i: number, t: number) => placeX(BUGS[i][1]) + Math.round(1.3 * Math.sin(t * 1.7 + i * 2.1));

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  // The bars. Beside the page they start empty, and each catch adds its part.
  const aside = ramp(t, 1.6, 0.7) * (1 - ramp(t, CLOSE + 0.2, 0.7));
  const left = -20 + 24 * aside;
  const scale = (40 - 15 * aside) / RESULTS[GPT];
  const barY = [-9, 3];
  const widths = RESULTS.map((result, who) => {
    const catches = BUGS.filter(([, , by]) => by === who).map(caughtAt);
    const found = catches.reduce((sum, at) => sum + ramp(t, at + FLIGHT, 0.25), 0) / catches.length;
    return result * scale * Math.max(1 - ramp(t, 1.5, 0.6), found);
  });
  widths.forEach((width, who) => c.fillRect(left, barY[who], Math.max(1, width), 6));

  const open = ramp(t, 1.9, 0.6) * (1 - ramp(t, CLOSE, 0.5));
  if (!open) return;
  c.save();
  c.beginPath();
  c.rect(PAGE.left - 1, PAGE.top, PAGE.width + 2, PAGE.height * open);
  c.clip();
  c.fillRect(PAGE.left + 1, PAGE.top, PAGE.width - 2, 1);
  c.fillRect(PAGE.left + 1, PAGE.top + PAGE.height - 1, PAGE.width - 2, 1);
  c.fillRect(PAGE.left, PAGE.top + 1, 1, PAGE.height - 2);
  c.fillRect(PAGE.left + PAGE.width - 1, PAGE.top + 1, 1, PAGE.height - 2);
  CODE.forEach((parts, line) => parts.forEach(([start, length]) => c.fillRect(placeX(start), lineY(line), length, 1)));

  BUGS.forEach((bug, i) => {
    if (t >= caughtAt(bug)) return;
    // They move their legs.
    const x = walkAt(i, t);
    const y = lineY(bug[0]) - 1;
    erase(c, x - 1, y, 5, 3);
    stamp(c, BUG[Math.floor(t * 5 + i) % 2], x, y);
  });
  c.restore();

  const scan = (t - SCAN.start) / SCAN.length;
  if (scan > 0 && scan < 1) {
    const y = Math.round(PAGE.top + PAGE.height * scan);
    erase(c, PAGE.left - 1, y - 1, PAGE.width + 2, 3);
    c.fillRect(PAGE.left - 1, y, PAGE.width + 2, 1);
  }

  const read = (t - READ.start) / READ.line;
  if (read > 0 && read < CODE.length) {
    const line = Math.floor(read);
    // It goes along the line, and then quickly to the start of the next one.
    const along = clamp((read - line - 0.1) / 0.8);
    const x = Math.round(placeX(-2) + 22 * along);
    const y = lineY(line) - 2;
    // It leaves the border of the page alone.
    erase(c, x - 1, y, 7, 5);
    stamp(c, STAR, x, y);
  }

  BUGS.forEach((bug) => {
    const [line, place, by] = bug;
    const k = (t - caughtAt(bug)) / FLIGHT;
    if (by === undefined || k < 0 || k >= 1) return;
    const go = ramp(k, 0, 1);
    const from = { x: placeX(place), y: lineY(line) - 1 };
    const to = { x: left + widths[by], y: barY[by] + 1.5 };
    const x = Math.round(from.x + (to.x - from.x) * go);
    const y = Math.round(from.y + (to.y - from.y) * go - 4 * Math.sin(Math.PI * go));
    erase(c, x - 1, y - 1, 5, 5);
    stamp(c, BUG[0], x, y);
  });
};

export default playable({ draw, still: 7.6 }, {
  spots(time) {
    const t = time % LOOP;
    if (t < 2.5 || t > CLOSE) return [];
    return BUGS.flatMap((bug, i) => (t < caughtAt(bug) ? [[walkAt(i, t) + 1.5, lineY(bug[0]) + 0.5, 3.2] as Spot] : []));
  },
  start: (now) => new Invaders(now),
  steers: true,
}) satisfies Picture;
