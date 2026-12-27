/**
 * The Freshquet picture. A farmer throws what they grow into a phone, and there it becomes a product in the
 * app. Someone chooses one and orders it, with nobody in between, and the farmer waves.
 *
 * Someone who presses a product, in the air or on the phone, gets to fill the orders.
 */
import { type Context, type Picture, CHECK, POINTER, clearing, erase, inDots, ramp, stamp, stampOver } from '../drawing/tools';
import { Orders } from '../games/orders';
import { type Spot, playable } from '../games/playable';
import { TAU, clamp, mix } from '../math';

const TOMATO = ['...#...', '.##.##.', '#######', '#######', '#######', '.#####.', '..###..'];
const CARROT = ['.#.#.#.', '..###..', '.#####.', '.#####.', '..###..', '..###..', '...#...'];
const PEAR = ['...##..', '...#...', '..###..', '..###..', '.#####.', '.#####.', '..###..'];
const CHERRIES = ['...##..', '..#..#.', '.#...#.', '###.###', '###.###', '###.###', '.......'];

/** A straw hat, and a friendly face below it. */
const FACE = ['....#####....', '...#######...', '#############', '...#######...', '...##.#.##...', '...#######...', '...#.###.#...', '....#...#....', '.....###.....'];

/** The products: when the farmer throws each one, and its place on the screen, from the middle of the phone. */
const PRODUCTS = [
  { shape: TOMATO, thrown: 2.5, x: -8, y: -11 },
  { shape: CARROT, thrown: 3.2, x: 1, y: -11 },
  { shape: PEAR, thrown: 3.9, x: -8, y: 0 },
  { shape: CHERRIES, thrown: 4.6, x: 1, y: 0 },
];
const FLIGHT = 0.75;
const CHOSEN = 1;
const CHOOSE = 6.2;
const ORDER = 7.1;
const HOME = 8.8;
const LOOP = 11;
/** Where the farmer and the phone stand. */
const FARMER = -19;
const PHONE = 16;

/** The logo of the app. At a size of 1 it fills the height. */
const leaf = (c: Context, x: number, y: number, size: number, angle: number) => {
  if (size < 0.05) return;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size * 0.88, size * 0.88);
  c.translate(-32, -16);
  c.lineCap = 'butt';
  const line = (...points: number[]) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  };
  c.beginPath();
  c.moveTo(47, 3);
  c.bezierCurveTo(30, 2, 20, 8, 20, 18);
  c.bezierCurveTo(20, 24, 25, 28, 31, 27);
  c.bezierCurveTo(42, 25.6, 47, 16, 47, 3);
  c.fill();
  c.lineWidth = 1.5;
  line(15, 31, 21, 25);
  if (size > 0.4) {
    c.globalCompositeOperation = 'destination-out';
    c.lineWidth = 1.7;
    line(21, 25, 40, 9);
    line(28, 19, 28, 11);
    line(28, 19, 37, 19.4);
  }
  c.restore();
};

const phone = (c: Context, x: number) => {
  c.fillRect(x - 8, -16, 16, 1);
  c.fillRect(x - 8, 15, 16, 1);
  c.fillRect(x - 10, -14, 1, 28);
  c.fillRect(x + 9, -14, 1, 28);
  for (const [px, py] of [[-9, -15], [8, -15], [-9, 14], [8, 14]]) c.fillRect(x + px, py, 1, 1);
  c.fillRect(x - 2, -14, 4, 1);
};

/** The farmer, with a straw hat. `raised` moves the arm from the crate up into the air. */
const farmer = (c: Context, x: number, raised: number, waving: number) => {
  stamp(c, FACE, x - 6, -14);
  c.beginPath();
  c.roundRect(x - 4, -4, 9, 14, 2.5);
  c.fill();
  const angle = mix(0.5, 2.3, raised) + waving;
  const shoulder = [x + 4.5, -2];
  const elbow = [shoulder[0] + 4 * Math.sin(angle * 0.8), shoulder[1] + 4 * Math.cos(angle * 0.8)];
  c.lineWidth = 2;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(shoulder[0], shoulder[1]);
  c.lineTo(elbow[0], elbow[1]);
  c.lineTo(elbow[0] + 4 * Math.sin(angle), elbow[1] + 4 * Math.cos(angle));
  c.stroke();
};

const crate = (c: Context, x: number) => {
  erase(c, x - 10, 5, 21, 12);
  for (const y of [6, 10, 14]) c.fillRect(x - 9, y, 19, 2);
  c.fillRect(x - 9, 6, 2, 10);
  c.fillRect(x + 8, 6, 2, 10);
};

