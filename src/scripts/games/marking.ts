/** The game of Quizify: the visitor is the teacher, and marks sums as right or wrong until the time is over. */
import { bestOf } from '../best';
import { rowsOf, write } from '../drawing/letters';
import { CHECK, CROSS, type Context, ramp, shakeAt, stamp } from '../drawing/tools';
import { Game, points, timer } from './playable';

const TIME = 25;
/** A wrong mark costs so many seconds. */
const COST = 3;
const PAUSE = 0.35;

const best = bestOf('marking-best');
const upTo = (most: number) => 1 + Math.floor(Math.random() * most);

export class Marking extends Game {
  private left = TIME;
  private marked = 0;
  private sum = '';
  private right = true;
  private asked = 0;
  private pick?: { yes: boolean; at: number };

  constructor(now: number) {
    super(now);
    this.ask();
  }
  private ask() {
    const most = Math.min(19, 7 + this.marked);
    const [a, b] = [upTo(most), upTo(most)];
    const kind = Math.random();
    const [text, result] = kind < 0.45 ? [`${a}+${b}`, a + b] : kind < 0.8 ? [`${a + b}-${b}`, a] : [`${1 + (a % 9)}X${1 + (b % 9)}`, (1 + (a % 9)) * (1 + (b % 9))];
    this.right = Math.random() < 0.5;
    // A wrong result is near the right one, but never below 0.
    const off = (Math.random() < 0.25 ? 10 : upTo(2)) * (Math.random() < 0.5 ? -1 : 1);
    const shown = this.right ? result : result + (result + off < 0 ? -off : off);
    this.sum = `${text}=${shown}`;
    this.pick = undefined;
    this.asked = this.now;
  }
  over(x: number, y: number) {
    return !this.pick && Math.abs(x) < 33 && y > 0 && y < 16 ? ('tap' as const) : undefined;
  }
  tap(x: number) {
    if (this.pick) return;
    const yes = x < 0;
    this.pick = { yes, at: this.now };
    if (yes === this.right) this.marked++;
    else this.left -= COST;
  }

  protected play(c: Context, passed: number) {
    this.left -= passed;
    if (this.left <= 0) {
      best.offer(this.marked);
      this.ending = [String(this.marked), 'MARKED', `BEST ${best.get()}`];
      return;
    }
    const { pick } = this;
    const good = pick?.yes === this.right;
    if (pick && this.now - pick.at > (good ? PAUSE : 2 * PAUSE)) {
      this.ask();
      return;
    }
    points(c, this.marked);
    const shake = pick && !good ? shakeAt(this.now - pick.at) : 0;
    const shown = Math.ceil(5 * ramp(this.now - this.asked, 0, 0.12));
    stamp(c, rowsOf(this.sum).slice(0, shown), -rowsOf(this.sum)[0].length + shake, -9, 2);

    [true, false].forEach((yes) => {
      const x = yes ? -18 : 5;
      const chosen = pick?.yes === yes;
      c.beginPath();
      c.roundRect(x + 0.5, 3.5, 12, 11, 2);
      if (chosen) c.fill();
      else c.stroke();
      c.save();
      if (chosen) c.globalCompositeOperation = 'destination-out';
      stamp(c, yes ? CHECK : CROSS, x + 3, 6);
      c.restore();
    });
    if (pick && !good) write(c, `-${COST}`, 23, -16);
    timer(c, this.left / TIME);
  }
}
