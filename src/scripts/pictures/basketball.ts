/**
 * The picture for reading basketball shots. The ball goes to a player, who is drawn as the pose analysis
 * sees them: joints, and thin lines between them. They shoot from three places. The armband draws its
 * signal below, and then the picture shows which shot it was.
 *
 * The signals are only a drawing, not data from the sensor.
 *
 * A visitor can shoot too: a tap on the ball starts it, and then they pull the ball back and let go. Each basket
 * gives three points, and a miss takes them all away. The browser keeps the best score.
 */
import { bestOf } from '../best';
import { rowsOf, write } from '../drawing/letters';
import { type Ball, type Seam, sphere } from '../drawing/sphere';
import { type Context, type Hands, type Point, type Picture, inDots, ramp } from '../drawing/tools';
import { TAU, clamp, mix } from '../math';

const GROUND = 8;
const HOOP: Point = [21, -8];
const LEAVE = 11;
const LOOP = 12.6;

const bump = (u: number, middle: number, wide: number) => Math.exp(-(((u - middle) / wide) ** 2));
const SHOTS = [
  {
    name: 'LAYUP',
    x: 8,
    caught: 2.7,
    release: 3.2,
    flight: 0.45,
    top: 1.5,
    jump: 3.4,
    signal: (u: number) => 0.4 * Math.sin(u * TAU * 5) * (1 - ramp(u, 0.45, 0.15)) + bump(u, 0.72, 0.09),
  },
  {
    name: 'MID',
    x: -4,
    caught: 5,
    release: 6,
    flight: 0.75,
    top: 3.2,
    jump: 1.8,
    signal: (u: number) => bump(u, 0.62, 0.08) - 0.6 * bump(u, 0.8, 0.07),
  },
  {
    name: '3PT',
    x: -20,
    caught: 8.1,
    release: 9.2,
    flight: 1,
    top: 3.8,
    jump: 2,
    signal: (u: number) => bump(u, 0.52, 0.05) - 0.95 * bump(u, 0.65, 0.05) + 0.55 * bump(u, 0.77, 0.05) - 0.3 * bump(u, 0.88, 0.05),
  },
];
const scoreOf = (shot: (typeof SHOTS)[number]) => shot.release + shot.flight;

const reach = ([x, y]: Point, angle: number, length: number): Point => [x + length * Math.sin(angle), y + length * Math.cos(angle)];

/** Where the player is. They run in, step back after each shot, and leave at the end. */
const placeOf = (t: number) => {
  if (t < 3.3) return mix(-38, SHOTS[0].x, clamp((t - 1.7) / 1.5));
  const first = mix(SHOTS[0].x, SHOTS[1].x, ramp(t, 3.8, 1));
  const second = mix(first, SHOTS[2].x, ramp(t, 6.8, 1.1));
  return mix(second, -40, ramp(t, LEAVE, 0.8));
};

