/**
 * The Quizify picture: the whole life of an exam. The questions get written, the clock runs while someone
 * answers, then the answers get their marks, and the results become statistics.
 *
 * Someone who stops the clock before it rings is the teacher, and marks sums.
 */
import { type Context, type Picture, CHECK, CROSS, inDots, ramp, stamp } from '../drawing/tools';
import { Marking } from '../games/marking';
import { playable } from '../games/playable';
import { TAU, clamp, mix } from '../math';

const LENGTHS = [21, 16, 18];
const WRITE = 1.7;
const CLOCK = { from: 3.9, to: 6.5 };
const ANSWERS = [4.6, 5.3, 6];
const MARKS = [6.9, 7.2, 7.5];
const RIGHT = [true, true, false];
const STATS = 7.6;
/** How many people got each result. Only a drawing. */
const BARS = [4, 8, 15, 19, 11];
const BACK = 10.1;
const LOOP = 11.6;

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  const aside = ramp(t, 3.4, 0.6) * (1 - ramp(t, BACK, 0.7));
  const left = Math.round(mix(-16, -29, aside));
  LENGTHS.forEach((length, i) => {
    const y = -13 + i * 9;
    // The old exam goes away, and the new one gets written, line by line.
    const start = WRITE + i * 0.55;
    const old = 1 - ramp(t, 1.1 + i * 0.08, 0.3);
    const written = ramp(t, start + 0.12, 0.4);
    const width = Math.round(length * Math.max(old, written));
    if (width > 0) c.fillRect(left + 11, y + 3, width, 2);
    if (t > start && written < 1) c.fillRect(left + 12 + Math.round(length * written), y + 1, 1, 6);

    const marked = t > MARKS[i] && t < BACK + 0.35;
    if (marked) {
      const since = Math.min(1, (t - MARKS[i]) / 0.35);
      stamp(c, RIGHT[i] ? CHECK : CROSS, left, y - Math.round(2 * Math.sin(since * Math.PI)));
      return;
    }
    const open = Math.max(old, t > start ? 1 : 0);
    if (open < 0.5) return;
    c.fillRect(left, y, 7, 1);
    c.fillRect(left, y + 6, 7, 1);
    c.fillRect(left, y + 1, 1, 5);
    c.fillRect(left + 6, y + 1, 1, 5);
    // At rest, the one in the middle has its answer.
    const answered = t > BACK || t < 1.4 ? (i === 1 ? 1 : 0) : ramp(t, ANSWERS[i], 0.25);
    if (answered) c.fillRect(left + 3.5 - 3.5 * answered, y + 3.5 - 3.5 * answered, 7 * answered, 7 * answered);
  });

  const clock = ramp(t, 3.6, 0.4) * (1 - ramp(t, STATS - 0.5, 0.35));
  if (clock) {
    const ring = t > CLOCK.to && t < CLOCK.to + 0.45 ? Math.round(1.4 * Math.sin((t - CLOCK.to) * 60)) : 0;
    const passed = clamp((t - CLOCK.from) / (CLOCK.to - CLOCK.from));
    c.save();
    c.translate(17.5 + ring, 0.5);
    c.scale(clock, clock);
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, 10, 0, TAU);
    c.stroke();
    c.fillRect(-1.5, -14, 3, 2);
    // The time that is gone fills the clock.
    c.globalAlpha = 0.45;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 8, -Math.PI / 2, -Math.PI / 2 + passed * TAU);
    c.fill();
    c.globalAlpha = 1;
    c.lineCap = 'round';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(7 * Math.sin(passed * TAU), -7 * Math.cos(passed * TAU));
    c.stroke();
    c.restore();
  }

  const shown = 1 - ramp(t, BACK - 0.2, 0.4);
  if (t > STATS && shown) {
    c.fillRect(6, 12, 23 * ramp(t, STATS, 0.3) * shown, 1);
    BARS.forEach((height, i) => {
      const since = t - STATS - 0.2 - i * 0.12;
      if (since < 0) return;
      // Each bar goes a little too high, and then finds its height.
      const grown = 1 - Math.exp(-6 * since) * Math.cos(8 * since);
      const h = Math.round(height * grown * shown);
      c.fillRect(7 + i * 4.4, 11 - h, 3, h);
    });
  }
};

export default playable({ draw, still: 9 }, {
  spots(time) {
    const t = time % LOOP;
    return t > CLOCK.from && t < CLOCK.to + 0.45 ? [[17.5, 0.5, 10.5]] : [];
  },
  start: (now) => new Marking(now),
}) satisfies Picture;
