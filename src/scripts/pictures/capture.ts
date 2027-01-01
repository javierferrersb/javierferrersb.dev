/**
 * The Cornershot picture. A crosshair selects the photo in a window. The capture flies to the corner of the screen
 * and floats there. A pointer clicks it, so it opens large and gets an arrow. Then it leaves through the corner.
 */
import { type Context, type Picture, POINTER, clearing, erase, inDots, ramp, stampOver } from '../drawing/tools';
import { TAU, clamp, mix } from '../math';

const COME = 1.45;
const DRAG = 2.1;
const SHOT = 3;
const FLY = 3.2;
const POINT = 4;
const CLICK = 4.8;
const MARK = 5.6;
const SAVE = 7.4;
const LEAVE = 7.9;
const LOOP = 8.7;

/** All places are in dots, from the top left corner of the screen. */
const LEFT = -32;
const TOP = -16;
const WINDOW = { x: 1, y: 1, w: 44, h: 30 };

/** Where the photo is. Its shape stays the same, so the width is enough. */
interface Place {
  x: number;
  y: number;
  w: number;
}
const WIDE = 28;
const TALL = 16;
const heightOf = (w: number) => (w * TALL) / WIDE;
const HOME: Place = { x: 14, y: 7, w: WIDE };
const CORNER: Place = { x: 47, y: 22, w: 15.75 };
const LARGE: Place = { x: 6, y: 2, w: 49 };
const between = (a: Place, b: Place, k: number): Place => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k) });

const SUN = { x: 20.5, y: 5.5, r: 2.7 };
/** The mountains: the ones in the back, and the ones in front of them. */
const BACK = [[0, 11], [5, 8], [9, 10.5], [15, 7.5], [21, 11], [28, 8.5]];
const FRONT = [[0, 14], [4, 11.5], [9, 14], [14, 11], [19, 14.5], [24, 12], [28, 14]];

const frame = (c: Context, x: number, y: number, w: number, h: number) => {
  c.fillRect(x + 1, y, w - 2, 1);
  c.fillRect(x + 1, y + h - 1, w - 2, 1);
  c.fillRect(x, y + 1, 1, h - 2);
  c.fillRect(x + w - 1, y + 1, 1, h - 2);
};

/** The photo in its frame. `flash` fills it. */
const photo = (c: Context, place: Place, flash = 0) => {
  const [x, y, w, h] = [place.x, place.y, place.w, heightOf(place.w)].map(Math.round);
  const alpha = c.globalAlpha;
  erase(c, x - 1, y - 1, w + 2, h + 2);
  c.save();
  c.beginPath();
  c.rect(x + 1, y + 1, w - 2, h - 2);
  c.clip();
  c.translate(x, y);
  c.scale(w / WIDE, h / TALL);
  c.beginPath();
  c.arc(SUN.x, SUN.y, SUN.r, 0, TAU);
  c.fill();
  for (const [ridge, shade] of [[BACK, 0.5], [FRONT, 1]] as const) {
    const shape = () => {
      c.beginPath();
      c.moveTo(0, TALL);
      ridge.forEach(([px, py]) => c.lineTo(px, py));
      c.lineTo(WIDE, TALL);
      c.fill();
    };
    clearing(c, () => {
      c.globalAlpha = 1;
      shape();
    });
    c.globalAlpha = alpha * shade;
    shape();
  }
  c.globalAlpha = alpha * flash;
  c.fillRect(0, 0, WIDE, TALL);
  c.restore();
  frame(c, x, y, w, h);
};

/** A window, and two icons at the side of the screen. */
const desktop = (c: Context) => {
  frame(c, WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h);
  [4, 6, 8].forEach((x) => c.fillRect(x, 3, 1, 1));
  [6, 5, 7, 4].forEach((length, i) => c.fillRect(4, 8 + i * 4, length, 1));
  c.fillRect(14, 25, 22, 1);
  c.fillRect(14, 27, 16, 1);
  [2, 9].forEach((y) => frame(c, 57, y, 5, 5));
};

/** Two lines with an empty middle, so that the point below them shows. */
const crosshair = (c: Context, x: number, y: number) => {
  const lines = (more: number) => {
    for (const side of [-1, 1]) {
      c.fillRect(x + side * 3 - 1 - more, y - more, 3 + 2 * more, 1 + 2 * more);
      c.fillRect(x - more, y + side * 3 - 1 - more, 1 + 2 * more, 3 + 2 * more);
    }
  };
  clearing(c, () => lines(1));
  lines(0);
};

/** The arrow to the sun, in the large photo. */
const arrow = (c: Context, k: number) => {
  if (!k) return;
  const [from, to, y] = [LARGE.x + 6, LARGE.x + 28, LARGE.y + 8];
  const tip = Math.round(mix(from + 3, to, k));
  c.fillRect(from, y, tip - from, 2);
  for (let i = 0; i < 4; i++) c.fillRect(tip - i, y - i, 2, 2 + 2 * i);
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  c.translate(LEFT, TOP);

  const drag = ramp(t, DRAG, 0.75);
  const selecting = t > COME && t < SHOT;
  const open = ramp(t, CLICK, 0.45) - ramp(t, SAVE, 0.45);
  const dim = Math.max(selecting ? ramp(t, COME, 0.3) : 1 - ramp(t, SHOT, 0.25), t < SHOT + 0.3 ? 0 : open);
  // Everything outside the selection gets darker, and also what is behind the large photo.
  c.globalAlpha = 1 - 0.55 * (t > COME ? dim : 0);
  desktop(c);
  photo(c, HOME);
  c.globalAlpha = 1;

  // One line of dots around the photo.
  const area = { x: HOME.x - 2, y: HOME.y - 2, w: HOME.w + 3, h: TALL + 3 };
  const [w, h] = [Math.round(area.w * drag), Math.round(area.h * drag)];
  if (selecting && w > 1) {
    c.save();
    c.beginPath();
    c.rect(area.x, area.y, w, h);
    c.clip();
    photo(c, HOME);
    c.restore();
    // The dashes of the selection
    for (let x = 0; x <= w; x++) if (x % 3 < 2) [0, h].forEach((y) => c.fillRect(area.x + x, area.y + y, 1, 1));
    for (let y = 0; y <= h; y++) if (y % 3 < 2) [0, w].forEach((x) => c.fillRect(area.x + x, area.y + y, 1, 1));
  }
  if (selecting) {
    const come = ramp(t, COME, 0.5);
    crosshair(c, area.x + w + Math.round(mix(24, 0, come)), area.y + h + Math.round(mix(20, 0, come)));
  }

  if (t >= SHOT && t < LEAVE + 0.4) {
    const fly = ramp(t, FLY, 0.55);
    const out = ramp(t, LEAVE, 0.4);
    const place = between(between(HOME, CORNER, fly), LARGE, open);
    c.globalAlpha = 1 - out;
    photo(c, { ...place, x: place.x + 14 * out }, 1 - clamp((t - SHOT) / 0.3));
    c.globalAlpha = 1;
    if (open === 1) arrow(c, ramp(t, MARK, 0.6));
  }

  if (t < POINT || t > CLICK + 0.35) return;
  const come = ramp(t, POINT, 0.6);
  const leave = ramp(t, CLICK + 0.05, 0.3);
  const press = Math.abs(t - CLICK) < 0.09 ? 1 : 0;
  c.globalAlpha = 1 - leave;
  stampOver(c, POINTER, Math.round(mix(36, 54, come)), Math.round(mix(40, 25, come)) + press);
  c.globalAlpha = 1;
};

export default { draw, still: 6.8, follow: 28 } satisfies Picture;
