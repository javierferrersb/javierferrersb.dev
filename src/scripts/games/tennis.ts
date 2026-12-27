/**
 * The game of Hércules: tennis from above, against the machine. Whoever gets four points wins a game, and at 40:40 the
 * next point decides. Each game that the visitor wins takes them one place up in the ranking, to a better machine.
 *
 * It opens with the ball of the picture, which gets large, spins, and goes to the hand of the player who serves.
 */
import { write, rowsOf } from '../drawing/letters';
import { type Seam, sphere } from '../drawing/sphere';
import { type Context, clearing, ramp } from '../drawing/tools';
import { TAU, clamp, limit, mix } from '../math';
import { Game } from './playable';

/** The court lies on its side: the visitor is on the left. */
const COURT = { left: -29, right: 29, top: -9, bottom: 15 };
const MIDDLE = (COURT.top + COURT.bottom) / 2;
/** Where the players stand, and where they hit the ball, in front of them. */
const STAND = 29;
const BASE = 25;
/** How far to the side a player gets a ball. */
const REACH = 5.6;
const POINTS = ['0', '15', '30', '40'];
/** The machines at places 3, 2 and 1: how fast they run, and how far they misjudge a ball. */
const MACHINES = [
  { run: 14, wrong: 7.6 },
  { run: 18, wrong: 6.9 },
  { run: 23, wrong: 6.4 },
];
const BOARD = 2.3;
/** The racket goes back this long before the ball comes, and to the front in the last moment. In seconds. */
const BACK = 0.5;
const SWING = 0.13;
const THROUGH = 0.45;
/** The angle of the racket behind the player. 0 is straight to the net. */
const BEHIND = 2.2;
/** From the shoulder to the middle of the strings, at rest. */
const ARM = 5.5;
/** The one who serves throws the ball up for so long. */
const TOSS = 0.45;
/** The size of the ball near the ground. */
const LOW = 1.35;
/** The opening: the ball gets large, spins, and gets small again. */
const OPEN = { large: 0.45, small: 1.35, end: 1.85 };

/** The seam of a tennis ball is one line. */
const SEAM: Seam = Array.from({ length: 73 }, (_, i) => {
  const a = (i / 72) * TAU;
  return [0.72 * Math.cos(a) + 0.28 * Math.cos(3 * a), 0.72 * Math.sin(a) - 0.28 * Math.sin(3 * a), 2 * Math.sqrt(0.72 * 0.28) * Math.sin(2 * a)];
});

/** What the picture gives to the opening: the place of its ball, and everything else in it. */
interface Opening {
  ball: [number, number];
  picture: (c: Context, dot: number) => void;
}
/** How a player swings. `way` is 1 for the one who looks to the right. */
interface Swing {
  way: number;
  /** Which side of the body the ball comes to, from -1 to 1, so that the racket can change sides softly. */
  side: number;
  /** The last stroke: when, and how far to the side. */
  hit: number;
  off: number;
}

export class Tennis extends Game {
  private you = MIDDLE;
  private machine = MIDDLE;
  private grabbed = MIDDLE;
  /** The ball goes from the place where it was hit to `goal`, its height at the other baseline. `way` is 1 to the right. */
  private ball = { x: -BASE, y: MIDDLE, from: MIDDLE, goal: MIDDLE, way: 1, speed: 0 };
  /** The ball waits at the racket that serves until then. */
  private serve: number;
  private yours = true;
  private score = [0, 0];
  private level = 0;
  private rally = 0;
  private wrong = 0;
  /** The ranking shows since then. */
  private board?: number;
  private began: number;
  private swings: Swing[] = [1, -1].map((way) => ({ way, side: way, hit: -9, off: 0 }));

  constructor(now: number, private opening?: Opening) {
    super(now);
    this.began = now;
    this.serve = now + 1.1 + (opening ? OPEN.end : 0);
  }

  move(_x: number, y: number) {
    this.you = limit(y, COURT.top + 2, COURT.bottom - 2);
  }
  press() {
    this.grabbed = this.you;
  }
  drag(_x: number, y: number) {
    this.move(0, this.grabbed + y);
  }

  private hit(way: number, goal: number) {
    const { ball } = this;
    Object.assign(ball, { way, goal, from: ball.y, x: -way * BASE });
    ball.speed = Math.min(95, (44 + 5 * this.level) * 1.06 ** this.rally++);
    this.wrong = (Math.random() * 2 - 1) * MACHINES[this.level].wrong;
  }
  /** The machine plays to the side where the visitor is not, most of the time. */
  private aim() {
    const side = Math.random() < 0.7 ? Math.sign(MIDDLE - this.you) || 1 : Math.sign(Math.random() - 0.5);
    return MIDDLE + side * (3 + 7 * Math.random());
  }