const poseOf = (t: number) => {
  const x = placeOf(t);
  let jump = 0;
  let crouch = 0;
  let hold = 0;
  let throwing = 0;
  for (const shot of SHOTS) {
    const air = (t - shot.release + 0.32) / 0.64;
    if (air > 0 && air < 1) jump = shot.jump * 4 * air * (1 - air);
    crouch += ramp(t, shot.release - 0.75, 0.3) * (1 - ramp(t, shot.release - 0.42, 0.25));
    const after = 1 - ramp(t, shot.release + 0.35, 0.4);
    hold += ramp(t, shot.caught - 0.2, 0.25) * after;
    throwing += ramp(t, shot.release - 0.3, 0.28) * after;
  }
  const speed = Math.min(1, Math.abs(placeOf(t + 0.05) - placeOf(t - 0.05)) / 0.5);
  const phase = (x / 11) * TAU;
  const hip: Point = [x, GROUND - 6.4 + 1.8 * crouch - jump];
  const shoulder: Point = [hip[0] + 0.5 + 0.9 * crouch + 0.8 * speed, hip[1] - 5];

  const legs = [0, Math.PI].map((side) => {
    const swing = Math.sin(phase + side);
    const foot: Point = [
      x + (side ? -1.6 : 1.4) * (1 - speed) + 3 * swing * speed,
      GROUND - jump - 1.7 * Math.max(0, Math.cos(phase + side)) * speed,
    ];
    // The knee is where both halves of the leg meet, in front.
    const [dx, dy] = [foot[0] - hip[0], foot[1] - hip[1]];
    const far = Math.hypot(dx, dy) || 1;
    const out = Math.sqrt(Math.max(0, 3.5 ** 2 - (far / 2) ** 2));
    const knee: Point = [hip[0] + dx / 2 + (dy / far) * out, hip[1] + dy / 2 - (dx / far) * out];
    return [hip, knee, foot];
  });

  // Angles start at straight down, and go up to the front.
  const dribble = 1 - ramp(t, 2.6, 0.2);
  const upper = mix(mix(0.15 + 0.4 * Math.sin(phase) * speed, 0.5, dribble), mix(0.9, 2.5, throwing), hold);
  const lower = mix(mix(0.6, 1.2 + 0.3 * Math.sin(t * 17), dribble), mix(2.6, 2.75, throwing), hold);
  const elbow = reach(shoulder, upper, 3);
  const wrist = reach(elbow, lower, 3);
  return { hip, shoulder, elbow, wrist, legs, hand: reach(wrist, lower, 2.4) };
};

