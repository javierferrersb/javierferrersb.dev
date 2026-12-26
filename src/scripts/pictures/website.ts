/**
 * The picture for this website: the site inside the site. A pointer opens a project on the home page, and the
 * picture of that project is the same home page. The view goes into it, until it is the page from the start.
 */
import { write } from '../drawing/letters';
import { type Context, type Picture, POINTER, erase, inDots, ramp, stampOver } from '../drawing/tools';
import { TAU, mix, smooth } from '../math';

const WAVE = 1.45;
const COME = 1.5;
const HOVER = 2.25;
const PRESS = 2.75;
const OPEN = 2.95;
const DIVE = 5.3;
const DIVING = 1.7;
const LOOP = 7.2;

/** The browser window. All places in it are in dots, from its top left corner. */
const WIDTH = 57;
const HEIGHT = 30;
const LEFT = -28;
const TOP = -15;
/** The small window in the tray is this many times smaller, and starts here. */
const SMALLER = 3;
const INNER = { x: 19, y: 7 };
const TRAY = { x: 10, y: 4, width: 37 };
/** The only point that stays where it is while the view goes into the small window. */
const FIXED = {
  x: (SMALLER * INNER.x) / (SMALLER - 1),
  y: (SMALLER * INNER.y) / (SMALLER - 1),
};

const FLAG = { from: 5, to: 12 };
/** The projects: the length of the name and of the description. The year has the same length in all of them. */
const ROWS = [
  [13, 17],
  [10, 20],
  [15, 14],
];
const rowY = (row: number) => 21 + row * 3;

/** The striped flag. `turn` is how far it waved, and after each whole number it looks the same again. */
const flag = (c: Context, turn: number, alpha: number) => {
  for (let y = FLAG.from; y < FLAG.to; y++)
    for (let x = 2; x < WIDTH - 2; x++) {
      const bend = 2.2 * Math.sin((x / 38 - turn) * TAU);
      const stripe = 0.5 + 0.5 * Math.sin(((y * 1.5 + x * 0.55 + bend) / 9 - turn) * TAU);
      const fold = 0.72 + 0.28 * Math.sin((x / 27 - turn) * TAU);
      c.globalAlpha = alpha * smooth(0.25, 0.75, stripe) * fold;
      c.fillRect(x, y, 1, 1);
    }
  c.globalAlpha = alpha;
};

const frame = (c: Context, x: number, y: number, width: number, height: number, line: number) => {
  c.fillRect(x + line, y, width - 2 * line, line);
  c.fillRect(x + line, y + height - line, width - 2 * line, line);
  c.fillRect(x, y + line, line, height - 2 * line);
  c.fillRect(x + width - line, y + line, line, height - 2 * line);
};

/** The home page in its window. `size` is the size of one of its dots, below 1 for the small one, which shows less. */
const home = (c: Context, size: number, turn: number, alpha = 1, hover = 0) => {
  // No line gets thinner than one real dot.
  const line = Math.max(1, 1 / size);
  const detail = smooth(0.5, 0.95, size);
  frame(c, 0, 0, WIDTH, HEIGHT, line);
  flag(c, turn, alpha);

  c.globalAlpha = alpha * detail;
  [3, 5, 7].forEach((x) => c.fillRect(x, 2, 1, 1));
  write(c, 'JAVIER FERRER', 4, 14);
  c.globalAlpha = alpha * (1 - detail);
  c.fillRect(6, 15, 24, line);

  ROWS.forEach(([name, note], row) => {
    c.globalAlpha = alpha * (row ? detail : 1);
    const grown = row ? 0 : hover;
    for (const [x, length] of [[4, name], [23, note], [49, 4]])
      c.fillRect(x, rowY(row) - grown, length, Math.max(1 + 2 * grown, row ? 1 : line));
  });
  c.globalAlpha = 1;
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  c.translate(LEFT, TOP);
  const zoom = SMALLER ** ramp(t, DIVE, DIVING);

  c.save();
  c.translate(FIXED.x, FIXED.y);
  c.scale(zoom, zoom);
  c.translate(-FIXED.x, -FIXED.y);

  const open = ramp(t, OPEN, 0.5);
  const hover = ramp(t, HOVER, 0.15);
  // The page steps back behind the tray.
  home(c, 1, 0.45 * Math.max(0, t - WAVE), 1 - 0.55 * open, hover);

  if (open) {
    c.save();
    c.beginPath();
    c.rect(1, 1, WIDTH - 2, HEIGHT - 2);
    c.clip();
    c.translate(0, Math.round((HEIGHT - TRAY.y) * (1 - open)));
    erase(c, TRAY.x - 1, TRAY.y - 1, TRAY.width + 2, HEIGHT);
    frame(c, TRAY.x, TRAY.y, TRAY.width, HEIGHT + 4, 1);
    c.fillRect(14, 19, 15, 2);
    c.fillRect(14, 23, 29, 1);
    c.fillRect(14, 25, 26, 1);
    c.fillRect(14, 27, 28, 1);
    c.translate(INNER.x, INNER.y);
    c.scale(1 / SMALLER, 1 / SMALLER);
    // Its flag waves once, and rests again when the view arrives.
    home(c, zoom / SMALLER, ramp(t, OPEN + 0.5, DIVE + DIVING - OPEN - 0.5));
    c.restore();
  }
  c.restore();

  if (t < COME || t > OPEN + 0.6) return;
  const come = ramp(t, COME, 0.8);
  // It leaves beside the tray, and not across it.
  const leave = ramp(t, OPEN, 0.5);
  const x = mix(mix(62, 13, come), -14, leave);
  const y = mix(mix(27, 21, come), 25, leave);
  stampOver(c, POINTER, Math.round(x), Math.round(y) + (Math.abs(t - PRESS) < 0.1 ? 1 : 0));
};

export default { draw, still: 4.6, follow: 30 } satisfies Picture;
