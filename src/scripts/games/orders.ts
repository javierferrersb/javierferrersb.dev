/** The game of Freshquet: the phone shows what someone wants, and the visitor throws it in before they lose patience. */
import { bestOf } from '../best';
import { type Context, ramp, shakeAt, stamp, stampOver } from '../drawing/tools';
import { mix } from '../math';
import { Game, points, timer } from './playable';

/** The middle of the phone, and the place of each product on it. */
const PHONE = 17;
const slotOf = (i: number) => [PHONE - 8 + (i % 2) * 9, -12 + 9 * Math.floor(i / 2)];
/** The four boxes on the left, below the points. */
const boxOf = (i: number) => [-29 + (i % 2) * 15, -8 + 12 * (i >> 1)];
const FLIGHT = 0.32;
const DONE = 0.7;

const best = bestOf('orders-best');

export class Orders extends Game {
  private filled = 0;
  private order: { product: number; thrown?: number }[] = [];
  private asked = 0;
  private left = 1;
  private missed = { product: -1, at: -9 };
  private done?: number;

  /** `products` are the shapes, 7 dots wide and high, and `phone` draws the phone around a place. */
  constructor(now: number, private products: string[][], private phone: (c: Context, x: number) => void) {
    super(now);
    this.ask();
  }
  private ask() {
    const length = Math.min(6, 2 + Math.floor(this.filled / 2));
    this.order = Array.from({ length }, () => ({ product: Math.floor(Math.random() * this.products.length) }));
    this.left = 1;
    this.done = undefined;
    this.asked = this.now;
  }
  private get time() {
    return Math.max(0.62, 1.15 - 0.05 * this.filled) * this.order.length + 1.3;
  }
  private boxAt(x: number, y: number) {
    return this.products.findIndex((_, i) => {
      const [left, top] = boxOf(i);
      return x > left - 4 && x < left + 11 && y > top - 3 && y < top + 9;
    });
  }
  over(x: number, y: number) {
    return this.done === undefined && this.boxAt(x, y) >= 0 ? ('tap' as const) : undefined;
  }
  tap(x: number, y: number) {
    const product = this.boxAt(x, y);
    if (product < 0 || this.done !== undefined) return;
    const wanted = this.order.find((one) => one.product === product && one.thrown === undefined);
    if (wanted) wanted.thrown = this.now;
    else {
      this.missed = { product, at: this.now };
      this.left -= 1 / this.time;
    }
    if (this.order.every(({ thrown }) => thrown !== undefined)) this.done = this.now + FLIGHT;
  }

  protected play(c: Context, passed: number) {
    if (this.done === undefined) this.left -= passed / this.time;
    if (this.left <= 0) {
      best.offer(this.filled);
      this.ending = [String(this.filled), 'ORDERS', `BEST ${best.get()}`];
      return;
    }
    if (this.done !== undefined && this.now > this.done + DONE) {
      this.filled++;
      this.ask();
    }
    points(c, this.filled);
    this.phone(c, PHONE);
    this.products.forEach((shape, i) => {
      const [x, y] = boxOf(i);
      const shake = this.missed.product === i ? shakeAt(this.now - this.missed.at) : 0;
      stamp(c, shape, x + shake, y);
      c.fillRect(x - 2, y + 8, 11, 1);
    });
    // A full order leaves through the top of the phone.
    const gone = this.done === undefined ? 0 : 34 * ramp(this.now, this.done + 0.3, DONE - 0.3);
    const come = 26 * (1 - ramp(this.now, this.asked, 0.3));
    c.save();
    c.beginPath();
    c.rect(PHONE - 9, -13, 18, 27);
    c.clip();
    this.order.forEach(({ product, thrown }, i) => {
      const [x, y] = slotOf(i);
      c.globalAlpha = thrown !== undefined && this.now - thrown > FLIGHT ? 1 : 0.42;
      stamp(c, this.products[product], x, Math.round(y - gone + come));
    });
    c.restore();
    this.order.forEach(({ product, thrown }, i) => {
      const k = thrown === undefined ? 1 : (this.now - thrown) / FLIGHT;
      if (k >= 1) return;
      const [from, to] = [boxOf(product), slotOf(i)];
      stampOver(c, this.products[product], Math.round(mix(from[0], to[0], k)), Math.round(mix(from[1], to[1], k) - 32 * k * (1 - k)));
    });
    timer(c, this.left, -31, 4);
  }
}
