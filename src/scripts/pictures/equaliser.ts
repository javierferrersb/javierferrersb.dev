/**
 * The Slack to Spotify picture. An equaliser plays. Messages with a song come in from a chat, each song
 * flies into the equaliser and starts a new bar, and the message gets a check mark.
 *
 * Someone who presses the equaliser while the songs come in gets a small beat machine.
 */
import { type Context, type Picture, erase, inDots, ramp, stamp } from '../drawing/tools';
import { Beats } from '../games/beats';
import { playable } from '../games/playable';
import { limit } from '../math';

const LOOP = 12;
const BARS = [7, 14, 21, 12, 25, 18, 10, 20, 12, 5];
/** The last bars wait for the songs. */
const FIRST = BARS.length - 3;
/** When each message comes in, and from there: when its song leaves, and how long the song flies. */
const MESSAGES = [2.3, 4.9, 7.5];
const LEAVE = 1;
const FLIGHT = 0.8;
const TEXT = [8, 6, 7];

const NOTE = ['.#####', '.#...#', '.#...#', '##..##', '##..##'];
const TICK = ['.....#', '....#.', '#..#..', '.##...'];

const asideAt = (t: number) => ramp(t, 1.5, 0.6) * (1 - ramp(t, 10.6, 0.6));
/** Where the song of a message is while it flies: up, over the other bars, and down into its own place. */
const songAt = (i: number, t: number): [number, number] | undefined => {
  const k = (t - MESSAGES[i] - LEAVE) / FLIGHT;
  if (k < 0 || k >= 1) return undefined;
  const across = ramp(k, 0.08, 0.77);
  const up = ramp(k, 0, 0.4);
  const down = ramp(k, 0.72, 0.28);
  const from = -14 + i * 11;
  const aside = asideAt(t);
  const goal = -19 + 18 * aside + (FIRST + i) * (4 - aside);
  return [Math.round(-11 + (goal + 9) * across), Math.round(from + (-15 - from) * up + 13 * down)];
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  const aside = asideAt(t);
  const pitch = 4 - aside;
  const left = -19 + 18 * aside;
  const landed = MESSAGES.map((start) => t - start - LEAVE - FLIGHT);
  // Every song that lands makes the whole equaliser jump.
  const kick = landed.reduce((sum, since) => (since > 0 ? sum + Math.exp(-since * 5) : sum), 0);

  BARS.forEach((height, i) => {
    const own = Math.cos((t / LOOP) * Math.PI * 2 * (7 + ((i * 5) % 9)));
    const beat = Math.exp(-5 * ((t * 2) % 1));
    let full = height * (0.72 + 0.18 * own + 0.1 * beat + 0.2 * kick);
    if (i >= FIRST) {
      const since = landed[i - FIRST];
      // It goes a little too high when it starts.
      const grown = since > 0 ? 1 - Math.exp(-7 * since) * Math.cos(9 * since) : 0;
      full *= Math.max(1 - ramp(t, 1.5, 0.5), grown);
    }
    full = limit(full, 1, 30);
    c.fillRect(left + i * pitch, -full / 2, 2, full);
  });

  const gone = 34 * ramp(t, 10.1, 0.5);
  MESSAGES.forEach((start, i) => {
    if (t < start || gone >= 34) return;
    const x = Math.round(-28 - 30 * (1 - ramp(t, start, 0.4)) - gone);
    const y = -14 + i * 11;
    c.beginPath();
    c.roundRect(x, y, 6, 6, 1.4);
    c.fill();
    c.fillRect(x + 8, y + 1, 5, 1);
    c.fillRect(x + 8, y + 4, TEXT[i], 1);
    const since = t - start - LEAVE;
    if (since < 0) stamp(c, NOTE, x + 17, y);
    else {
      // The check draws itself, from left to right.
      c.save();
      c.beginPath();
      c.rect(x + 17, y, 6 * ramp(since, FLIGHT, 0.3), 6);
      c.clip();
      stamp(c, TICK, x + 17, y + 1);
      c.restore();
    }
  });

  MESSAGES.forEach((_, i) => {
    const place = songAt(i, t);
    if (!place) return;
    const [x, y] = place;
    erase(c, x - 1, y - 1, 8, 7);
    stamp(c, NOTE, x, y);
  });
};

export default playable({ draw, still: 6.2 }, {
  // All bars, while they stand at the side.
  spots: (time) => (asideAt(time % LOOP) === 1 ? [[13.5, 0, 15.5]] : []),
  start: (now) => new Beats(now),
}) satisfies Picture;
