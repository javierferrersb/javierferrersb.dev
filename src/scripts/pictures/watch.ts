/**
 * The Dot Workout picture. Someone asks for a workout. Claude or ChatGPT thinks about it, and throws the workout into
 * the watch, bar by bar. There, the bars fill up one after the other. The two assistants take turns.
 *
 * It starts at rest, with the whole message beside the watch. The message for the next round comes at the end.
 */
import { middle, write } from '../drawing/letters';
import { type Context, type Picture, clearing, inDots, ramp } from '../drawing/tools';
import { TAU, clamp, mix } from '../math';

const READ = 1.5;
const THINK = 1.9;
const SENT = 2.8;
const START = 4.15;
const EACH = 0.45;
const DONE = START + 5 * EACH;
const AGAIN = 6.95;
/** All bars are out of the watch. */
const CLEAR = AGAIN + 0.25;
const ASK = 7.5;
const TYPE = 7.7;
const LOOP = 8.7;

const WORDS = ['FAST', 'RUN'];
/** The workout: the height of each interval. The high ones are runs. */
const BARS = [6, 16, 6, 16, 9];
const WIDE = 3;
/** The left side of a bar on the watch, and the line on which they all stand. */
const leftOf = (i: number) => -10 + i * 4.25;
const FOOT = 9;
/** The logos of the assistants. Each mark is one dot. */
const CLAUDE = [
  '.....##.....#........',
  '.....###...##........',
  '.....###...##...##...',
  '......###..##..###...',
  '..##..###..##..###...',
  '..###..###.##.###....',
  '...###..##.#.###.....',
  '....############.....',
  '......#########...###',
  '.......##############',
  '#################....',
  '........###########..',
  '.......#######.######',
  '.....##########....#.',
  '...###..########.....',
  '..###..##.#.#####....',
  '......##..#..##..#...',
  '.....##...#...##..#..',
  '.....#...##...##.....',
  '.........##..........',
  '.........##..........',
];
const CHATGPT = [
  '.......#####.........',
  '......###.###........',
  '.....##....######....',
  '....##....###...###..',
  '..####..###......##..',
  '.#####.##....##...##.',
  '.#..##.#...#####..##.',
  '##..##.#.###...#####.',
  '##..##.###..##...###.',
  '##..##.#.....##...##.',
  '##..##.#.....#.##..##',
  '.##...##.....#.##..##',
  '.###...###..##.##..##',
  '.#####...###.#.##..##',
  '.##..#####...#.##..#.',
  '.##...##....##.#####.',
  '..##......###..####..',
  '..###...###....##....',
  '....######....##.....',
  '........###.###......',
  '.........#####.......',
];
/** The middle of the logo, beside the watch. */
const LOGO = { x: -32.5, y: -0.5 };
/** The message, in the same place. */
const BUBBLE = { x: -44, y: -11, w: 24, h: 20 };
/** While there is a message, the watch makes room for it. */
const ASIDE = 13;

/** When the logo throws a bar. The last one of the workout goes first, because it flies the farthest. */
const leaves = (i: number) => SENT + (BARS.length - 1 - i) * 0.11;
const FLIGHT = 0.6;

const message = (c: Context, t: number) => {
  const { x, y, w, h } = BUBBLE;
  const next = t >= ASK;
  const open = next ? ramp(t, ASK, 0.2) : 1;
  const close = next ? 0 : ramp(t, READ, 0.25);
  if (!open || close === 1) return;
  c.save();
  // It opens from the side of its tail, and closes into its middle, where the logo comes.
  const [fromX, fromY] = close ? [LOGO.x, LOGO.y] : [x + w, y + h];
  c.translate(fromX, fromY);
  c.scale(open * (1 - close), open * (1 - close));
  c.translate(-fromX, -fromY);
  c.beginPath();
  c.roundRect(x, y, w, h, 3.5);
  c.fill();
  c.beginPath();
  c.moveTo(x + w - 8, y + h - 1);
  c.lineTo(x + w + 1, y + h + 4);
  c.lineTo(x + w - 1, y + h - 5);
  c.fill();
  clearing(c, () => {
    c.beginPath();
    c.roundRect(x + 2, y + 2, w - 4, h - 4, 2);
    c.fill();
  });
  c.restore();
  if (close) return;
  const typed = next ? Math.floor((t - TYPE) / 0.1) : WORDS.join('').length;
  WORDS.forEach((word, i) => write(c, word.slice(0, Math.max(0, typed - i * WORDS[0].length)), x + 4, y + 4 + i * 7));
};

