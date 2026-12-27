/**
 * The game of the page that does not exist: a brick breaker, where every dot of the 404 is a brick. The ball takes a
 * round bite out of the numbers, and small pieces that are left alone fall down. Some bites drop a power-up. When the
 * whole 404 is gone, the page is found, and a new 404 comes with a faster ball.
 *
 * Places are in dots, and speeds in dots per second. All moments are on the clock of the picture.
 */
import { bestOf } from '../best';
import { TAU, clamp, limit, mix } from '../math';
import { middle, rowsOf, write } from '../drawing/letters';
import { type Context, clearing, ramp, stamp } from '../drawing/tools';

/** The 404: 55 dots wide, and its left side is at -27. */
const LEFT = -27;
const WIDE = 55;
const HIGH = 21;
/** Tells if a point is in a rectangle with round corners, around 0, 0. */
const inRound = (x: number, y: number, w: number, h: number, r: number) => {
  const [dx, dy] = [Math.max(0, Math.abs(x) - w / 2 + r), Math.max(0, Math.abs(y) - h / 2 + r)];
  return Math.abs(x) < w / 2 && Math.abs(y) < h / 2 && Math.hypot(dx, dy) < r;
};
const inFour = (x: number, y: number) =>
  (x >= 0 && x < 4 && y < 15) || (x >= 0 && x < 15 && y >= 11 && y < 15) || (x >= 9 && x < 13);
const inZero = (x: number, y: number) => inRound(x, y, 15, HIGH, 7.5) && !inRound(x, y, 7, HIGH - 8, 3.5);
const wall = () =>
  Array.from({ length: WIDE * HIGH }, (_, i) => {
    const [x, y] = [i % WIDE, Math.floor(i / WIDE)];
    return inFour(x, y) || inZero(x - 27, y - 10) || inFour(x - 40, y);
  });

const STEP = 1 / 240;
const BALL = 1.3;
const BITE = 2.9;
const PADDLE = { usual: 11, wide: 19, high: 2 };
/** The ball waits this long on the paddle, and then it goes by itself. */
const WAIT = 1.4;
const BALLS = 3;
const MOST_BALLS = 6;
/** A piece with fewer dots than this does not hold. */
const CRUMB = 12;
/** With fewer dots than this, the paddle aims a little, or the last ones take too long. */
const FEW = 130;
/** So few cannot hold on at all, and the rest of the 404 falls down. */
const LAST = 24;
/** A power-up comes each time that this many dots are gone. */
const EACH = 48;
const FOUND = 1.7;
const OVER = 4;

const POWERS = {
  WIDE: { icon: ['.#...#.', '##...##', '#######', '##...##', '.#...#.'], length: 12 },
  MULTI: { icon: ['...#...', '..###..', '...#...', '.#...#.', '###.###', '.#...#.'], length: 0 },
  FIRE: { icon: ['...#...', '..##.#.', '.####.#', '.######', '.##.##.', '..###..'], length: 5 },
  LASER: { icon: ['...#...', '..###..', '.#.#.#.', '...#...', '...#...', '#######'], length: 6 },
  SLOW: { icon: ['.#####.', '..###..', '...#...', '..#.#..', '.#####.'], length: 8 },
  LIFE: { icon: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], length: 0 },
} satisfies Record<string, { icon: string[]; length: number }>;
type Power = keyof typeof POWERS;

interface Moving {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

const best = bestOf('404-best');

/** One game, from the first ball to the last. */
export class Breaker {
  private bricks = wall();
  private left = this.bricks.filter(Boolean).length;
  private paddle: number;
  private grabbed?: number;
  /** `dx` and `dy` are the direction, with a length of 1. */
  private balls: Moving[] = [];
  private crumbs: Moving[] = [];
  private bolts: { x: number; y: number }[] = [];
  private drops: { x: number; y: number; power: Power }[] = [];
  /** When each power ends. */
  private until: Partial<Record<Power, number>> = {};
  private caught?: { power: Power; at: number };
  private eaten = 0;
  /** When a ball hit the numbers for the last time. */
  private hit = 0;
  private fired = 0;
  private spare = BALLS - 1;
  private level = 0;
  private points = 0;
  /** When the ball came to the paddle, while it waits there. */
  private waiting: number | undefined;
  /** When this 404 came. */
  private fresh: number;
  private found?: number;
  private over?: number;
  private last: number;
  /** The dots that can be filled. The right and the bottom are the first ones outside. */
  private field = { left: -32, right: 32, top: -20, bottom: 20 };

  constructor(private clock: number, x: number) {
    this.paddle = x;
    this.waiting = this.fresh = this.last = clock;
  }

