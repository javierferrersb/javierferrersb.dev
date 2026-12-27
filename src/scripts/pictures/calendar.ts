/**
 * The ClientVision picture. A meeting in the calendar grows into a card with a person on it. A magnifying
 * glass looks at the person, the notes write themselves, and the card goes back to its day. Then the next one.
 *
 * Someone who catches the magnifying glass has to remember a face.
 */
import { type Context, type Picture, erase, inDots, ramp } from '../drawing/tools';
import { Faces } from '../games/faces';
import { playable } from '../games/playable';
import { TAU, mix } from '../math';

/** The days with a meeting, as column and row. */
const MEETINGS = [
  [2, 1],
  [1, 2],
  [3, 0],
];
const CYCLE = 10;
const LOOP = CYCLE * MEETINGS.length;

/** The middle and the size of the card. All sizes here are in dots. */
const CARD = { x: 15.5, y: 0.5, w: 23, h: 25 };

const person = (c: Context) => {
  c.beginPath();
  c.arc(0, -4.5, 3.6, 0, TAU);
  c.fill();
  c.beginPath();
  c.ellipse(0, 9, 7.4, 7.6, 0, Math.PI, TAU);
  c.fill();
};

const calendar = (c: Context, left: number, day: (col: number, row: number) => number) => {
  c.fillRect(left + 6, -12, 2, 3);
  c.fillRect(left + 17, -12, 2, 3);
  c.fillRect(left + 1, -10, 23, 1);
  c.fillRect(left, -9, 25, 4);
  c.fillRect(left, -5, 1, 17);
  c.fillRect(left + 24, -5, 1, 17);
  c.fillRect(left + 1, 12, 23, 1);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 4; col++) {
      if (row === 2 && col > 1) continue;
      const half = day(col, row);
      c.fillRect(left + 5 + col * 5 - half, -1 + row * 5 - half, half * 2, half * 2);
    }
};

/** What the glass finds: a face, and facts below it. */
const facts = (c: Context) => {
  c.fillRect(-2.5, -7.5, 1, 2);
  c.fillRect(1.5, -7.5, 1, 2);
  c.fillRect(-3.5, -4.5, 1, 1);
  c.fillRect(2.5, -4.5, 1, 1);
  c.fillRect(-2.5, -3.5, 5, 1);
  [13, 9, 12, 7].forEach((length, i) => c.fillRect(-7.5, 1.5 + i * 2, length, 1));
};
const glass = (c: Context, x: number, y: number) => {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.arc(x, y, 7.8, 0, TAU);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  c.save();
  c.beginPath();
  c.arc(x, y, 5.2, 0, TAU);
  c.clip();
  facts(c);
  c.restore();
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(x, y, 6.6, 0, TAU);
  c.stroke();
  c.lineCap = 'round';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(x + 5.4, y + 5.4);
  c.lineTo(x + 8.8, y + 8.8);
  c.stroke();
  c.restore();
};
/** The way of the glass: when it is where, from the middle of the card. */
const WAY = [
  [3, 22, 14],
  [3.5, 0, -4.5],
  [4.2, 0, -4.5],
  [4.7, 2, 4.5],
  [5.2, -2, 5],
  [5.7, 24, 15],
];

const NOTES = [17, 14, 17, 11];

/** Where the glass is, from the middle of the card. */
const glassAt = (t: number): [number, number] | undefined => {
  const step = WAY.findIndex(([at]) => at > t);
  if (step < 1) return undefined;
  const [a, b] = [WAY[step - 1], WAY[step]];
  const k = ramp(t, a[0], b[0] - a[0]);
  return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
};

const draw = (c: Context, time: number, dot: number) => {
  const now = time % LOOP;
  const turn = Math.floor(now / CYCLE);
  const t = now % CYCLE;
  const [col, row] = MEETINGS[turn];
  inDots(c, dot);

  const away = ramp(t, 1.7, 0.6) * (1 - ramp(t, 8.8, 0.6));
  const left = Math.round(mix(-12, -27, away));
  const out = ramp(t, 2.3, 0.6) * (1 - ramp(t, 8.2, 0.5));
  const fresh = 1 - ramp(now, LOOP - 0.3, 0.3);

  calendar(c, left, (i, j) => {
    const index = MEETINGS.findIndex(([a, b]) => a === i && b === j);
    if (index === turn) {
      if (out > 0) return 0;
      if (t > 8) return 1 + fresh;
      // It blinks before it leaves.
      return t > 0.6 ? 1.5 + 0.5 * Math.sin((t - 0.6) * TAU * 1.8 - Math.PI / 2) + 0.5 * ramp(t, 1.7, 0.2) : 1;
    }
    return index >= 0 && index < turn ? 1 + fresh : 1;
  });
  if (!out) return;

  // The card, from the size of a day to its full size.
  const x = mix(left + 5 + col * 5, CARD.x, out);
  const y = mix(-1 + row * 5, CARD.y, out) - 3 * Math.sin(Math.PI * out);
  const w = mix(4, CARD.w, out);
  const h = mix(4, CARD.h, out);
  erase(c, x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2);
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, 1.6);
  c.fill();
  const open = Math.min(1, out * 1.4);
  erase(c, x - (w / 2 - 1) * open, y - (h / 2 - 1) * open, (w - 2) * open, (h - 2) * open);

  c.save();
  c.beginPath();
  c.rect(x - w / 2, y - h / 2, w, h);
  c.clip();
  c.translate(x, y);
  c.scale(out, out);
  // The person moves to the corner, and makes room for the notes.
  const corner = ramp(t, 5.6, 0.5);
  c.save();
  c.translate(-6.5 * corner, -7 * corner);
  c.scale(1 - 0.55 * corner, 1 - 0.55 * corner);
  person(c);
  c.restore();
  const written = (start: number, length: number) => Math.round(length * ramp(t, start, 0.45));
  c.fillRect(-1.5, -8.5, written(6, 10), 1);
  c.fillRect(-1.5, -5.5, written(6.2, 7), 1);
  NOTES.forEach((length, i) => c.fillRect(-8.5, 0.5 + i * 3, written(6.5 + i * 0.3, length), 1));
  c.restore();

  const place = glassAt(t);
  if (place) {
    c.save();
    c.translate(CARD.x, CARD.y);
    glass(c, ...place);
    c.restore();
  }
};

export default playable({ draw, still: 4 }, {
  spots(time) {
    const place = glassAt(time % CYCLE);
    return place ? [[CARD.x + place[0], CARD.y + place[1], 8.5]] : [];
  },
  intro: ['WHO?', 'REMEMBER THEM'],
  start: (now) => new Faces(now),
}) satisfies Picture;