/** The logo grows from its middle, thinks, throws the bars, and goes away. */
const assistant = (c: Context, t: number, rows: string[]) => {
  const reach = 15 * (ramp(t, READ + 0.08, 0.35) - ramp(t, SENT + 0.6, 0.3));
  if (reach <= 0) return;
  // While it thinks, a light goes around it.
  const thinks = ramp(t, THINK, 0.2) * (1 - ramp(t, SENT - 0.25, 0.2));
  rows.forEach((row, j) =>
    [...row].forEach((mark, i) => {
      const x = i - 10;
      const y = j - 10;
      if (mark !== '#' || Math.hypot(x, y) > reach) return;
      const turn = Math.atan2(y, x) / TAU - (t - THINK) * 1.6;
      c.globalAlpha = 1 - 0.58 * thinks * (((turn % 1) + 1) % 1 < 0.6 ? 1 : 0);
      c.fillRect(LOGO.x - 0.5 + x, LOGO.y - 0.5 + y, 1, 1);
    }),
  );
  c.globalAlpha = 1;
};

/** The workout: bars that fly out of the logo, and then stand on the watch. */
const workout = (c: Context, t: number) => {
  const wait = ramp(t, START - 0.35, 0.3);
  BARS.forEach((height, i) => {
    const go = ramp(t, leaves(i), FLIGHT);
    if (!go) return;
    // At the end each one jumps for joy, and then they fall out of the watch.
    const jump = 2.5 * Math.sin(Math.PI * clamp((t - DONE - 0.05 - i * 0.07) / 0.35));
    const fall = 26 * clamp((t - AGAIN + 0.35 - i * 0.05) / 0.35) ** 2;
    const x = mix(LOGO.x - WIDE / 2, leftOf(i), go);
    const tall = mix(5.5, height, clamp(go * 1.5));
    const foot = mix(LOGO.y + 3, FOOT, go) - 8 * Math.sin(Math.PI * go) - jump + fall;
    const left = go === 1 ? Math.round(x) : x;
    c.globalAlpha = 1 - 0.58 * wait;
    c.fillRect(left, foot - tall, WIDE, tall);
    c.globalAlpha = 1;
    // An interval gets full from its foot to its top.
    const full = clamp((t - START) / EACH - i);
    if (wait && full) c.fillRect(left, foot - tall * full, WIDE, tall * full);
  });
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  const aside = 1 - ramp(t, SENT + 0.65, 0.75) + ramp(t, AGAIN, 0.6);
  c.translate(Math.round(ASIDE * aside), 0);
  message(c, t);
  assistant(c, t, Math.floor(time / LOOP) % 2 ? CHATGPT : CLAUDE);

  // Each bar that lands pushes the watch a little.
  const landed = t - leaves(BARS.length - 1) - FLIGHT + 0.1;
  const push = landed > 0 && landed < 0.9 ? Math.round(1.8 * Math.exp(-4 * landed) * Math.sin(landed * 17)) : 0;
  c.save();
  c.translate(push, 0);
  // The strap goes out of the picture.
  c.beginPath();
  c.moveTo(-11, -14.5);
  c.lineTo(-9, -40);
  c.lineTo(9, -40);
  c.lineTo(11, -14.5);
  c.moveTo(-11, 14.5);
  c.lineTo(-9, 40);
  c.lineTo(9, 40);
  c.lineTo(11, 14.5);
  c.fill();
  clearing(c, () => c.fillRect(-14, -14, 28, 28));
  c.fillRect(17, -6, 2, 6);
  c.fillRect(17, 3, 1, 5);
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-15, -13, 30, 26, 7);
  c.stroke();
  c.restore();

  // The time, until the workout comes.
  if (t < leaves(BARS.length - 1) + 0.3 || t >= CLEAR) write(c, '10:09', middle('10:09'), -2);

  // The bars that fall go behind the frame, and not over the strap.
  if (t < SENT || t >= CLEAR) return;
  c.save();
  if (t > DONE) {
    c.beginPath();
    c.rect(-14, -12, 28, 24);
    c.clip();
  }
  workout(c, t);
  c.restore();
};

export default { draw, still: SENT - 0.02, follow: 28 } satisfies Picture;
