/**
 * The Hércules picture. A racket serves, and the view follows the ball to the ranking. The result counts at
 * once: the row of the player gets its points and climbs to the top.
 *
 * Someone who presses the ball plays tennis against the machine.
 */
import { write } from '../drawing/letters';
import { type Context, type Picture, clearing, inDots, ramp } from '../drawing/tools';
import { Tennis } from '../games/tennis';
import { playable } from '../games/playable';
import { TAU, clamp, mix } from '../math';

const TOSS = 1.5;
const HIT = 2.5;
const LAND = 3.5;
const GROW = 3.8;
const FULL = 5.8;
const BACK = 6.9;
const HOME = 8;
const LOOP = 8.8;

/** From the hand to the middle of the strings. */
const REACH = 19;
/**
 * The serve: the time, the place of the hand, the angle of the racket, how much of its face shows, and how long
 * it looks. The strings turn to the ball when they hit it, so the face is narrow at that moment.
 */
const SERVE = [
  [TOSS, -10, 14, 0.5, 1, 1],
  [TOSS + 0.45, -9, 11, -0.6, 1, 0.95],
  // Behind the shoulder
  [HIT - 0.22, -6, 3, -1.8, 0.8, 0.85],
  [HIT, -5, 4, 0.45, 0.42, 1],
  // Through the ball, and down in front
  [HIT + 0.24, 0, 6, 1.5, 0.7, 1],
  [HIT + 0.56, -5, 3, 2.25, 0.9, 0.8],
];
const [, ...REST] = SERVE[0];
const [, HAND_X, HAND_Y, STRIKE, FACE] = SERVE[3];
/** From the middle of the strings to the middle of the ball when they meet. */
const TOUCH = 7 * FACE + 2.8;
/** The place where the ball rests, and where it gets hit. */
const FLOOR = [13, 10];
const HIGH = [
  HAND_X + REACH * Math.sin(STRIKE) + TOUCH * Math.cos(STRIKE),
  HAND_Y - REACH * Math.cos(STRIKE) + TOUCH * Math.sin(STRIKE),
];
/** The view goes up with the racket, or it would not fit. */
const LIFT = 6;

/** How far to the right of the racket the ranking is. */
const FAR = 70;
/** The points of the others, from the first to the last. A point is one dot. */
const OTHERS = [27, 21, 16];
const BEFORE = 9;
const AFTER = 33;
const rowAt = (place: number) => -12 + place * 8;
/** The middle of the ball in its row. */
const SLOT = -18;

const racket = (c: Context, [x, y, angle, face, length]: number[]) => {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(face, length);
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(-3, -11.5);
  c.moveTo(0, -7);
  c.lineTo(3, -11.5);
  c.ellipse(0, -REACH, 7, 8.6, 0, Math.PI / 2, Math.PI / 2 + TAU);
  c.stroke();
  c.fillRect(-1.5, -7.5, 3, 9);
  c.beginPath();
  c.ellipse(0, -REACH, 7, 8.6, 0, 0, TAU);
  c.clip();
  c.globalAlpha = 0.4;
  c.lineWidth = 0.8;
  c.beginPath();
  for (let i = -6; i <= 6; i += 3) {
    c.moveTo(i, -REACH - 9);
    c.lineTo(i, -REACH + 9);
    c.moveTo(-7, -REACH + i);
    c.lineTo(7, -REACH + i);
  }
  c.stroke();
  c.restore();
};

/** One movement through all places of the serve, without a stop at any of them. */
const serve = (t: number) => {
  const next = SERVE.findIndex(([time]) => time > t);
  if (next < 1) return t > BACK || !next ? REST : SERVE[SERVE.length - 1].slice(1);
  const [a, b] = [SERVE[next - 1], SERVE[next]];
  const length = b[0] - a[0];
  const k = (t - a[0]) / length;
  /** How fast it goes there. It starts and ends at rest. */
  const speed = (at: number, i: number) => {
    const [before, after] = [SERVE[at - 1], SERVE[at + 1]];
    return before && after ? (after[i] - before[i]) / (after[0] - before[0]) : 0;
  };
  return REST.map((_, n) => {
    const i = n + 1;
    const [from, to] = [speed(next - 1, i) * length, speed(next, i) * length];
    return mix(a[i], b[i], k * k * (3 - 2 * k)) + k * (1 - k) * (from * (1 - k) - to * k);
  });
};

