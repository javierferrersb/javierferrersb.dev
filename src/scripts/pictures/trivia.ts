/**
 * The Trivia App picture: one quiz, as in the real game. Five questions with the answers A to D, a bar for
 * the progress, and confetti, because the score is perfect.
 *
 * A tap starts a real quiz: five questions, and confetti for someone who knows them all.
 */
import { middle, rowsOf, write } from '../drawing/letters';
import { type Context, type Hands, type Picture, POINTER, inDots, ramp, shakeAt, stamp, stampOver } from '../drawing/tools';
import { TAU } from '../math';

const START = 2.3;
/** For each question: how long it takes, and the answer. The player gets faster. */
const QUESTIONS = [
  { length: 2.4, pick: 1 },
  { length: 1.8, pick: 3 },
  { length: 1.5, pick: 0 },
  { length: 1.2, pick: 2 },
  { length: 1.2, pick: 1 },
];
const DONE = START + QUESTIONS.reduce((sum, { length }) => sum + length, 0);
const HOME = DONE + 3.3;
const LOOP = HOME + 0.9;

/** The question mark, with an empty border around it. */
const mark = (c: Context, x: number, y: number, size: number, squash: number) => {
  c.save();
  c.translate(x, y + 14 * size);
  c.scale(size * (1 + squash), size * (1 - squash));
  c.translate(-32, -30.6);
  c.lineCap = 'round';
  for (const border of [2.4, 0]) {
    c.globalCompositeOperation = border ? 'destination-out' : 'source-over';
    c.lineWidth = 4.2 + border * 2;
    c.beginPath();
    c.arc(32, 9.6, 6.6, Math.PI, Math.PI * 0.36 + TAU);
    c.quadraticCurveTo(32, 18, 32, 21.4);
    c.stroke();
    c.beginPath();
    c.arc(32, 28.2, 2.4 + (border && 1), 0, TAU);
    c.fill();
  }
  c.restore();
};

const LEFT = -4;
const WIDTH = 32;
const rowOf = (i: number) => -15 + i * 8;

const answers = (c: Context, question: number, t: number, length: number, pick: number) => {
  const chosen = ramp(t, length * 0.62, 0.16);
  [...'ABCD'].forEach((letter, i) => {
    const y = rowOf(i);
    // They open from the left, and close in the same direction.
    const shown = ramp(t, i * 0.05, 0.3);
    const hidden = ramp(t, length - 0.36 + i * 0.03, 0.26);
    if (shown <= hidden) return;
    c.save();
    c.beginPath();
    c.rect(LEFT + WIDTH * hidden, y, WIDTH * (shown - hidden), 7);
    c.clip();
    if (i === pick && chosen) {
      c.beginPath();
      c.roundRect(LEFT, y, WIDTH * chosen, 7, 2);
      c.fill();
      c.globalCompositeOperation = 'destination-out';
    }
    write(c, letter, LEFT + 2, y + 1);
    c.fillRect(LEFT + 8, y + 3, 10 + ((question * 7 + i * 5) % 11), 1);
    c.restore();
  });
};

/** The same chance each time, so that a piece keeps its way. */
const chance = (i: number, n: number) => {
  const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5;
  return v - Math.floor(v);
};
const confetti = (c: Context, t: number) => {
  if (t < 0 || t > 3.4) return;
  for (let i = 0; i < 44; i++) {
    const fall = t - chance(i, 1) * 1.3;
    if (fall < 0) continue;
    const x = Math.round(-31 + chance(i, 2) * 62 + 2.5 * Math.sin(fall * 3 + i));
    const y = Math.round(-18 + fall * (13 + chance(i, 3) * 10));
    // Each piece turns while it falls: it lies flat, or it stands.
    const flat = Math.cos(fall * 6 + i) > 0;
    const [w, h] = flat ? [2, 1] : [1, 2];
    c.fillRect(x, y, w, h);
  }
};

/** The score, large. `size` goes from 0 to 1. */
const score = (c: Context, right: number, x: number, size: number) => {
  if (size <= 0) return;
  c.save();
  c.translate(x, 0);
  c.scale(size, size);
  c.globalCompositeOperation = 'destination-out';
  c.fillRect(-15, -8, 11, 17);
  c.fillRect(-4, -6, 8, 12);
  c.fillRect(4, -8, 11, 17);
  c.globalCompositeOperation = 'source-over';
  stamp(c, rowsOf(String(right)), -14, -7, 3);
  stamp(c, rowsOf('/'), -3, -5, 2);
  stamp(c, rowsOf('5'), 5, -7, 3);
  c.restore();
};

