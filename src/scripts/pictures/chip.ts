/**
 * The picture for testing ChatGPT on embedded systems. The model writes code, the code goes to the chip, and
 * the tests run. One fails, a person corrects the line, and then all of them pass. The four tests are only a drawing.
 */
import { type Context, type Picture, CHECK, CROSS, STAR, inDots, ramp, stamp, stampOver } from '../drawing/tools';
import { TAU, clamp } from '../math';

const LINES = [15, 11, 17, 9, 13];
const INDENT = [0, 2, 2, 4, 0];
const TYPE = 2.1;
const LINE = 0.42;
/** The two runs of the tests, and the moment of each result in the first one. */
const RUNS = [4.4, 8.5];
const RESULTS = [0.9, 1.3, 1.7, 2.1].map((at) => RUNS[0] + at);
const WRONG = 2;
const FIX = 7;
const PASSED = RUNS[1] + 0.9;
const BACK = 10.5;
const LOOP = 11.8;

const PENCIL = ['.....##', '....###', '...###.', '..###..', '.###...', '.##....', '#......'];

const chip = (c: Context, x: number, core: number) => {
  c.fillRect(x - 8, -9, 17, 1);
  c.fillRect(x - 8, 8, 17, 1);
  c.fillRect(x - 9, -8, 1, 16);
  c.fillRect(x + 9, -8, 1, 16);
  for (const at of [-7, -3, 1, 5]) {
    c.fillRect(x + at, -13, 2, 3);
    c.fillRect(x + at, 10, 2, 3);
    c.fillRect(x - 13, at, 3, 2);
    c.fillRect(x + 11, at, 3, 2);
  }
  c.beginPath();
  c.roundRect(x - 3.5 - core, -4 - core, 8 + core * 2, 8 + core * 2, 1);
  c.fill();
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  const aside = ramp(t, 1.3, 0.7) * (1 - ramp(t, BACK, 0.7));
  const x = Math.round(14 * aside);
  const running = RUNS.find((start) => t > start && t < start + 2.2);
  // The core beats: slowly at rest, and fast while the code runs.
  const core = running ? 1.1 * Math.max(0, Math.sin((t - running) * TAU * 2.5)) : 0.6 * Math.max(0, Math.sin((t / LOOP) * TAU * 6));
  chip(c, x, core);

  const gone = ramp(t, BACK - 0.3, 0.4);
  if (t < TYPE || gone >= 1) return;

  // The code, with the star of the model where it writes.
  LINES.forEach((length, i) => {
    const y = -14 + i * 3;
    const written = Math.round(length * ramp(t, TYPE + i * LINE, LINE));
    const left = -29 + INDENT[i];
    // The person takes the wrong line out, and writes it again.
    const out = i === WRONG ? ramp(t, FIX + 0.35, 0.35) * (1 - ramp(t, FIX + 0.8, 0.45)) : 0;
    const width = Math.round(written * (1 - out) * (1 - gone));
    if (width > 0) c.fillRect(left, y, width, 1);
    if (written > 0 && written < length) stampOver(c, STAR, left + written + 1, y - 2);
    if (i === WRONG && t > FIX && t < FIX + 1.7) {
      const come = 1 - ramp(t, FIX, 0.35) + ramp(t, FIX + 1.35, 0.35);
      stampOver(c, PENCIL, Math.round(left + width + 1 + 6 * come), Math.round(y - 6 + 22 * come));
    }
  });

  // The way to the chip, and the code that goes along it.
  const wire = ramp(t, RUNS[0] - 0.3, 0.3) * (1 - gone);
  for (let i = 0; i < 6 * wire; i++) c.fillRect(-10 + i * 2, 1, 1, 1);
  if (running)
    for (let i = 0; i < 4; i++) {
      const k = (t - running) / 0.5 - i * 0.7;
      if (k > 0 && k < 1) c.fillRect(Math.round(-11 + 12 * k), 0, 3, 3);
    }

  RESULTS.forEach((at, i) => {
    const left = -29 + i * 8;
    const size = ramp(t, RUNS[0] + i * 0.08, 0.2) * (1 - gone);
    if (size < 0.5) return;
    if (t < at) {
      c.fillRect(left + 2, 10, 3, 1);
      return;
    }
    const wrong = i === WRONG && t < PASSED;
    // The failed test asks for attention.
    if (wrong && t > RESULTS[3] && t < FIX + 1.4 && (t * 2.4) % 1 > 0.65) return;
    const since = t - (i === WRONG && !wrong ? PASSED : at);
    const hop = Math.round(2 * Math.max(0, Math.sin(Math.min(1, since / 0.35) * Math.PI)));
    // At the end, all of them hop once more, one after the other.
    const cheer = Math.round(2 * Math.max(0, Math.sin(clamp((t - PASSED - 0.5 - i * 0.1) / 0.35) * Math.PI)));
    stamp(c, wrong ? CROSS : CHECK, left, 8 - Math.max(hop, cheer));
  });
};

export default { draw, still: 6.8, follow: 25 } satisfies Picture;