/** Thrown from one place to another. `up` is how much higher than a straight line it goes in the middle. */
const thrown = (from: number[], to: number[], k: number, up: number) => [
  mix(from[0], to[0], k),
  mix(from[1], to[1], k) - 4 * up * k * (1 - k),
];

/** How far the view went to the right, and down. */
const viewAt = (t: number) => FAR * (ramp(t, HIT + 0.08, 0.92) - ramp(t, BACK, 1.05));
const liftAt = (t: number) => LIFT * (ramp(t, HIT - 0.28, 0.24) - ramp(t, HIT, 0.4));
/** The points of the player, and their place: 0 is the first. The row moves while its points pass those of the next one. */
const pointsAt = (t: number) => mix(BEFORE, AFTER, ramp(t, GROW, FULL - GROW));
const placeAt = (t: number) => OTHERS.reduce((sum, other) => sum + 1 - clamp((pointsAt(t) - other + 1.5) / 3), 0);
const ballAt = (t: number) => {
  const slot = [FAR + SLOT, rowAt(placeAt(t)) + 0.5];
  if (t >= HOME) return [FLOOR[0], FLOOR[1] - 2.5 * Math.abs(Math.sin(clamp((t - HOME) / 0.4) * Math.PI))];
  if (t >= BACK) return thrown(slot, FLOOR, (t - BACK) / (HOME - BACK), 8);
  if (t >= LAND) return slot;
  if (t >= HIT) return thrown(HIGH, slot, 1 - Math.pow(1 - (t - HIT) / (LAND - HIT), 2.3), 12);
  if (t >= TOSS) return thrown(FLOOR, HIGH, (t - TOSS) / (HIT - TOSS), 9);
  return FLOOR;
};

/** The whole picture, or only what is around the ball. */
const scene = (c: Context, time: number, dot: number, whole = true) => {
  const t = time % LOOP;
  inDots(c, dot);

  const view = viewAt(t);
  const [points, place] = [pointsAt(t), placeAt(t)];
  const ball = ballAt(t);
  c.translate(-Math.round(view), Math.round(liftAt(t)));
  if (view < FAR - 8) racket(c, serve(t));

  if (view > 8) {
    const row = (at: number, length: number, mine: boolean) => {
      const y = Math.round(rowAt(at));
      c.globalAlpha = mine ? 1 : 0.55;
      if (!mine) {
        c.beginPath();
        c.arc(FAR + SLOT + 0.5, y + 0.5, 2.4, 0, TAU);
        c.fill();
      }
      c.fillRect(FAR + SLOT + 6, y - 1, length, 3);
      c.globalAlpha = 1;
    };
    [1, 2, 3, 4].forEach((n, i) => write(c, String(n), FAR + SLOT - 9, rowAt(i) - 2));
    OTHERS.forEach((other, i) => row(i + clamp((points - other + 1.5) / 3), other, false));
    // The row that climbs passes in front of the others.
    clearing(c, () => c.fillRect(FAR + SLOT - 4, Math.round(rowAt(place)) - 3, points + 12, 7));
    row(place, points, true);
  }
  if (!whole) return;

  clearing(c, () => {
    c.beginPath();
    c.arc(ball[0] + 0.5, ball[1], 3.9, 0, TAU);
    c.fill();
  });
  c.beginPath();
  c.arc(ball[0] + 0.5, ball[1], 2.8, 0, TAU);
  c.fill();
};

/** Where the ball is in the view. */
const seenAt = (time: number): [number, number] => {
  const t = time % LOOP;
  const [x, y] = ballAt(t);
  return [x + 0.5 - viewAt(t), y + liftAt(t)];
};
const draw: Picture['draw'] = (c, t, dot) => scene(c, t, dot);

export default playable({ draw, still: 6.1, follow: 20 }, {
  spots: (t) => [[...seenAt(t), 7]],
  start: (now, t) => new Tennis(now, t === undefined ? undefined : { ball: seenAt(t), picture: (c, dot) => scene(c, t, dot, false) }),
  steers: true,
}) satisfies Picture;