/** The question in two lines, then the right answer, and three wrong ones. An answer has space for 29 dots. */
const QUIZ: [string, string, string, string, string, string][] = [
  ['CAPITAL OF', 'CANADA?', 'OTTAWA', 'QUEBEC', 'REGINA', 'SURREY'],
  ['THE RED', 'PLANET?', 'MARS', 'VENUS', 'SATURN', 'URANUS'],
  ['HOW MANY HEARTS', 'HAS AN OCTOPUS?', '3', '1', '2', '8'],
  ['CHEMICAL SYMBOL', 'OF GOLD?', 'AU', 'AG', 'GO', 'GD'],
  ['LONGEST BONE', 'IN THE BODY?', 'FEMUR', 'TIBIA', 'FIBULA', 'ULNA'],
  ['WHO PAINTED', 'THE NAKED MAJA?', 'GOYA', 'DALI', 'MIRO', 'GRECO'],
  ['WHO PAINTED', 'GUERNICA?', 'PICASSO', 'DALI', 'MIRO', 'GOYA'],
  ['THE LARGEST', 'PLANET?', 'JUPITER', 'SATURN', 'URANUS', 'EARTH'],
  ['WHERE IS', 'MACHU PICCHU?', 'PERU', 'CHILE', 'BOLIVIA', 'MEXICO'],
  ['THE SMALLEST', 'PRIME NUMBER?', '2', '0', '1', '3'],
  ['STRINGS', 'ON A VIOLIN?', '4', '3', '5', '6'],
  ['HOW MANY SIDES', 'HAS A HEXAGON?', '6', '5', '7', '8'],
  ['FIRST STEPS', 'ON THE MOON?', '1969', '1959', '1965', '1972'],
  ['CURRENCY', 'OF JAPAN?', 'YEN', 'WON', 'YUAN', 'BAHT'],
  ['KING OF THE', 'GREEK GODS?', 'ZEUS', 'HADES', 'ARES', 'APOLLO'],
  ['WHICH RIVER', 'IS IN PARIS?', 'SEINE', 'RHINE', 'LOIRE', 'RHONE'],
  ['HOW MANY KEYS', 'HAS A PIANO?', '88', '64', '76', '96'],
];
const shuffled = <T>(list: T[]) =>
  list
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);

let clock = 0;
/** When the loop started the last time, and if the question mark has to come back then. */
let began = 0;
let fresh = false;
interface Game {
  at: number;
  /** Where the question mark was. */
  aside: number;
  questions: { lines: [string, string]; options: string[]; right: number }[];
  index: number;
  /** When the question came. */
  asked: number;
  pick?: { option: number; at: number };
  results: boolean[];
  over?: number;
}
let game: Game | undefined;
const IDLE = 20;
const CLOSE = 0.3;
/** After a wrong answer, there is time to see the right one. */
const pause = (right: boolean) => (right ? 0.75 : 1.5);

/** The answers: two columns and two rows. */
const CELL = 33;
const cellOf = (i: number) => [i % 2 ? 0 : -CELL, i < 2 ? -2 : 6];
const optionAt = (own: Game, x: number, y: number) => {
  if (own.over || own.pick || clock - own.asked < 0.2 || Math.abs(x) > CELL || y < -3 || y > 15) return -1;
  return (y < 6 ? 0 : 2) + (x < 0 ? 0 : 1);
};
const hands: Hands = {
  reset() {
    game = undefined;
    fresh = false;
    began = clock = 0;
  },
  over(x, y) {
    if (!game) return Math.abs(x) < 32 && Math.abs(y) < 16 ? 'tap' : undefined;
    return optionAt(game, x, y) >= 0 ? 'tap' : undefined;
  },
  tap(x, y) {
    if (!game) {
      const t = (clock - began) % LOOP;
      const questions = shuffled(QUIZ)
        .slice(0, 5)
        .map(([top, bottom, ...answers]) => {
          const options = shuffled(answers);
          return { lines: [top, bottom] as [string, string], options, right: options.indexOf(answers[0]) };
        });
      game = { at: clock, aside: asideAt(t), questions, index: 0, asked: clock + 0.2, results: [] };
      return;
    }
    const option = optionAt(game, x, y);
    if (option < 0) return;
    game.pick = { option, at: clock };
    game.results.push(option === game.questions[game.index].right);
  },
};

