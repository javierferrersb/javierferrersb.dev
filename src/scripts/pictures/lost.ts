/**
 * The picture for a page that does not exist: the zero of 404 falls out, and comes back from above.
 *
 * There is a game in it that nothing on the page tells: a tap on the numbers starts a brick breaker.
 */
import { Breaker } from '../games/breaker';
import { type Context, type Hands, type Picture, inDots } from '../drawing/tools';
import { TAU } from '../math';

const LOOP = 7.4;
const TREMBLE = 2.3;
const FALL = 2.8;
const BACK = 4.5;
const GRAVITY = 90;
const HIGH = 21;
const WIDE = 15;
/** Where the zero comes from, and when it lands for the first time. */
const ABOVE = 34;
const LAND = BACK + Math.sqrt((2 * ABOVE) / GRAVITY);
/** The bounces after that: when each one starts, and its speed. */
const BOUNCES = [26, 13].reduce<{ at: number; speed: number }[]>((all, speed) => {
  const last = all.at(-1);
  return [...all, { at: last ? last.at + (2 * last.speed) / GRAVITY : LAND, speed }];
}, []);

const four = (c: Context, x: number, y: number) => {
  c.fillRect(x, y, 4, 15);
  c.fillRect(x, y + 11, WIDE, 4);
  c.fillRect(x + 9, y, 4, HIGH);
};

/** How far the zero is below its place. */
const depthAt = (t: number) => {
  if (t < FALL) return 0;
  if (t < BACK) return (GRAVITY / 2) * (t - FALL) ** 2;
  if (t < LAND) return -ABOVE + (GRAVITY / 2) * (t - BACK) ** 2;
  const bounce = BOUNCES.findLast(({ at }) => t >= at)!;
  const own = t - bounce.at;
  return Math.min(0, -bounce.speed * own + (GRAVITY / 2) * own * own);
};

let clock = 0;
/** When the loop started the last time. */
let began = 0;
let game: Breaker | undefined;

const hands: Hands = {
  reset() {
    game = undefined;
    began = clock = 0;
  },
  over(x, y) {
    if (game?.playing) return 'pull';
    if (game) return game.again ? 'tap' : undefined;
    return Math.abs(x) < 34 && Math.abs(y) < 14 ? 'tap' : undefined;
  },
  tap(x) {
    if (!game || game.again) game = new Breaker(clock, x);
  },
  move: (x) => game?.move(x),
  pull: (x) => game?.pull(x),
  release: () => game?.release(),
};

const draw = (c: Context, time: number, dot: number) => {
  clock = time;
  if (game) {
    game.draw(c, time, dot);
    if (!game.gone) return;
    c.clearRect(-99, -99, 198, 198);
    game = undefined;
    began = clock;
  }
  const t = (clock - began) % LOOP;
  inDots(c, dot);
  const top = -10;
  // Both fours jump a little when the zero lands between them.
  const hit = t - LAND;
  const hop = hit > 0 && hit < 0.26 ? Math.round(1.8 * Math.sin((hit / 0.26) * Math.PI)) : 0;
  four(c, -27, top - hop);
  four(c, 13, top - hop);

  const depth = depthAt(t);
  if (Math.abs(depth) > 40) return;
  const nervous = t > TREMBLE && t < FALL ? Math.sin((t - TREMBLE) * TAU * 7) * 0.09 * ((t - TREMBLE) / (FALL - TREMBLE)) : 0;
  const squash = hit > 0 && hit < 0.16 ? 0.14 * Math.sin((hit / 0.16) * Math.PI) : 0;
  c.save();
  c.translate(0.5, top + HIGH + depth);
  c.rotate(nervous);
  c.scale(1 + squash, 1 - squash);
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(-WIDE / 2 + 2, -HIGH + 2, WIDE - 4, HIGH - 4, 5.5);
  c.stroke();
  c.restore();
};

export default { draw, still: 0, follow: 18, hands } satisfies Picture;