  /** The game is over, and its score was there for long enough. */
  get gone() {
    return this.over !== undefined && this.clock - this.over > OVER;
  }
  /** Someone can start again, but not with a press that was still for the last ball. */
  get again() {
    return this.over !== undefined && this.clock - this.over > 0.7;
  }
  get playing() {
    return this.over === undefined;
  }

  /** The paddle goes to a place. */
  move(x: number) {
    if (this.playing) this.paddle = x;
    this.hold();
  }
  /** The paddle follows a finger from the place where it is. */
  pull(x: number) {
    this.grabbed ??= this.paddle;
    this.move(this.grabbed + x);
  }
  release() {
    this.grabbed = undefined;
    if (this.waiting !== undefined && this.clock - this.fresh > 0.6) this.launch();
  }

  private has(power: Power) {
    return (this.until[power] ?? -1) > this.clock;
  }
  private get size() {
    return this.has('WIDE') ? PADDLE.wide : PADDLE.usual;
  }
  /** There is a line for the score above the numbers. A phone on its side has no room for it. */
  private get roomy() {
    return this.field.bottom - this.field.top >= 38;
  }
  private get top() {
    return this.field.top + (this.roomy ? 7 : 1);
  }
  private get floor() {
    return this.field.bottom - PADDLE.high;
  }
  private get speed() {
    return Math.min(50, 30 + 4 * this.level) * (this.has('SLOW') ? 0.6 : 1);
  }
  private hold() {
    const half = this.size / 2;
    this.paddle = limit(this.paddle, this.field.left + half, this.field.right - half);
  }

  private launch() {
    this.waiting = undefined;
    // Away from the nearer side, so that the first way is long.
    const angle = this.paddle > 0 ? -0.45 : 0.45;
    this.balls = [{ x: this.paddle, y: this.floor - BALL, dx: Math.sin(angle), dy: -Math.cos(angle) }];
  }

  private brickAt(x: number, y: number) {
    return x >= 0 && x < WIDE && y >= 0 && y < HIGH && this.bricks[y * WIDE + x];
  }
  /** The dot of the numbers that a ball touches. */
  private touched(x: number, y: number, r: number) {
    const [bx, by] = [x - LEFT, y - this.top];
    for (let j = Math.floor(by - r); j <= by + r; j++)
      for (let i = Math.floor(bx - r); i <= bx + r; i++) {
        if (!this.brickAt(i, j)) continue;
        if (Math.hypot(bx - limit(bx, i, i + 1), by - limit(by, j, j + 1)) < r) return { i, j };
      }
  }

  private take(i: number, j: number, push: number) {
    this.bricks[j * WIDE + i] = false;
    this.left--;
    this.points++;
    this.eaten++;
    this.crumbs.push({ x: LEFT + i + 0.5, y: this.top + j + 0.5, dx: (Math.random() - 0.5) * push, dy: -Math.random() * push });
  }
  private bite(i: number, j: number, r: number) {
    for (let y = Math.ceil(j - r); y <= j + r; y++)
      for (let x = Math.ceil(i - r); x <= i + r; x++) if (Math.hypot(x - i, y - j) <= r && this.brickAt(x, y)) this.take(x, y, 22);
    this.hit = this.clock;
    this.crumble();
    if (this.eaten >= EACH && this.left) {
      this.eaten -= EACH;
      const all = Object.keys(POWERS) as Power[];
      this.drops.push({ x: LEFT + i, y: this.top + j, power: all[Math.floor(Math.random() * all.length)] });
    }
    if (this.left) return;
    this.found = this.clock;
    best.offer(this.points);
    this.calm();
  }
  /** Small pieces that lost the others fall down. */
  private crumble() {
    const few = this.left < LAST;
    const seen = new Set<number>();
    this.bricks.forEach((brick, start) => {
      if (!brick || seen.has(start)) return;
      const piece = [start];
      seen.add(start);
      for (const at of piece) {
        const [x, y] = [at % WIDE, Math.floor(at / WIDE)];
        for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
          const next = j * WIDE + i;
          if (!this.brickAt(i, j) || seen.has(next)) continue;
          seen.add(next);
          piece.push(next);
        }
      }
      if (piece.length < CRUMB || few) piece.forEach((at) => this.take(at % WIDE, Math.floor(at / WIDE), 4));
    });
  }

  /** Nothing moves any more, except what falls. */
  private calm() {
    this.balls = [];
    this.bolts = [];
    this.drops = [];
    this.until = {};
    this.caught = undefined;
  }