const quiz = (c: Context, own: Game) => {
  if (own.pick && clock > own.pick.at + pause(own.results[own.index]) + CLOSE) {
    own.pick = undefined;
    own.asked = clock;
    if (++own.index === 5) own.over = clock;
  }
  const right = own.results.filter(Boolean).length;
  if (own.over && right === 5) confetti(c, clock - own.over - 0.1);
  // The question mark makes room.
  const room = 1 - ramp(clock, own.at, 0.22);
  if (room > 0.05) mark(c, -18 * own.aside, -1.5 * own.aside + 10 * (1 - room), (0.86 - 0.14 * own.aside) * room, 0);

  if (own.over) return score(c, right, 0, ramp(clock, own.over + 0.05, 0.35) * (1 - ramp(clock, own.over + 2.9, 0.3)));

  const { lines, options, right: good } = own.questions[own.index];
  const t = clock - own.asked;
  const { pick } = own;
  const closing = pick ? clock - pick.at - pause(own.results[own.index]) : -1;
  const since = pick ? clock - pick.at : -1;

  // The question opens line by line.
  lines.forEach((line, i) => {
    const shown = Math.ceil(5 * ramp(t, 0.08 * i, 0.2) * (1 - ramp(closing, 0, 0.25)));
    stamp(c, rowsOf(line).slice(0, shown), middle(line), -15 + 7 * i);
  });

  options.forEach((option, i) => {
    const [x, y] = cellOf(i);
    const shown = ramp(t, 0.15 + i * 0.05, 0.3);
    const hidden = ramp(closing, i * 0.02, 0.24);
    if (shown <= hidden) return;
    const chosen = pick?.option === i;
    // The right answer gets a frame: at once if someone chose it, and after a moment if not.
    const framed = pick && i === good ? ramp(since, chosen ? 0 : 0.4, 0.18) : 0;
    const wrong = chosen && i !== good ? ramp(since, 0, 0.18) : 0;
    const shake = wrong ? shakeAt(since) : 0;
    c.save();
    c.beginPath();
    c.rect(x + CELL * hidden, y, CELL * (shown - hidden), 9);
    c.clip();
    c.translate(x + shake, y);
    const wide = 3 + rowsOf(option)[0].length;
    c.translate(Math.floor((CELL - wide) / 2), 0);
    write(c, option, 2, 2);
    if (framed) {
      // It draws itself from the left.
      const drawn = Math.round(wide * framed);
      c.fillRect(1, 0, drawn - 1, 1);
      c.fillRect(1, 8, drawn - 1, 1);
      c.fillRect(0, 1, 1, 7);
      if (framed === 1) c.fillRect(wide, 1, 1, 7);
    }
    // A wrong answer gets a line through it.
    if (wrong) c.fillRect(0, 4, Math.round((wide + 1) * wrong), 1);
    c.restore();
  });

  // The progress: a dot for each question, and a bar for each answer.
  own.questions.forEach((_, i) => stamp(c, [i < own.results.length ? '###' : '.#.'], -10 + i * 4, 16));
};

const asideAt = (t: number) => ramp(t, 1.6, 0.6) * (1 - ramp(t, HOME, 0.6));

const draw = (c: Context, time: number, dot: number) => {
  clock = time;
  inDots(c, dot);
  if (game && (game.over ? clock - game.over > 3.3 : !game.pick && clock - game.asked > IDLE)) {
    game = undefined;
    fresh = true;
    began = clock;
  }
  if (game) return quiz(c, game);
  if (clock - began > LOOP) fresh = false;
  const t = (clock - began) % LOOP;

  // It falls behind everything else.
  confetti(c, t - DONE - 0.2);

  const aside = asideAt(t);
  // One hop while it waits, one for each answer, and two high ones at the end.
  const hops: [number, number][] = [[0.6, 2.4]];
  let index = -1;
  let since = 0;
  let start = START;
  QUESTIONS.forEach(({ length, pick }, i) => {
    if (t >= start && t < start + length) [index, since] = [i, t - start];
    if (i < QUESTIONS.length - 1) hops.push([start + length - 0.3, 1.6]);
    start += length;
    if (index === i) answers(c, i, since, length, pick);
  });
  hops.push([DONE + 0.15, 3.6], [DONE + 0.75, 2.8]);

  let jump = 0;
  let squash = 0;
  for (const [at, high] of hops) {
    const k = (t - at) / 0.5;
    if (k > 0 && k < 1) jump = high * 4 * k * (1 - k);
    if (k > -0.25 && k < 0) squash = 0.12 * Math.sin((-k / 0.25) * Math.PI);
    if (k > 1 && k < 1.3) squash = 0.1 * Math.sin(((k - 1) / 0.3) * Math.PI);
  }
  mark(c, -18 * aside, -1.5 * aside - jump, (0.86 - 0.14 * aside) * (fresh ? ramp(t, -0.05, 0.35) : 1), squash);

  // The progress: one part for each question.
  const bar = ramp(t, 2, 0.3) * (1 - ramp(t, HOME - 0.2, 0.3));
  QUESTIONS.forEach((_, i) => {
    if (bar < (i + 1) / 5) return;
    const reached = index < 0 ? t >= DONE : i <= index;
    if (reached) c.fillRect(-27 + i * 4, 13, 3, 2);
    else c.fillRect(-26 + i * 4, 13.5, 1, 1);
  });

  if (index >= 0) {
    const { length, pick } = QUESTIONS[index];
    const before = index ? QUESTIONS[index - 1].pick : 4;
    const go = ramp(since, index ? 0.1 : 0.4, length * 0.62 - (index ? 0.2 : 0.55));
    const leave = index === QUESTIONS.length - 1 ? ramp(since, length - 0.4, 0.4) : 0;
    const x = Math.round(20 + 4 * Math.sin(Math.PI * go) + (index ? 0 : 6 * (1 - go)) + 14 * leave);
    const y = Math.round(rowOf(before) + (rowOf(pick) - rowOf(before)) * go + 2);
    stampOver(c, POINTER, x, y);
  }

  score(c, 5, 12, ramp(t, DONE + 0.1, 0.35) * (1 - ramp(t, HOME - 0.3, 0.3)));
};

export default { draw, still: START + 1.9, hands } satisfies Picture;
