/**
 * The game of LLMs vs. static bug detectors: bugs come down over the lines of code, and the visitor shoots them, with
 * ChatGPT at their side. It gets as many of its shots right as GPT-4o found bugs in the study: 58.75%. SonarQube flies by
 * in some waves, and gets its 7.5%. The lines of code stop what the bugs drop, until nothing is left of them.
 */
import { bestOf } from '../best';
import { middle, rowsOf, write } from '../drawing/letters';
import { type Context, clearing, ramp, stamp } from '../drawing/tools';
import { clamp, limit } from '../math';
import { Game, points } from './playable';

export const RIGHT = { gpt: 0.5875, sonar: 0.075 };

/** A bug, with its legs in two positions. The large one has twice this size. */
const BUG = [
  ['#...#', '.###.', '#####', '#.#.#'],
  ['.#.#.', '.###.', '#####', '.#.#.'],
];
const BOSS = [
  ['..#.#..', '#..#..#', '.#####.', '#.###.#', '.#####.', '#.###.#'],
  ['.#...#.', '..###..', '#######', '..###..', '#######', '.#.#.#.'],
];
const SHIP = ['....#....', '...###...', '.#######.', '#########', '##.###.##'];
/** The logo of OpenAI */
const GPT = [
  '...###....',
  '..#..####.',
  '.##.#.#.#.',
  '#.####.##.',
  '#.##..#..#',
  '#..#..##.#',
  '.##.####.#',
  '.#.#.#.##.',
  '.####..#..',
  '....###...',
];
/** Three waves, as in the logo of SonarQube */
const SONAR = ['#####...', '.....##.', '###....#', '...##..#', '##...#..', '..#..#.#', '..#...##'];

/** From one bug to the next. The space between two of them is free, for the shots that miss. */
const PITCH = { x: 8, y: 5 };
const WIDE = 5;
const SIDE = 31;
/** The middle of a ship stays inside of this. */
const EDGE = 28;
/** The lines of code: where each part starts, and its length. They are two dots high. */
const CODE = { y: 5, parts: [[-29, 5], [-22, 9], [-8, 12], [7, 6], [16, 13]] };
/** The top of the ships. When a bug gets there, it is over. */
const GROUND = 11;
const SHOT = 58;
const LIVES = 3;
/** Seconds between two shots */
const EVERY = { you: 0.42, gpt: 0.95, sonar: 0.7 };
/** After a hit, nothing can happen to the visitor for so long. */
const SAFE = 1.8;
const WAIT = 1.5;

type Who = 'you' | 'gpt' | 'sonar';
interface Bug {
  /** From the corner of the swarm */
  x: number;
  y: number;
  /** How many shots it still takes */
  strong: number;
  hurt: number;
}
interface Shot {
  x: number;
  y: number;
  by: Who;
  /** A shot of a helper follows its bug, or the free space beside it. */
  goal?: Bug;
  beside?: number;
}

const best = bestOf('invaders-best');

export class Invaders extends Game {
  // There is more to read at the end, and the bars grow first.
  readonly stay = 8;
  readonly again = 1.4;
  private you = 0;
  private grabbed = 0;
  private lives = LIVES;
  private hit = -9;
  private fired = 0;
  private wave = 0;
  /** The next wave comes then. */
  private next: number;
  private boss = false;
  private bugs: Bug[] = [];
  private swarm = { x: 0, y: 0, way: 1 };
  private shots: Shot[] = [];
  private drops: { x: number; y: number }[] = [];
  private dropped = 0;
  private bursts: { x: number; y: number; at: number }[] = [];
  private code = new Set<string>();
  /** How many bugs each one got. */
  private got = { you: 0, gpt: 0, sonar: 0 };
  private gpt = { x: -40, v: 0, goal: undefined as Bug | undefined, fired: 0, away: -9 };
  private sonar?: { x: number; way: number; fired: number };

  constructor(now: number) {
    super(now);
    this.next = now + WAIT;
    this.gpt.fired = now + WAIT + 0.6;
  }

  move(x: number) {
    this.you = limit(x, -EDGE, EDGE);
  }
  press() {
    this.grabbed = this.you;
  }
  drag(x: number) {
    this.move(this.grabbed + x);
  }

