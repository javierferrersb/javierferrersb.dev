/**
 * The picture of the season colors. A handle goes through the year, and stops in each season. The three phones above it
 * change together: the wallpaper of the first one, and the shade of everything that has the color of the season.
 */
import { type Context, type Picture, inDots, ramp, stamp } from '../drawing/tools';
import { mix } from '../math';

const START = 1.45;
const STEP = 1.9;
const MOVE = 0.9;
const LOOP = 8.7;

/** All places are in dots, from the top left corner. */
const LEFT = -32;
const TOP = -16;
const WIDTH = 63;
const PHONE = { w: 17, h: 26, next: 23 };
const STRIP = 28;
const JANUARY = 4;

/** What the wallpaper shows, and how strong the color is, from winter to autumn. */
const SEASONS = [
  {
    shade: 0.4,
    art: ['....#.#....', '.#...#...#.', '..#..#..#..', '...#.#.#...', '#...###...#', '.#########.', '#...###...#', '...#.#.#...', '..#..#..#..', '.#...#...#.', '....#.#....'],
  },
  {
    shade: 0.62,
    art: ['....###....', '...#####...', '...#####...', '.##.###.##.', '####...####', '####.#.####', '####...####', '.##.###.##.', '...#####...', '...#####...', '....###....'],
  },
  {
    shade: 1,
    art: ['.....#.....', '.#...#...#.', '..#.....#..', '....###....', '...#####...', '##.#####.##', '...#####...', '....###....', '..#.....#..', '.#...#...#.', '.....#.....'],
  },
  {
    shade: 0.8,
    art: ['.......####', '....#######', '...####.##.', '..####.###.', '.####.####.', '.###.#####.', '.##.#####..', '.#.#####...', '..####.....', '.#.........', '#..........'],
  },
];
/** The shades once more around, so that the end of the year meets its start. */
const shadeOf = (year: number) => {
  const season = Math.floor(year);
  return mix(SEASONS[season % 4].shade, SEASONS[(season + 1) % 4].shade, year - season);
};

/** Draws in a phone, with 0, 0 at its corner. */
const phone = (c: Context, place: number, screen: () => void) => {
  const { w, h } = PHONE;
  c.save();
  c.translate(place * PHONE.next, 0);
  c.fillRect(2, 0, w - 4, 1);
  c.fillRect(2, h - 1, w - 4, 1);
  for (const x of [0, w - 1]) c.fillRect(x, 2, 1, h - 4);
  for (const x of [1, w - 2]) for (const y of [1, h - 2]) c.fillRect(x, y, 1, 1);
  screen();
  c.restore();
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  c.translate(LEFT, TOP);

  /** 0 in winter, 1 in spring, and 4 in the next winter. */
  const year = [0, 1, 2, 3].reduce((sum, i) => sum + ramp(t, START + i * STEP, MOVE), 0);
  const shade = shadeOf(year);
  const inShade = (alpha: number, boxes: number[][]) => {
    c.globalAlpha = alpha;
    for (const [x, y, w, h] of boxes) c.fillRect(x, y, w, h);
    c.globalAlpha = 1;
  };

  phone(c, 0, () => {
    // The old wallpaper gets small, and the new one grows in its place.
    const season = Math.round(year);
    const size = 1 - 2 * Math.abs(year - season);
    c.save();
    c.translate(8.5, 8.5);
    c.scale(size, size);
    stamp(c, SEASONS[season % 4].art, -5.5, -5.5);
    c.restore();
    inShade(shade, [[2, 17, 3, 3], [7, 17, 3, 3], [12, 17, 3, 3]]);
    inShade(0.3, [[2, 22, 13, 1]]);
  });
  // A chat
  phone(c, 1, () => {
    inShade(1, [[2, 3, 2, 2], [5, 3, 6, 1]]);
    inShade(0.3, [[2, 7, 8, 2], [2, 15, 6, 2], [2, 22, 10, 1]]);
    inShade(shade, [[6, 10, 9, 4], [8, 18, 7, 2], [13, 22, 2, 1]]);
  });
  // A calculator
  phone(c, 2, () => {
    inShade(1, [[9, 3, 1, 2], [11, 3, 1, 2], [13, 3, 1, 2]]);
    for (const y of [7, 11, 15, 19]) {
      inShade(0.3, [[2, y, 3, 3], [7, y, 3, 3]]);
      inShade(shade, [[12, y, 3, 3]]);
    }
  });

  // The year, and the handle with an empty line at each side. In December, it comes back in at the start.
  const handle = Math.round(JANUARY + (year * WIDTH) / 4) % WIDTH;
  for (let x = 0; x < WIDTH; x++) {
    if (Math.abs(x - handle) < 2) continue;
    inShade(shadeOf((((x - JANUARY) * 4) / WIDTH + 4) % 4), [[x, STRIP, 1, 3]]);
  }
  c.fillRect(handle, STRIP - 1, 1, 5);
};

export default { draw, still: START + STEP + MOVE + 0.5, follow: 25 } satisfies Picture;
