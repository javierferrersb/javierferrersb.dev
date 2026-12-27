/** The game of ClientVision: a face shows for a moment, and then the visitor has to find it among three. */
import { bestOf } from '../best';
import { type Context, CROSS, ramp, stampOver } from '../drawing/tools';
import { TAU } from '../math';
import { Game, points } from './playable';

/** Which hair, eyes and mouth. */
type Face = [number, number, number];
const KINDS = [5, 3, 4];
const PLACES = [-21, 0, 21];
const HIDE = 0.35;

/** A face, 15 dots wide and 19 high, around `x` and `y`. */
const face = (c: Context, x: number, y: number, [hair, eyes, mouth]: Face) => {
  const box = (left: number, top: number, w: number, h: number) => c.fillRect(x + left, y + top, w, h);
  box(-4, -6, 9, 1);
  box(-5, -5, 1, 11);
  box(5, -5, 1, 11);
  box(-4, 6, 1, 1);
  box(4, 6, 1, 1);
  box(-3, 7, 7, 1);
  if (hair) box(-5, -7, 11, 3);
  if (hair === 2) for (const side of [-7, 6]) box(side, -6, 2, 13);
  if (hair === 3)
    for (const at of [-5, -1.5, 2.5, 6]) {
      c.beginPath();
      c.arc(x + at, y - 6.5, 2.5, 0, TAU);
      c.fill();
    }
  if (hair === 4) box(-1, -10, 3, 3);
  if (eyes === 0) for (const at of [-3, 3]) box(at, -2, 1, 2);
  else if (eyes === 1) box(-4, -2, 9, 1);
  if (eyes) for (const at of [-4, 1]) box(at, -2, 4, eyes === 1 ? 1 : 3);
  if (eyes === 1)
    for (const at of [-4, 1]) {
      box(at, 0, 4, 1);
      box(at, -1, 1, 1);
      box(at + 3, -1, 1, 1);
    }
  if (mouth === 0) {
    box(-3, 3, 1, 1);
    box(3, 3, 1, 1);
    box(-2, 4, 5, 1);
  }
  if (mouth === 1) box(-1, 4, 3, 1);
  if (mouth === 2) box(-4, 3, 9, 4);
  if (mouth === 3) {
    box(-3, 2, 7, 2);
    box(-1, 5, 3, 1);
  }
};

const best = bestOf('faces-best');

export class Faces extends Game {
  private round = 0;
  private faces: Face[] = [];
  private right = 0;
  private asked = 0;
  private pick?: { place: number; at: number };

  constructor(now: number) {
    super(now);
    this.ask();
  }
  private ask() {
    const wanted = KINDS.map((count) => Math.floor(Math.random() * count)) as Face;
    this.right = Math.floor(Math.random() * 3);
    this.faces = [];
    this.faces[this.right] = wanted;
    // The others look more and more like the right one.
    const changes = this.round < 3 ? 2 : 1;
    for (let i = 0; i < 3; i++)
      while (!this.faces[i]) {
        const other = [...wanted] as Face;
        const first = Math.floor(Math.random() * 3);
        for (let k = 0; k < changes; k++) {
          const part = (first + k) % 3;
          other[part] = (other[part] + 1 + Math.floor(Math.random() * (KINDS[part] - 1))) % KINDS[part];
        }
        if (!this.faces.some((known) => known && String(known) === String(other))) this.faces[i] = other;
      }
    this.pick = undefined;
    this.asked = this.now;
  }
  private get shown() {
    return Math.max(0.5, 1.5 - 0.1 * this.round);
  }
  private get choosing() {
    return !this.pick && this.now > this.asked + this.shown + HIDE;
  }
  over(x: number) {
    return this.choosing && Math.abs(x) < 32 ? ('tap' as const) : undefined;
  }
  tap(x: number) {
    if (this.choosing) this.pick = { place: x < -10.5 ? 0 : x > 10.5 ? 2 : 1, at: this.now };
  }

  protected play(c: Context) {
    const { pick, right } = this;
    const good = pick?.place === right;
    if (pick && this.now - pick.at > (good ? 0.6 : 1.5)) {
      if (!good) {
        best.offer(this.round);
        this.ending = [String(this.round), `BEST ${best.get()}`];
        return;
      }
      this.round++;
      this.ask();
    }
    points(c, this.round);
    const t = this.now - this.asked;
    if (t < this.shown) {
      // The card of the person.
      const half = Math.round(12 * ramp(t, 0, 0.15));
      c.strokeRect(-half + 0.5, -14.5, 2 * half, 30);
      if (half === 12) face(c, 0, 1, this.faces[right]);
      return;
    }
    if (t < this.shown + HIDE) return;
    PLACES.forEach((x, i) => {
      face(c, x, 2, this.faces[i]);
      if (!this.pick) return;
      if (i === right) c.strokeRect(x - 8.5, -9.5, 18, 21);
      else if (i === this.pick.place) stampOver(c, CROSS, x - 3, 10);
    });
  }
}
