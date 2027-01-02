/**
 * The picture of the government website. Three websites lie around in different sizes, each with its own order of things.
 * They join into one page, and the coat of arms of Spain comes up in it. Then a light goes over the arms.
 */
import { type Context, type Picture, inDots, ramp } from '../drawing/tools';
import { mix } from '../math';

const START = 1.45;
const MOVE = 1;
/** Each website starts a little after the one before. */
const NEXT = 0.18;
const ARMS = 2.45;
const SHINE = 4.3;
const BACK = 6.5;
const LOOP = 8.7;

/** All places are in dots, from the top left corner. */
const LEFT = -32;
const TOP = -16;

/** Left, top, width and height, and for a part also how strong it is. */
type Frame = [number, number, number, number];
type Part = [...Frame, number];

const PAGE: Frame = [0, 0, 63, 32];
/** Where the arms come up. The parts that the page does not need go there. */
const INSIDE: Part = [48, 18, 0, 0, 0];

/** Each part has its place on the old website and then on the page: a full bar, a title, a search with its button, and links. */
const SITES: { frame: Frame; parts: [Part, Part][] }[] = [
  {
    frame: [0, 0, 27, 15],
    parts: [
      [[1, 1, 25, 2, 0.45], [1, 1, 21, 4, 1]],
      [[3, 5, 9, 7, 0.8], [4, 8, 17, 2, 0.9]],
      [[15, 5, 9, 1, 0.9], [4, 11, 21, 2, 0.9]],
      [[22, 11, 3, 2, 1], [23, 19, 4, 3, 1]],
      [[15, 7, 9, 1, 0.35], [4, 25, 10, 1, 0.5]],
      [[15, 9, 6, 1, 0.35], [17, 25, 10, 1, 0.5]],
      [[15, 11, 4, 1, 0.35], [4, 28, 10, 1, 0.5]],
      [[4, 12, 7, 1, 0.5], [17, 28, 8, 1, 0.5]],
    ],
  },
  {
    frame: [5, 17, 19, 15],
    parts: [
      [[1, 12, 17, 2, 0.9], [22, 1, 20, 4, 1]],
      [[5, 3, 9, 1, 0.9], [4, 14, 13, 2, 0.9]],
      [[2, 6, 4, 4, 0.5], [4, 19, 6, 3, 0.4]],
      [[7, 6, 5, 1, 0.4], [10, 19, 6, 1, 0.4]],
      [[7, 8, 5, 1, 0.4], [10, 20, 6, 1, 0.4]],
      [[7, 10, 5, 1, 0.4], [10, 21, 6, 1, 0.4]],
      [[13, 6, 4, 4, 0.5], [16, 19, 6, 3, 0.4]],
    ],
  },
  {
    frame: [30, 3, 33, 24],
    parts: [
      [[1, 1, 7, 22, 0.55], [42, 1, 20, 4, 1]],
      [[11, 3, 12, 1, 1], INSIDE],
      [[11, 6, 19, 8, 0.85], INSIDE],
      [[27, 2, 4, 2, 1], INSIDE],
      [[11, 17, 5, 4, 0.4], INSIDE],
      [[18, 17, 5, 4, 0.4], INSIDE],
      [[25, 17, 5, 4, 0.4], INSIDE],
    ],
  },
];

/** The crown, the two pillars, and the shield with a castle, a lion, the bars and the chains. */
const SHIELD = [
  '............#............',
  '...........###...........',
  '.......###..#..###.......',
  '......#...#.#.#...#......',
  '......#.#..###..#.#......',
  '......#############......',
  '.........................',
  '.#..#################..#.',
  '###.#.......#.......#.###',
  '....#.#.#.#.#.##...##....',
  '###.#.#####.#.###..##.###',
  '.#..#..###..#..####.#..#.',
  '.#..#..#.#..#..###..#..#.',
  '##..#.##.##.#.##.#..#..##',
  '.#..#################..#.',
  '.##.#.#.#.#.##..#..##.##.',
  '.#..#.#.#.#.#.#.#.#.#..#.',
  '.#..#.#.#.#.#..###..#..#.',
  '.#..#.#.#.#.#.#.#.#.#..#.',
  '###.#.#.#.#.##..#..##.###',
  '###..#...#..#..#...#..###',
  '......###...#...###......',
  '.........#######.........',
];
const CORNER = [36, 7];
/** The dots of the arms. */
const DOTS = SHIELD.flatMap((row, y) => [...row].flatMap((sign, x) => (sign === '#' ? [{ x, y }] : [])));
/** How strong they are. The light makes them stronger. */
const CALM = 0.62;

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  c.translate(LEFT, TOP);

  SITES.forEach(({ frame, parts }, i) => {
    const joined = ramp(t, START + i * NEXT, MOVE) - ramp(t, BACK + i * NEXT, MOVE);
    const [x, y, w, h] = frame.map((value, side) => mix(value, PAGE[side], joined));
    c.fillRect(x + 1, y, w - 2, 1);
    c.fillRect(x + 1, y + h - 1, w - 2, 1);
    c.fillRect(x, y + 1, 1, h - 2);
    c.fillRect(x + w - 1, y + 1, 1, h - 2);
    for (const [old, now] of parts) {
      const [left, top, width, height, alpha] = old.map((value, side) => mix(value, now[side], joined));
      if (alpha < 0.01) continue;
      c.globalAlpha = alpha;
      c.fillRect(x + left, y + top, width, height);
    }
    c.globalAlpha = 1;
  });

  const gone = ramp(t, BACK - 0.3, 0.4);
  if (t < ARMS || gone >= 1) return;
  // It goes from the lower left to the upper right.
  const light = mix(-8, 54, ramp(t, SHINE, 1.3));
  for (const { x, y } of DOTS) {
    // From the middle of the shield to the outside. The cross on the crown comes last.
    const size = ramp(t, ARMS + 0.045 * Math.hypot(x - 12, y - 14), 0.35) * (1 - gone);
    if (size <= 0) continue;
    const near = Math.max(0, 1 - Math.abs(x + 21 - y - light) / 7);
    c.globalAlpha = size * mix(CALM, 1, near);
    c.fillRect(CORNER[0] + x, CORNER[1] + y, 1, 1);
  }
  c.globalAlpha = 1;
};

export default { draw, still: 4.1, follow: 25 } satisfies Picture;