  private come() {
    this.wave++;
    this.boss = this.wave % 3 === 0;
    const cols = this.boss ? 1 : Math.min(6, 4 + this.wave);
    const rows = this.boss ? 1 : this.wave < 4 ? 2 : 3;
    this.bugs = Array.from({ length: cols * rows }, (_, i) => ({
      x: (i % cols) * PITCH.x,
      y: Math.floor(i / cols) * PITCH.y,
      strong: this.boss ? 12 + 3 * this.wave : 1,
      hurt: -9,
    }));
    this.swarm = { x: -Math.round((cols * PITCH.x) / 2), y: -10, way: Math.random() < 0.5 ? -1 : 1 };
    this.dropped = this.now + 0.8;
    this.code.clear();
    for (const [start, length] of CODE.parts) for (let i = 0; i < length; i++) for (const y of [0, 1]) this.code.add(`${start + i},${CODE.y + y}`);
    const way = Math.random() < 0.5 ? -1 : 1;
    this.sonar = this.wave % 2 ? undefined : { x: -way * 52, way, fired: 0 };
  }
  private get size() {
    return this.boss ? { w: 14, h: 12 } : { w: WIDE, h: 4 };
  }
  private placeOf(bug: Bug) {
    return { x: Math.round(this.swarm.x) + bug.x, y: this.swarm.y + bug.y };
  }
  /** To the right, down, to the left, down. The fewer they are, the faster they go. */
  private march(passed: number) {
    const { swarm, bugs, size } = this;
    if (!bugs.length) return;
    const most = this.boss ? 1 : Math.min(6, 4 + this.wave) * (this.wave < 4 ? 2 : 3);
    swarm.x += swarm.way * (5 + 0.8 * this.wave + 9 * (1 - bugs.length / most) + (this.boss ? 5 : 0)) * passed;
    const [left, right] = [Math.min(...bugs.map(({ x }) => x)) + swarm.x, Math.max(...bugs.map(({ x }) => x)) + swarm.x + size.w];
    if (swarm.way > 0 ? right > SIDE : left < -SIDE) {
      swarm.way *= -1;
      swarm.y++;
    }
    for (const bug of bugs) {
      const { x, y } = this.placeOf(bug);
      if (y + size.h > GROUND) this.lives = 0;
      // They eat the code that they touch.
      if (y + size.h > CODE.y) for (let i = 0; i < size.w; i++) for (let j = 0; j < size.h; j++) this.code.delete(`${x + i},${y + j}`);
    }
    if (this.now < this.dropped) return;
    this.dropped = this.now + Math.max(0.5, 1.7 - 0.12 * this.wave) * (0.7 + 0.6 * Math.random());
    // Often from the one that is nearest to the visitor.
    const far = (bug: Bug) => Math.abs(this.placeOf(bug).x + size.w / 2 - this.you);
    const from = Math.random() < 0.3 ? bugs.reduce((a, b) => (far(b) < far(a) ? b : a)) : bugs[Math.floor(Math.random() * bugs.length)];
    const { x, y } = this.placeOf(from);
    // The ship fits between the two of the large one.
    for (const i of this.boss ? [0, size.w - 1] : [2]) this.drops.push({ x: x + i, y: y + size.h });
  }