  private use(power: Power) {
    this.caught = { power, at: this.clock };
    const { length } = POWERS[power];
    if (length) this.until[power] = this.clock + length;
    if (power === 'WIDE') this.hold();
    if (power === 'LIFE') this.spare = Math.min(4, this.spare + 1);
    if (power !== 'MULTI') return;
    const more = this.balls.flatMap((ball) =>
      [-0.45, 0.45].map((turn) => {
        const angle = Math.atan2(ball.dx, -ball.dy) + turn;
        const up = Math.cos(angle);
        // Never flat, or it would go from side to side for ever.
        const dy = -(Math.sign(up) || 1) * Math.max(0.4, Math.abs(up));
        return { ...ball, dx: (Math.sign(Math.sin(angle)) || 1) * Math.sqrt(1 - dy * dy), dy };
      }),
    );
    this.balls = [...this.balls, ...more].slice(0, MOST_BALLS);
  }

  /** The place on the paddle gives the direction. */
  private bounce(ball: Moving) {
    let angle = clamp((ball.x - this.paddle) / (this.size + 2 * BALL) + 0.5) * 2 - 1;
    if (this.left < FEW) {
      // More and more, while nothing gets hit.
      let nearest = 0.24 + 0.08 * Math.max(0, this.clock - this.hit - 2);
      const wanted = angle;
      this.bricks.forEach((brick, at) => {
        if (!brick) return;
        const to = Math.atan2(LEFT + (at % WIDE) + 0.5 - ball.x, ball.y - this.top - Math.floor(at / WIDE) - 0.5);
        if (Math.abs(to) > 1.05 || Math.abs(to - wanted) >= nearest) return;
        nearest = Math.abs(to - wanted);
        angle = to;
      });
    }
    ball.dx = Math.sin(angle);
    ball.dy = -Math.cos(angle);
    ball.y = this.floor - BALL;
  }

  private fly(ball: Moving) {
    const { left, right, top } = this.field;
    const far = this.speed * STEP;
    const fire = this.has('FIRE');
    for (const way of ['x', 'y'] as const) {
      const turn = way === 'x' ? 'dx' : 'dy';
      const before = ball[way];
      ball[way] += ball[turn] * far;
      const brick = this.touched(ball.x, ball.y, BALL);
      if (!brick) continue;
      this.bite(brick.i, brick.j, BITE);
      if (fire) continue;
      ball[way] = before;
      ball[turn] *= -1;
    }
    if (ball.x < left + BALL) ball.dx = Math.abs(ball.dx);
    if (ball.x > right - BALL) ball.dx = -Math.abs(ball.dx);
    if (ball.y < top + BALL) ball.dy = Math.abs(ball.dy);
    const over = ball.y + BALL - this.floor;
    if (ball.dy > 0 && over >= 0 && over < 1.5 && Math.abs(ball.x - this.paddle) < this.size / 2 + BALL) this.bounce(ball);
  }

  private step() {
    const { bottom } = this.field;
    if (this.waiting !== undefined && this.clock - this.waiting > WAIT) this.launch();
    for (const ball of [...this.balls]) if (this.found === undefined) this.fly(ball);

    if (this.has('LASER') && this.balls.length && this.clock - this.fired > 0.32) {
      this.fired = this.clock;
      const side = this.size / 2 - 0.5;
      this.bolts.push({ x: this.paddle - side, y: this.floor }, { x: this.paddle + side, y: this.floor });
    }
    this.bolts = this.bolts.filter((bolt) => {
      bolt.y -= 62 * STEP;
      const brick = this.touched(bolt.x, bolt.y, 0.5);
      if (brick) this.bite(brick.i, brick.j, 1);
      return !brick && bolt.y > this.field.top;
    });
    this.drops = this.drops.filter((drop) => {
      drop.y += 11 * STEP;
      const caught = Math.abs(drop.x - this.paddle) < this.size / 2 + 3.5 && drop.y + 3 > this.floor && drop.y < bottom;
      if (caught) this.use(drop.power);
      return !caught && drop.y < bottom + 4;
    });
    // The last brick can go with a laser, and then there is nothing left to lose.
    if (this.found !== undefined) return this.calm();

    if (this.waiting !== undefined || !this.balls.length) return;
    this.balls = this.balls.filter(({ y }) => y < bottom + 3);
    if (this.balls.length) return;
    this.calm();
    if (this.spare) {
      this.spare--;
      this.waiting = this.clock;
    } else {
      this.over = this.clock;
      best.offer(this.points);
    }
  }

  private next() {
    this.level++;
    this.bricks = wall();
    this.left = this.bricks.filter(Boolean).length;
    this.eaten = 0;
    this.found = undefined;
    this.waiting = this.fresh = this.clock;
  }