interface Limb {
  points: Point[];
  /** How large its dots are, from 0 to 1. */
  strong: number;
  wide?: boolean;
}
/** Draws lines from joint to joint, on the grid of dots. */
const skeleton = (c: Context, dot: number, limbs: Limb[]) => {
  const { a: scale, e, f } = c.getTransform();
  c.save();
  c.setTransform(dot, 0, 0, dot, e, f);
  const put = (x: number, y: number, alpha: number) => {
    c.globalAlpha = alpha;
    c.clearRect(Math.round(x), Math.round(y), 1, 1);
    c.fillRect(Math.round(x), Math.round(y), 1, 1);
  };
  const large = scale / dot;
  const onDots = (points: Point[]) => points.map(([x, y]): Point => [x * large, y * large]);
  for (const { points, strong, wide } of limbs) {
    const limb = onDots(points);
    // In a larger picture, all lines get one dot wider.
    const width = (wide ? 2 : 1) + (large > 1.2 ? 1 : 0);
    for (let i = 1; i < limb.length; i++) {
      const [a, b] = [limb[i - 1], limb[i]];
      const steps = Math.max(1, Math.round(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
      for (let s = 0; s <= steps; s++)
        for (let w = 0; w < width; w++) put(mix(a[0], b[0], s / steps) - w, mix(a[1], b[1], s / steps), strong);
    }
  }
  limbs.forEach(({ points }) => onDots(points).forEach(([x, y]) => put(x, y, 1)));
  c.restore();
};

const player = (c: Context, t: number, dot: number) => {
  const { hip, shoulder, elbow, wrist, legs } = poseOf(t);
  skeleton(c, dot, [
    { points: legs[1], strong: 0.36 },
    { points: legs[0], strong: 0.68 },
    { points: [hip, shoulder], strong: 0.68, wide: true },
    { points: [shoulder, elbow, wrist], strong: 0.68 },
  ]);
  c.beginPath();
  c.arc(Math.round(shoulder[0]) + 1, Math.round(shoulder[1]) - 3, 1.9, 0, TAU);
  c.fill();

  // The armband sends while they shoot.
  for (const { release } of SHOTS) {
    const k = (t - release + 0.75) / 0.6;
    if (k < 0 || k > 2) continue;
    const wave = k % 1;
    c.lineWidth = 0.9;
    c.globalAlpha = 0.85 * (1 - wave);
    c.beginPath();
    c.arc((elbow[0] + wrist[0]) / 2 + 0.5, (elbow[1] + wrist[1]) / 2 + 0.5, 2.5 + 4 * wave, 0, TAU);
    c.stroke();
    c.globalAlpha = 1;
  }
};

const NET = ['#.#.#.#', '.#.#.#.', '.#.#.#.', '..#.#..', '..#.#..'];
/** How far the hoop is outside the picture. */
const awayAt = (t: number) => 16 * (1 - ramp(t, 1.6, 0.7) + ramp(t, LEAVE, 0.7));
/** `since` is the time in seconds after a ball went through the net. */
const hoop = (c: Context, far: number, since: number) => {
  const away = Math.round(far);
  if (away >= 16) return;
  const [x, y] = [HOOP[0] + away, HOOP[1]];
  c.fillRect(x + 5, y - 7, 1, 9);
  c.fillRect(x + 6, y - 2, 2, 1);
  c.fillRect(x + 7, y - 2, 1, GROUND + 3 - y);
  c.fillRect(x - 3, y, 8, 1);
  const swing = 1.8 * Math.sin(since * 13) * Math.exp(-since * 3.5);
  NET.forEach((row, j) =>
    [...row].forEach((mark, i) => mark === '#' && c.fillRect(x - 3 + i + Math.round((swing * j) / 4), y + 1 + j, 1, 1)),
  );
};

const ballAt = (t: number): Ball => {
  if (t < 2.7) {
    const bounce = Math.abs(Math.sin((t - 2.7) * 8.5 + Math.PI / 2));
    const go = ramp(t, 1.35, 0.7);
    const x = placeOf(t) + 4;
    // Straight to the player first, and then it bounces.
    const y = mix(0, GROUND - 1.5 - 5.5 * mix(1, bounce, ramp(t, 2.05, 0.12)), go);
    // The hands take it out of the dribble.
    const [handX, handY] = poseOf(t).hand;
    const taken = ramp(t, 2.45, 0.25);
    return { x: mix(x * go, handX, taken), y: mix(y, handY, taken), r: mix(13, 2.2, go) };
  }
  const last = SHOTS.findLast((shot) => t >= shot.release);
  const held = () => {
    const [x, y] = poseOf(t).hand;
    return { x, y, r: 2.2 };
  };
  if (!last) return held();

  const k = (t - last.release) / last.flight;
  if (k < 1) {
    const [x, y] = poseOf(last.release).hand;
    return { x: mix(x, HOOP[0], k), y: mix(y, HOOP[1], k) - last.top * 4 * k * (1 - k), r: 2.2 };
  }
  // Down through the net, and then in two bounces to the next place.
  const down = (t - scoreOf(last)) / 0.4;
  const floor = GROUND - 1.5;
  if (down < 1) return { x: HOOP[0], y: mix(HOOP[1], floor, down * down), r: 2.2 };
  const next = SHOTS[SHOTS.indexOf(last) + 1];
  const end = next ? next.caught : 11.9;
  const start = scoreOf(last) + 0.4;
  if (t >= end) return next ? held() : { x: 0, y: 0, r: 13 };
  const go = (t - start) / (end - start);
  const to = next ? poseOf(end).hand : [0, 0];
  const hop = go < 0.6 ? 7 * Math.sin((go / 0.6) * Math.PI) : 0;
  const rise = Math.max(0, (go - 0.6) / 0.4);
  const y = mix(floor - hop, to[1], Math.sin((rise * Math.PI) / 2));
  return { x: mix(HOOP[0], to[0], go), y, r: next ? 2.2 : mix(2.2, 13, ramp(go, 0.45, 0.55)) };
};

/** The seams of the ball. */
const SEAMS: Seam[] = [];
{
  const turn = Array.from({ length: 49 }, (_, i) => (i / 48) * TAU);
  SEAMS.push(turn.map((a) => [Math.cos(a), 0, Math.sin(a)]));
  SEAMS.push(turn.map((a) => [0, Math.cos(a), Math.sin(a)]));
  for (const side of [1, -1])
    for (const front of [1, -1])
      SEAMS.push(
        Array.from({ length: 25 }, (_, i) => {
          const a = (i / 12 - 1) * 1.023;
          const [x, y] = [1.143 - 0.814 * Math.cos(a), 0.814 * Math.sin(a)];
          return [side * x, y, front * Math.sqrt(Math.max(0, 1 - x * x - y * y))];
        }),
      );
}

const ballOf = (c: Context, ball: Ball, spin: number, leanX: number, leanZ: number) => sphere(c, ball, SEAMS, spin, leanX, leanZ);

const ball = (c: Context, t: number) => {
  // Someone flicks it, and it is still spinning when the player gets it. The last ball comes back with a spin that runs out.
  const flicked = Math.max(0, t - 0.25);
  const coming = clamp((t - 11) / 1.45);
  const spin = TAU * (t < 6 ? 2.6 * (flicked < 0.2 ? flicked ** 2 / 0.4 : flicked - 0.1) : -2 * (1 - coming) ** 2);
  // The axis leans a little, and goes around.
  const lean = 0.2 * (t < 6 ? ramp(t, 0.3, 0.25) : 1 - coming);
  const [leanX, leanZ] = [lean * Math.cos(t * 5), 0.8 * lean + 0.5 * lean * Math.sin(t * 5)];
  ballOf(c, ballAt(t), spin, leanX, leanZ);
};

const SIGNAL = { left: -28, width: 33, middle: 12 };
const reading = (c: Context, t: number) => {
  SHOTS.forEach((shot, i) => {
    const from = shot.release - 1;
    const until = SHOTS[i + 1] ? SHOTS[i + 1].release - 1.4 : LEAVE;
    if (t < from || t > until + 0.4) return;
    // It draws itself during the shot, and goes away before the next one.
    const drawn = Math.min(1, (t - from) / 1.35) * SIGNAL.width;
    const gone = ramp(t, until, 0.35) * SIGNAL.width;
    let before = 0;
    for (let column = 0; column < drawn; column++) {
      const value = Math.round(-2.6 * shot.signal(column / SIGNAL.width));
      const [top, bottom] = [Math.min(value, before), Math.max(value, before)];
      before = value;
      if (column >= gone) c.fillRect(SIGNAL.left + column, SIGNAL.middle + top, 1, Math.max(1, bottom - top));
    }
    const letters = Math.floor((t - scoreOf(shot) - 0.1) / 0.07);
    if (letters > 0 && t < until) write(c, shot.name.slice(0, letters), 8, SIGNAL.middle - 2);
  });
};

/** The game. Places are in units and speeds in units per second. All moments are on the clock of the picture. */
const SPOT: Point = [-15, 0];
const SMALL = 2.2;
const BIG: Ball = { x: 0, y: 0, r: 13 };
const FLOOR = GROUND - 1.5;
const GRAVITY = 62;
/** The longest pull, and the speed that each unit of it gives. */
const LONGEST = 14;
const POWER = 6;
/** A shot that would miss the middle of the hoop by less than this goes in. Without it, only 3 pixels of a pull are right on a phone. */
const HELP = 11;
const IDLE = 5;

let clock = 0;
/** When the loop started the last time. */
let began = 0;
interface Game {
  at: number;
  touched: number;
  /** The loop at the start, for the player who leaves and the hoop that comes. */
  t: number;
  /** The ball goes from here to its spot. */
  from: Ball;
  since: number;
  pull?: Point;
  shot?: { x: number; y: number; vx: number; vy: number; at: number; last: number; scored: boolean; down: boolean };
  scored: number;
  points: number;
  /** They missed at least once. */
  lost?: boolean;
  over?: number;
}
let game: Game | undefined;

const best = bestOf('basketball-best');
const addPoints = (own: Game) => {
  own.points += 3;
  best.offer(own.points);
};

const begin = () => {
  const t = (clock - began) % LOOP;
  game = { at: clock, touched: clock, t, from: ballAt(t), since: clock, scored: -9, points: 0 };
  return game;
};
/** The ball while nobody throws it. */
const waiting = ({ from, since, pull = [0, 0] }: Game): Ball => {
  const k = ramp(clock, since, 0.4);
  const hop = from.x < -30 ? 5 * Math.sin(k * Math.PI) : 0;
  return { x: mix(from.x, SPOT[0], k) + pull[0], y: mix(from.y, SPOT[1], k) - hop + pull[1], r: mix(from.r, SMALL, k) };
};

const hands: Hands = {
  reset() {
    game = undefined;
    began = clock = 0;
  },
  over(x, y) {
    if (game?.shot || game?.over) return;
    const now = game ? waiting(game) : ballAt((clock - began) % LOOP);
    const away = Math.hypot(x - now.x, y - now.y);
    // The large ball only takes a tap, so that a finger can still pull the tray down there.
    if (now.r > 5) return away < now.r ? 'tap' : undefined;
    return away < 6.5 ? 'pull' : undefined;
  },
  tap: () => void (game ??= begin()),
  pull(x, y) {
    const own = (game ??= begin());
    if (own.shot || own.over) return;
    const length = Math.hypot(x, y);
    const k = length > LONGEST ? LONGEST / length : 1;
    own.pull = [x * k, y * k];
    own.touched = clock;
  },
  release() {
    if (!game?.pull) return;
    const [x, y] = game.pull;
    const { x: fromX, y: fromY } = waiting(game);
    game.pull = undefined;
    game.touched = clock;
    // Too short for a shot: the ball goes back.
    if (Math.hypot(x, y) < 2.5) Object.assign(game, { from: { x: fromX, y: fromY, r: SMALL }, since: clock });
    else game.shot = { x: fromX, y: fromY, ...throwOf(fromX, fromY, [x, y]), at: clock, last: clock, scored: false, down: false };
  },
};

/** The speed of a throw from `x`, `y` after a pull. A shot that nearly goes in, goes in. */
const throwOf = (x: number, y: number, pull: Point) => {
  const [vx, vy] = [-pull[0] * POWER, -pull[1] * POWER];
  const height = vy * vy - 2 * GRAVITY * (y - HOOP[1]);
  // It has to come from above the hoop.
  if (height < 4 * GRAVITY || vx <= 0 || vy >= 0) return { vx, vy };
  const time = (-vy + Math.sqrt(height)) / GRAVITY;
  const off = x + vx * time - HOOP[0];
  return { vx: Math.abs(off) < HELP ? vx - off / time : vx, vy };
};

const fly = (own: Game, shot: NonNullable<Game['shot']>) => {
  const step = 1 / 240;
  for (; shot.last + step <= clock; shot.last += step) {
    const above = shot.y;
    shot.vy += GRAVITY * step;
    shot.x += shot.vx * step;
    shot.y += shot.vy * step;
    if (shot.scored && shot.y < FLOOR - 1 && !shot.down) {
      // The net takes the speed out of it.
      shot.x = HOOP[0];
      shot.vy = Math.min(shot.vy, 24);
    }
    const board = HOOP[0] + 5 - SMALL;
    if (shot.vx > 0 && shot.x > board && shot.x < board + 2 && shot.y > HOOP[1] - 8 && shot.y < HOOP[1] + 2) {
      shot.x = board;
      shot.vx *= -0.45;
    }
    if (!shot.scored && shot.vy > 0 && above < HOOP[1] && shot.y >= HOOP[1]) {
      const off = shot.x - HOOP[0];
      if (Math.abs(off) < 2.4) {
        Object.assign(shot, { scored: true, x: HOOP[0], vx: 0 });
        own.scored = clock;
        addPoints(own);
      } else if (Math.abs(off) < 5) {
        shot.vy *= -0.45;
        shot.vx = Math.sign(off) * Math.max(9, Math.abs(shot.vx) * 0.5);
      }
    }
    if (shot.vy > 0 && shot.y > FLOOR) {
      if (shot.scored && !shot.down) shot.vx = -14;
      if (!shot.scored) lose(own);
      shot.down = true;
      shot.y = FLOOR;
      shot.vy *= -0.6;
    }
  }
};

const lose = (own: Game) => Object.assign(own, { points: 0, lost: true });

/** The word at the start of a game. It goes away when someone takes the ball. */
const invite = (c: Context, own: Game) => {
  const t = clock - own.at - 0.25;
  if (t < 0 || own.pull || own.touched > own.at) return;
  write(c, 'PLAY!'.slice(Math.max(0, Math.floor((t - 1.5) / 0.06)), Math.ceil(t / 0.06)), -21, -14, 2);
};

/**
 * The points and the best score, below the floor, where the ball does not fly. The points come with the first
 * basket, and the best score after the first miss.
 */
const scores = (c: Context, own: Game) => {
  if (own.over) return;
  if (own.points) write(c, String(own.points), -11, GROUND + 3);
  const most = `BEST ${best.get()}`;
  if (own.lost && best.get()) write(c, most, 31 - rowsOf(most)[0].length, GROUND + 3);
};

const play = (c: Context, own: Game, dot: number) => {
  const { shot } = own;
  if (shot) {
    fly(own, shot);
    if (Math.abs(shot.x) > 40 || clock - shot.at > 2.6) {
      if (!shot.scored) lose(own);
      own.shot = undefined;
      own.touched = own.since = clock;
      // A new ball comes from the side.
      own.from = { x: -38, y: FLOOR, r: SMALL };
    }
  } else if (!own.pull && !own.over && clock - own.touched > IDLE) own.over = clock;

  const leaving = own.over ? ramp(clock, own.over, 0.5) : 0;
  hoop(c, mix(awayAt(own.t) * (1 - ramp(clock, own.at, 0.5)), 16, leaving), clock - own.scored);
  // The player goes out from top to bottom.
  const wiped = (clock - own.at) / 0.3;
  if (wiped < 1 && own.t > 1.6 && own.t < LEAVE + 0.8) {
    c.save();
    c.beginPath();
    c.rect(-40, mix(-17, 12, wiped), 80, 40);
    c.clip();
    player(c, own.t, dot);
    c.restore();
  }

  invite(c, own);
  scores(c, own);

  const after = clock - own.scored - 0.15;
  const letters = after < 1.6 ? Math.floor(after / 0.09) : 0;
  if (letters > 0) write(c, '+3'.slice(0, letters), HOOP[0] - 16, HOOP[1] - 5);

  const now = own.shot ? { x: own.shot.x, y: own.shot.y, r: SMALL } : waiting(own);
  if (own.pull && Math.hypot(...own.pull) > 2.5) {
    // The first part of the way that the ball will take.
    const { vx, vy } = throwOf(now.x, now.y, own.pull);
    for (let k = 1; k <= 10; k++) {
      const time = 0.03 + k * 0.055;
      c.fillRect(Math.round(now.x + vx * time - 0.5), Math.round(now.y + vy * time + (GRAVITY * time * time) / 2 - 0.5), 1, 1);
    }
  }
  if (Math.abs(now.x) < 36)
    ballOf(c, { x: mix(now.x, BIG.x, leaving), y: mix(now.y, BIG.y, leaving), r: mix(now.r, BIG.r, leaving) }, 0, 0, 0);
};

const draw = (c: Context, time: number, dot: number) => {
  clock = time;
  inDots(c, dot);
  if (game?.over && clock - game.over > 0.55) {
    game = undefined;
    began = clock;
  }
  if (game) return play(c, game, dot);
  const t = (clock - began) % LOOP;
  const since = SHOTS.map((shot) => t - scoreOf(shot)).filter((s) => s > 0).at(-1) ?? 9;
  hoop(c, awayAt(t), since);
  if (t > 1.6 && t < LEAVE + 0.8) player(c, t, dot);
  reading(c, t);
  ball(c, t);
};

export default { draw, still: 9.75, follow: 14, hands } satisfies Picture;