  /** A helper shoots at a bug. If this is not one of its good shots, it goes through the space beside the bug. */
  private aim(by: 'gpt' | 'sonar', x: number, goal: Bug) {
    const right = Math.random() < RIGHT[by];
    this.shots.push({ x, y: 6, by, goal, beside: right ? undefined : Math.random() < 0.5 ? -2 : this.size.w + 1 });
  }
  private wingman(passed: number) {
    const { gpt } = this;
    const since = this.now - gpt.away;
    if (since < 3) {
      gpt.x = -44;
      gpt.v = 0;
      return;
    }
    if (!gpt.goal || !this.bugs.includes(gpt.goal)) gpt.goal = this.bugs[Math.floor(Math.random() * this.bugs.length)];
    let to = gpt.goal ? this.placeOf(gpt.goal).x + this.size.w / 2 + this.swarm.way * 2 : -18;
    // It does not stand in the way of the visitor.
    if (Math.abs(to - this.you) < 11) to = this.you + (gpt.x < this.you ? -11 : 11);
    if (Math.abs(to) > EDGE) to = this.you - Math.sign(to) * 11;
    // Closer than that, it hurries away.
    const close = Math.abs(gpt.x - this.you) < 10;
    // It goes away from what falls on it.
    const danger = this.drops.filter(({ x, y }) => y > -4 && Math.abs(x - gpt.x) < 7).sort((a, b) => b.y - a.y)[0];
    if (danger) to = gpt.x + (Math.sign(gpt.x - danger.x) || 1) * (gpt.x * (gpt.x - danger.x) > 0 && Math.abs(gpt.x) > EDGE - 3 ? -14 : 9);
    const pull = danger || close ? 110 : 30;
    gpt.v += (pull * (to - gpt.x) - 1.8 * Math.sqrt(pull) * gpt.v) * passed;
    gpt.v = limit(gpt.v, -60, 60);
    gpt.x += gpt.v * passed;
    if (!gpt.goal || this.now < gpt.fired || Math.abs(gpt.x) > SIDE) return;
    this.aim('gpt', gpt.x, gpt.goal);
    gpt.goal = undefined;
    gpt.fired = this.now + EVERY.gpt * (0.75 + 0.5 * Math.random());
  }
  private scan(passed: number) {
    const { sonar } = this;
    if (!sonar) return;
    sonar.x += sonar.way * 9 * passed;
    if (Math.abs(sonar.x) > 54) this.sonar = undefined;
    if (!this.bugs.length || this.now < sonar.fired || Math.abs(sonar.x) > SIDE) return;
    sonar.fired = this.now + EVERY.sonar;
    this.aim('sonar', sonar.x, this.bugs[Math.floor(Math.random() * this.bugs.length)]);
  }

  private fly(passed: number) {
    const { size } = this;
    if (this.bugs.length && this.now > this.fired) {
      this.shots.push({ x: this.you, y: GROUND - 1, by: 'you' });
      this.fired = this.now + EVERY.you;
    }
    this.shots = this.shots.filter((shot) => {
      // The bug of a helper can be gone already. Then the shot goes on without it.
      if (shot.goal && !this.bugs.includes(shot.goal)) shot.goal = undefined;
      if (shot.goal) {
        const { x, y } = this.placeOf(shot.goal);
        const left = Math.max(passed, (shot.y - y - size.h) / SHOT);
        shot.x += ((x + (shot.beside ?? size.w / 2) - shot.x) * Math.min(1, (2.5 * passed) / left));
        if (shot.beside !== undefined && shot.y < y + size.h) shot.goal = undefined;
      }
      shot.y -= SHOT * passed;
      const found = this.bugs.find((bug) => {
        // A good shot is only for its own bug, and one that misses is for nobody.
        if (shot.by !== 'you' && bug !== shot.goal) return false;
        if (shot.beside !== undefined) return false;
        const { x, y } = this.placeOf(bug);
        return shot.x > x - 0.6 && shot.x < x + size.w + 0.6 && shot.y < y + size.h && shot.y + SHOT * passed + 2 > y;
      });
      if (!found) return shot.y > -19;
      found.hurt = this.now;
      if (--found.strong > 0) return false;
      const { x, y } = this.placeOf(found);
      this.bursts.push({ x: x + size.w / 2, y: y + size.h / 2, at: this.now });
      this.bugs.splice(this.bugs.indexOf(found), 1);
      this.got[shot.by] += this.boss ? 5 : 1;
      return false;
    });

    const fall = Math.min(26, 12.5 + this.wave);
    this.drops = this.drops.filter((drop) => {
      drop.y += fall * passed;
      const [x, y] = [Math.round(drop.x), Math.round(drop.y)];
      if (this.code.has(`${x},${y}`) || this.code.has(`${x},${y + 1}`)) {
        for (const [i, j] of [[0, 0], [0, 1], [-1, 0], [1, 1], [Math.random() < 0.5 ? -1 : 1, 2]]) this.code.delete(`${x + i},${y + j}`);
        return false;
      }
      if (y > GROUND && y < GROUND + 4 && Math.abs(drop.x - this.you) < 4.6 && this.now - this.hit > SAFE) {
        this.lives--;
        this.hit = this.now;
        this.bursts.push({ x: this.you, y: GROUND + 3, at: this.now });
        return false;
      }
      if (y > GROUND - 2 && y < GROUND + 4 && Math.abs(drop.x - this.gpt.x) < 4.5) {
        this.bursts.push({ x: this.gpt.x, y: GROUND + 1, at: this.now });
        this.gpt.away = this.now;
        return false;
      }
      return y < 18;
    });
  }