  draw(c: Context, now: number, dot: number) {
    const cols = Math.round(c.canvas.width / dot);
    const rows = Math.round(c.canvas.height / dot);
    // The outer line of dots stays empty.
    this.field = {
      left: 1 - Math.floor(cols / 2),
      right: cols - 1 - Math.floor(cols / 2),
      top: 1 - Math.floor(rows / 2),
      bottom: rows - 1 - Math.floor(rows / 2),
    };
    c.setTransform(dot, 0, 0, dot, Math.floor(cols / 2) * dot, Math.floor(rows / 2) * dot);
    this.hold();

    for (; this.last + STEP <= now; this.last += STEP) {
      this.clock = this.last + STEP;
      if (this.playing) this.step();
      for (const crumb of this.crumbs) {
        crumb.dy += 80 * STEP;
        crumb.x += crumb.dx * STEP;
        crumb.y += crumb.dy * STEP;
      }
    }
    this.crumbs = this.crumbs.filter(({ y }) => y < this.field.bottom + 1);
    if (this.found !== undefined && this.clock - this.found > FOUND) this.next();
    this.paint(c);
  }

  private paint(c: Context) {
    const { left, right, top, bottom } = this.field;
    for (const { x, y } of this.crumbs) c.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    if (this.over !== undefined) return this.result(c, this.clock - this.over);

    // The first 404 goes up from its place on the page, and the others come from above.
    const from = this.level ? top - HIGH - 2 : -10;
    const y = Math.round(mix(from, this.top, ramp(this.clock, this.fresh, 0.55)));
    this.bricks.forEach((brick, at) => brick && c.fillRect(LEFT + (at % WIDE), y + Math.floor(at / WIDE), 1, 1));

    if (this.roomy) {
      write(c, String(this.points), left + 1, top);
      for (let i = 0; i < this.spare; i++) c.fillRect(right - 3 - i * 4, top + 1, 2, 2);
      const { power, at } = this.caught ?? { power: '', at: -9 };
      if (this.clock - at < 1.3) write(c, power.slice(0, Math.ceil((this.clock - at) / 0.05)), middle(power), top);
    }
    if (this.found !== undefined) {
      const word = 'FOUND!';
      write(c, word.slice(0, Math.ceil((this.clock - this.found) / 0.07)), -rowsOf(word)[0].length, -5, 2);
    }

    for (const { x, y } of this.bolts) c.fillRect(Math.floor(x), Math.round(y) - 3, 1, 3);
    for (const { x, y, power } of this.drops) {
      const { icon } = POWERS[power];
      const [atX, atY] = [Math.round(x) - 3, Math.round(y) - 3];
      clearing(c, () => c.fillRect(atX - 1, atY - 1, 9, icon.length + 2));
      stamp(c, icon, atX, atY);
    }

    // It comes from below, and blinks before it gets small again.
    const rise = Math.round(mix(4, 0, this.level ? 1 : ramp(this.clock, this.fresh, 0.4)));
    const ends = (this.until.WIDE ?? 0) - this.clock;
    const size = ends > 0 && ends < 1.5 && Math.floor(ends * 8) % 2 ? PADDLE.usual : this.size;
    const start = Math.round(this.paddle - size / 2);
    c.fillRect(start, this.floor + rise, size, PADDLE.high);
    if (this.has('LASER')) for (const x of [start, start + size - 1]) c.fillRect(x, this.floor - 2, 1, 2);

    const balls = this.waiting !== undefined ? [{ x: this.paddle, y: this.floor - BALL + rise, dx: 0, dy: 0 }] : this.balls;
    const fire = this.has('FIRE');
    for (const { x, y, dx, dy } of balls) {
      if (y - BALL > bottom) continue;
      clearing(c, () => {
        c.beginPath();
        c.arc(x, y, BALL + 0.9, 0, TAU);
        c.fill();
      });
      c.beginPath();
      c.arc(x, y, BALL, 0, TAU);
      c.fill();
      // A ball on fire has a tail.
      if (fire) for (let k = 2; k < 6; k++) c.fillRect(Math.floor(x - dx * k * 1.2), Math.floor(y - dy * k * 1.2), 1, 1);
    }
  }

  /** The score at the end, and the best one below it. */
  private result(c: Context, t: number) {
    const points = String(this.points);
    write(c, points.slice(0, Math.ceil(t / 0.08)), -rowsOf(points)[0].length, -9, 2);
    const most = `BEST ${best.get()}`;
    write(c, most.slice(0, Math.max(0, Math.ceil((t - 0.4) / 0.05))), middle(most), 6);
  }
}