  private point(won: boolean) {
    this.score[won ? 0 : 1]++;
    this.rally = 0;
    this.ball.speed = 0;
    this.serve = this.now + 1;
    if (Math.max(...this.score) < 4) return;
    if (!won) this.ending = [`NO ${4 - this.level}`, 'MACHINE WINS'];
    else {
      this.level++;
      this.board = this.now;
      this.score = [0, 0];
      this.yours = !this.yours;
      this.serve = this.now + BOARD + 0.9;
    }
  }

  private step(passed: number) {
    const { ball } = this;
    if (!ball.speed) {
      const way = this.yours ? 1 : -1;
      const up = ramp(this.now, this.serve - TOSS, TOSS);
      // It lies in the hand without the racket, and then it goes up in front of the player.
      ball.x = mix(-way * (STAND - 2), -way * BASE, up);
      ball.y = (this.yours ? this.you : this.machine) + way * mix(-3.5, 3, up);
      this.chase(MIDDLE, passed);
      if (this.now < this.serve) return;
      this.stroke(this.yours ? 0 : 1, way * 3);
      this.hit(way, this.yours ? MIDDLE + (Math.random() - 0.5) * 16 : this.aim());
    }
    this.chase(ball.way > 0 ? ball.goal + this.wrong : MIDDLE, passed);
    const before = ball.x;
    ball.x += ball.way * ball.speed * passed;
    ball.y = mix(ball.from, ball.goal, (ball.x * ball.way + BASE) / (2 * BASE));
    const line = ball.way * BASE;
    if (before * ball.way < BASE && ball.x * ball.way >= BASE) {
      const off = ball.goal - (ball.way > 0 ? this.machine : this.you);
      this.stroke(ball.way > 0 ? 1 : 0, off);
      if (Math.abs(off) < REACH) {
        ball.x = line;
        ball.y = ball.goal;
        // The place on the racket gives the direction, as on a real one that comes early or late.
        this.hit(-ball.way, ball.way > 0 ? this.aim() : MIDDLE + (off / REACH) * 11);
      }
    }
    if (Math.abs(ball.x) > 33) this.point(ball.x > 0);
  }
  private stroke(player: number, off: number) {
    Object.assign(this.swings[player], { hit: this.now, off: limit(off, -REACH, REACH) });
  }
  /** The angle of a racket, where 0 is straight to the net, and how far it is from the shoulder. */
  private racket(player: number, passed: number): [number, number] {
    const swing = this.swings[player];
    const { ball } = this;
    const own = player ? this.machine : this.you;
    const serves = !ball.speed && this.yours === !player;
    const comes = ball.speed && ball.way !== swing.way;
    /** How long until the ball is there. After it went past, that is below 0. */
    const left = serves ? this.serve - this.now : comes ? (BASE - ball.x * ball.way) / ball.speed : 9;
    const off = serves ? 3 * swing.way : limit(ball.goal - own, -REACH, REACH);
    const ready = 0.7 * swing.way;
    // The strings are where the ball will be.
    const front = (far: number) => [Math.atan2(far, STAND - BASE), Math.hypot(far, STAND - BASE)];

    const since = this.now - swing.hit;
    if (since < THROUGH) {
      const [angle, long] = front(swing.off);
      const across = angle - Math.sign(swing.off || 1) * 1.8 * Math.sin((Math.min(1, since / 0.2) * Math.PI) / 2);
      const home = ramp(since, 0.22, THROUGH - 0.22);
      return [mix(across, ready, home), mix(long, ARM, ramp(since, 0, 0.2))];
    }
    const near = left < BACK && left >= 0;
    swing.side += ((near ? Math.sign(off || 1) : swing.way) - swing.side) * (1 - Math.exp(-passed / 0.06));
    if (!near) return [ready, ARM];
    const behind = mix(ready, BEHIND * swing.side, ramp(BACK - left, 0, 0.3));
    if (left > SWING) return [behind, ARM];
    const [angle, long] = front(off);
    const k = 1 - left / SWING;
    return [mix(behind, angle, k * k), mix(ARM, long, k)];
  }
  /** The machine goes to a place, as fast as it can. */
  private chase(to: number, passed: number) {
    const far = MACHINES[this.level].run * passed;
    this.machine += limit(to - this.machine, -far, far);
  }