/** Where a product is on its way into the phone. `k` goes from 0 to 1. */
const tossAt = ({ x, y }: (typeof PRODUCTS)[number], k: number, stand: number, phoneX: number): [number, number] => {
  const go = clamp(k * 1.05);
  return [
    Math.round(mix(stand + 5, phoneX + x, go)),
    Math.round(mix(6, y, go) - 11 * 4 * go * (1 - go) * (y < -5 ? 0.55 : 0.85)),
  ];
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  const x = Math.round(PHONE * ramp(t, 1.1, 0.7) * (1 - ramp(t, HOME + 0.3, 0.7)));
  phone(c, x);
  leaf(c, x + 0.5, 0.5, 0.5 * Math.max(1 - ramp(t, 1.5, 0.4), ramp(t, HOME + 0.5, 0.5)), 0.05 * Math.sin((t / LOOP) * TAU * 4));

  // The products that are in the app. They leave the screen when the order is made.
  const sold = ramp(t, ORDER + 0.1, 0.3);
  PRODUCTS.forEach(({ shape, thrown, x: px, y: py }, i) => {
    const since = t - thrown - FLIGHT;
    if (since < 0 || sold > 0.9) return;
    c.save();
    c.beginPath();
    c.rect(x - 9, -13, 18 * (1 - sold), 28);
    c.clip();
    const chosen = i === CHOSEN ? ramp(t, CHOOSE, 0.15) : 0;
    if (chosen) {
      c.beginPath();
      c.roundRect(x + px, py - 1, 7, 11 * chosen, 1);
      c.fill();
    }
    const show = () => {
      stamp(c, shape, x + px, py);
      // Its name writes itself below it.
      c.fillRect(x + px + 1, py + 8, Math.round(5 * ramp(since, 0.05, 0.3)), 1);
    };
    if (chosen > 0.5) clearing(c, show);
    else show();
    c.restore();
  });

  // The button for the order. It fills when there is something to buy.
  const button = ramp(t, 5.3, 0.3) * (1 - sold);
  if (button) {
    c.fillRect(x - 7, 12, Math.round(14 * button), 1);
    c.fillRect(x - 7, 11, Math.round(14 * ramp(t, CHOOSE + 0.1, 0.3) * button), 3);
  }
  const done = ramp(t, ORDER + 0.35, 0.25) * (1 - ramp(t, HOME + 0.1, 0.3));
  if (done) {
    c.save();
    c.translate(x, 0);
    c.scale(done, done);
    stamp(c, CHECK, -7, -6, 2);
    c.restore();
  }

  // The farmer, and what is in the air. It comes up from behind the edge of the crate.
  const stand = FARMER - 24 * (1 - ramp(t, 1.4, 0.7) + ramp(t, HOME, 0.7));
  if (stand > -40) {
    const flying = PRODUCTS.map((product) => ({ ...product, k: (t - product.thrown) / FLIGHT })).filter(({ k }) => k >= 0 && k < 1);
    const toss = (product: (typeof flying)[number]) => stampOver(c, product.shape, ...tossAt(product, product.k, stand, x));
    const wave = ramp(t, ORDER + 0.4, 0.3) * (1 - ramp(t, HOME - 0.2, 0.3));
    const raised = PRODUCTS.reduce((most, { thrown }) => Math.max(most, ramp(t, thrown - 0.1, 0.25) * (1 - ramp(t, thrown + 0.25, 0.3))), wave);
    farmer(c, Math.round(stand), raised, wave * 0.45 * Math.sin((t - ORDER) * 13));
    flying.filter(({ k }) => k < 0.25).forEach(toss);
    crate(c, Math.round(stand));
    flying.filter(({ k }) => k >= 0.25).forEach(toss);
  }

  // The person who buys: first the product, then the order.
  if (t > 5.3 && t < ORDER + 1) {
    const come = ramp(t, 5.4, 0.7);
    const down = ramp(t, CHOOSE + 0.35, 0.45);
    const leave = ramp(t, ORDER + 0.2, 0.6);
    const press = Math.abs(t - CHOOSE) < 0.09 || Math.abs(t - ORDER) < 0.09 ? 1 : 0;
    const { x: px, y: py } = PRODUCTS[CHOSEN];
    const goal = [mix(x + px + 4, x + 3, down), mix(py + 4, 12, down)];
    stampOver(c, POINTER, Math.round(mix(mix(32, goal[0], come), 34, leave)), Math.round(mix(18, goal[1], come) + press + 4 * leave));
  }
};

export default playable({ draw, still: 6, follow: 25 }, {
  spots(time) {
    const t = time % LOOP;
    // At that time, the farmer and the phone stand still.
    return PRODUCTS.flatMap((product) => {
      const k = (t - product.thrown) / FLIGHT;
      if (k < 0 || t > ORDER + 0.1) return [];
      // On the phone, they are close to each other.
      if (k >= 1) return [[PHONE + product.x + 3.5, product.y + 4, 6.5] as Spot];
      const [x, y] = tossAt(product, k, FARMER, PHONE);
      return [[x + 3.5, y + 3.5, 8] as Spot];
    });
  },
  intro: ['ORDERS', 'FILL THE PHONE'],
  start: (now) => new Orders(now, PRODUCTS.map(({ shape }) => shape), phone),
}) satisfies Picture;