  protected play(c: Context, passed: number) {
    if (!this.bugs.length && this.now > this.next) this.come();
    const before = this.bugs.length;
    this.march(passed);
    this.wingman(passed);
    this.scan(passed);
    this.fly(passed);
    if (before && !this.bugs.length) {
      this.next = this.now + WAIT + 0.5;
      this.drops = [];
    }

    for (const key of this.code) {
      const [x, y] = key.split(',').map(Number);
      c.fillRect(x, y, 1, 1);
    }
    for (const bug of this.bugs) {
      const { x, y } = this.placeOf(bug);
      const frame = Math.floor(this.now * 3 + bug.y / PITCH.y) % 2;
      // A bug that got hurt blinks.
      if (this.now - bug.hurt > 0.07) stamp(c, (this.boss ? BOSS : BUG)[frame], x, y, this.boss ? 2 : 1);
    }
    for (const { x, y } of this.shots) c.fillRect(Math.round(x - 0.5), Math.round(y), 1, 3);
    for (const { x, y } of this.drops) {
      c.fillRect(Math.round(x) - 1, Math.round(y), 1, 1);
      c.fillRect(Math.round(x), Math.round(y) + 1, 1, 1);
      c.fillRect(Math.round(x) - 1, Math.round(y) + 2, 1, 1);
    }
    if (this.sonar) this.ship(c, SONAR, this.sonar.x, GROUND - 1);
    this.ship(c, GPT, this.gpt.x, GROUND - 4);
    const hurt = this.now - this.hit;
    if (this.lives > 0 && (hurt > SAFE || (hurt * 6) % 1 > 0.45)) this.ship(c, SHIP, this.you, GROUND + 1);

    this.bursts = this.bursts.filter(({ at }) => this.now - at < 0.35);
    for (const { x, y, at } of this.bursts) {
      const far = 2 + 12 * (this.now - at);
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.3], [0, 1.3], [-1.3, 0], [1.3, 0]])
        c.fillRect(Math.round(x + i * far), Math.round(y + j * far), 1, 1);
    }

    points(c, this.got.you);
    for (let i = 0; i < this.lives; i++) c.fillRect(29 - 4 * i, -15, 2, 2);
    if (!this.bugs.length) {
      const text = `WAVE ${this.wave + 1}`;
      write(c, text, middle(text), -6);
    }
    if (this.lives > 0) return;
    best.offer(this.got.you);
    this.ending = (own, t) => this.results(own, t);
  }
  private ship(c: Context, rows: string[], x: number, y: number) {
    const left = Math.round(x) - Math.floor(rows[0].length / 2);
    clearing(c, () => {
      c.beginPath();
      c.roundRect(left - 1, y - 1, rows[0].length + 2, rows.length + 2, 3);
      c.fill();
    });
    stamp(c, rows, left, y);
  }

  /** Who got how many bugs, as in the picture of the project */
  private results(c: Context, t: number) {
    write(c, `WAVE ${this.wave}`, -31, -16);
    const most = `BEST ${best.get()}`;
    write(c, most, 32 - rowsOf(most)[0].length, -16);
    const all = [['YOU', this.got.you], ['GPT', this.got.gpt], ['SONAR', this.got.sonar]] as const;
    const largest = Math.max(1, ...all.map(([, count]) => count));
    all.forEach(([name, count], i) => {
      const y = -6 + 8 * i;
      write(c, name, -31, y);
      const grown = clamp(ramp(t, 0.2 + 0.2 * i, 0.6));
      const text = String(Math.round(count * grown));
      c.fillRect(-8, y + 1, Math.max(1, Math.round((26 * count * grown) / largest)), 3);
      write(c, text, 32 - rowsOf(text)[0].length, y);
    });
  }
}