  /** The ball of the picture gets large and spins, the picture goes away, and the court comes. */
  private open(c: Context, dot: number, { ball, picture }: Opening) {
    const t = this.now - this.began;
    const window = (x: number, y: number, w: number, h: number, inside: () => void) => {
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      inside();
      c.restore();
    };
    const wiped = t / (0.8 * OPEN.large);
    if (wiped < 1) window(-60, mix(-20, 20, wiped), 120, 40, () => picture(c, dot));

    this.step(0);
    const come = ramp(t, OPEN.small, OPEN.end - OPEN.small);
    if (come) window(-40 * come, -20, 80 * come, 40, () => this.court(c, 0, false));
    const go = ramp(t, 0, OPEN.large);
    const place = {
      x: mix(ball[0] * (1 - go), this.ball.x, come),
      y: mix(ball[1] * (1 - go), this.ball.y, come),
      r: mix(mix(2.8, 13, go), LOW, come),
    };
    // It spins fast at first, and slower and slower.
    const spin = TAU * 1.9 * (1 - (1 - clamp(t / OPEN.end)) ** 2);
    const lean = 0.3 * ramp(t, 0.1, 0.4);
    sphere(c, place, [SEAM], spin, 0.5 + lean * Math.cos(t * 4), lean * Math.sin(t * 4));
  }

  protected play(c: Context, passed: number, dot: number) {
    if (this.opening && this.now - this.began < OPEN.end) return this.open(c, dot, this.opening);
    if (this.board !== undefined) {
      if (this.now - this.board < BOARD) return this.ranking(c, this.now - this.board);
      if (this.level === MACHINES.length) return void (this.ending = ['NO 1!', 'YOU WIN']);
      this.board = undefined;
    }
    this.step(passed);
    this.court(c, passed);
  }

  private court(c: Context, passed: number, ball = true) {
    const { left, right, top, bottom } = COURT;
    c.globalAlpha = 0.42;
    for (const y of [top, bottom]) c.fillRect(left, y, right - left + 1, 1);
    for (const x of [left, right, -14, 14]) c.fillRect(x, top, 1, bottom - top + 1);
    c.fillRect(-14, MIDDLE, 29, 1);
    c.globalAlpha = 1;
    for (let y = top - 1; y <= bottom + 1; y += 2) c.fillRect(0, y, 1, 1);

    const [own, other] = this.score.map((points) => POINTS[Math.min(3, points)]);
    write(c, `YOU ${own}`, -31, -16);
    const against = `${other} NO ${3 - this.level}`;
    write(c, against, 32 - rowsOf(against)[0].length, -16);

    [this.you, this.machine].forEach((at, i) => this.player(c, at, i, passed));
    if (!ball) return;

    // The ball looks larger when it is high.
    const { x, y, way, speed } = this.ball;
    const along = (x * way + BASE) / (2 * BASE);
    const up = speed ? Math.sin((along / 0.78) * Math.PI) : Math.sin(clamp((this.now - this.serve + TOSS) / TOSS) * Math.PI);
    const r = LOW + 0.9 * Math.max(0, up);
    clearing(c, () => {
      c.beginPath();
      c.arc(x, y, r + 1, 0, TAU);
      c.fill();
    });
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }

  /** A player from above: the head, the shoulders, and the arm with the racket. */
  private player(c: Context, y: number, i: number, passed: number) {
    const { way } = this.swings[i];
    const [angle, long] = this.racket(i, passed);
    const x = -way * STAND;
    clearing(c, () => {
      c.beginPath();
      c.ellipse(x, y, 2.8, 4.4, 0, 0, TAU);
      c.fill();
    });
    c.save();
    c.translate(x, y);
    c.scale(way, 1);
    c.save();
    // The shoulders turn with the arm.
    c.rotate(0.3 * angle);
    c.globalAlpha = 0.5;
    c.beginPath();
    c.ellipse(0, 0, 1.4, 3.6, 0, 0, TAU);
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(0, 0, 1.7, 0, TAU);
    c.fill();

    c.rotate(angle);
    clearing(c, () => {
      c.beginPath();
      c.ellipse(long, 0, 3.6, 3, 0, 0, TAU);
      c.fill();
    });
    c.fillRect(1.7, -0.5, long - 4, 1);
    c.lineWidth = 1.1;
    c.beginPath();
    c.ellipse(long, 0, 2.7, 2, 0, 0, TAU);
    c.stroke();
    c.restore();
  }

  /** The row of the visitor climbs one place. */
  private ranking(c: Context, t: number) {
    const place = 4 - this.level + (1 - ramp(t, 0.5, 0.7));
    [0, 1, 2, 3].forEach((i) => write(c, String(i + 1), -26, -14 + 8 * i));
    const row = (at: number, length: number, mine: boolean) => {
      const y = Math.round(-14 + 8 * at);
      if (mine) clearing(c, () => c.fillRect(-19, y - 1, 48, 7));
      c.globalAlpha = mine ? 1 : 0.5;
      c.beginPath();
      c.arc(-15.5, y + 2.5, 2.4, 0, TAU);
      c.fill();
      c.fillRect(-10, y + 1, length, 3);
      c.globalAlpha = 1;
    };
    // The others make room for the one who climbs.
    for (let i = 0; i < 3; i++) {
      const passed = clamp(i + 2 - place);
      row(i + passed, 30 - 7 * i, false);
    }
    row(place - 1, mix(9, 36, (4 - place) / 3), true);
  }
}
