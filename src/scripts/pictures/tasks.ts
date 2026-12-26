/**
 * The FluentTasks picture. A pointer drags a task down the list, and the others spring out of its way. It
 * becomes a subtask of the last one. Both get done, and new tasks push the list back to how it was.
 *
 * A visitor can tick the tasks too. When all four are done, there is confetti.
 */
import { type Context, type Hands, type Picture, POINTER, clearing, inDots, ramp, stampOver } from '../drawing/tools';
import { TAU, clamp, mix } from '../math';

const GRAB = 1.7;
const DRAG = 1.95;
const TRAVEL = 1.7;
const DROP = 3.95;
const CLICK = 5.35;
const GONE = 6.2;
const NEW = 6.75;
const LOOP = 9.3;

/** The four tasks, and the row where each one starts. */
const LENGTHS = [24, 18, 27, 20];
const PITCH = 8;
const LEFT = -20;
const TOP = -15;
/** A subtask starts this much more to the right. */
const INDENT = 9;
/** The dragged task passes the others at these moments. */
const PASSED = [0, 0.26, 0.5, 0.74].map((k) => DRAG + k * TRAVEL);
/** Each dot of a line follows a little later than the one before it, so a line bends as it moves. */
const LAG = 0.007;

const CIRCLE = ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'];
const inside = (x: number, y: number) => CIRCLE[y]?.[x] === '#';
const CELLS = CIRCLE.flatMap((row, y) =>
  [...row].flatMap((mark, x) => {
    const border = ![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => inside(x + i, y + j));
    return mark === '#' ? [{ x, y, border, away: Math.hypot(x - 3, y - 3) }] : [];
  }),
);

/** Goes from 0 to 1 like a spring: a little too far, and back. */
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-7.5 * t) * (Math.cos(13 * t) + 0.58 * Math.sin(13 * t)));

/** The row of a task, from 0 to 3, at any moment. */
const rowAt = (i: number, t: number) => {
  if (i === 0) {
    if (t >= NEW) return spring(t - NEW) - 1;
    if (t >= DROP) return 3;
    return 3 * ramp(t, DRAG, TRAVEL);
  }
  const back = NEW + (i - 1) * 0.05;
  return i - spring(t - PASSED[i]) + (i === 3 ? (t >= GONE + 0.5 ? 1 : 0) : spring(t - back));
};
/** How far a task is from the left side of the list. */
const shiftAt = (i: number, t: number) => {
  if (i || t >= NEW) return 0;
  const held = 2 * (ramp(t, GRAB, 0.2) - ramp(t, DROP, 0.1));
  const sway = 3 * Math.sin(clamp((t - DRAG) / TRAVEL) * TAU) * -1;
  return held + sway + (INDENT + 2) * ramp(t, DRAG + TRAVEL - 0.35, 0.5) - 2 * spring(t - DROP);
};

/** One task as it is now, and how it draws. */
interface Look {
  x: number;
  /** Where the task is, some seconds ago. */
  row: (ago: number) => number;
  size: number;
  /** The part of the line that is there, from 0 to 1. */
  from: number;
  to: number;
  /** Seconds since the tick, below 0 without one. */
  since: number;
  /** It passes in front of the others. */
  front?: boolean;
}
const paint = (c: Context, i: number, { x: left, row, size, from, to, since, front }: Look) => {
  if (!size) return;
  const x = Math.round(left);
  const y = Math.round(TOP + row(0) * PITCH);
  const done = clamp(since / 0.4);
  const line = Array.from({ length: Math.round(LENGTHS[i] * to) }, (_, k) => ({
    k,
    y: Math.round((TOP + row(k * LAG) * PITCH) * 2) / 2 + 2.5,
  })).filter(({ k }) => k >= LENGTHS[i] * from);

  if (front)
    clearing(c, () => {
      c.beginPath();
      c.arc(x + 3.5, y + 3.5, 4.8, 0, TAU);
      c.fill();
      line.forEach((at) => c.fillRect(x + 9 + at.k, at.y - 1.5, 3, 5));
    });

  for (const cell of CELLS) {
    const shown = clamp(size * 5 - cell.away);
    c.globalAlpha = Math.max(cell.border ? 1 : 0, clamp(done * 5 - cell.away)) * shown;
    c.fillRect(x + cell.x, y + cell.y, 1, 1);
  }
  // A finished task steps back: its line gets thin.
  c.globalAlpha = 1 - 0.5 * done;
  line.forEach((at) => c.fillRect(x + 10 + at.k, at.y, 1, 2));
  c.globalAlpha = 1;

  const pop = since / 0.5;
  if (pop > 0 && pop < 1) {
    c.lineWidth = 1.1;
    c.globalAlpha = 0.9 * (1 - pop);
    c.beginPath();
    c.arc(x + 3.5, y + 3.5, 4 + 2.6 * Math.sqrt(pop), 0, TAU);
    c.stroke();
    c.globalAlpha = 1;
  }
};

/** The game. All moments are on the clock of the picture. */
const IDLE = 6;
/** From the last tick to the confetti, and from there to the new list. */
const FUSE = 0.45;
const PARTY = 1.7;
let clock = 0;
/** When the loop started the last time, and if new tasks come in then. */
let began = 0;
let fresh = false;
interface Game {
  at: number;
  touched: number;
  /** Where each task was at the start, the row that it goes to, and when it got its tick. */
  tasks: { row: number; shift: number; size: number; home: number; done: number }[];
  /** The end: a party, or nobody came back. */
  over?: { at: number; won: boolean };
}
let game: Game | undefined;
const NEVER = Infinity;

const placesNow = () => {
  const t = (clock - began) % LOOP;
  return LENGTHS.map((_, i) => {
    if (game) {
      const { row, shift, size, home } = game.tasks[i];
      const k = ramp(clock, game.at, 0.3);
      return { row: mix(row, home, k), shift: mix(shift, 0, k), size: mix(size, 1, k) };
    }
    const away = (i === 0 || i === 3) && t > GONE && t < NEW + (i ? 0.55 : 0);
    return { row: rowAt(i, t), shift: shiftAt(i, t), size: away ? 0 : 1 };
  });
};
const taskAt = (x: number, y: number) =>
  placesNow().findIndex(({ row, shift, size }, i) => {
    const [left, top] = [LEFT + shift, TOP + row * PITCH];
    return size > 0.5 && x > left - 4 && x < left + 14 + LENGTHS[i] && y > top - 0.5 && y < top + PITCH - 0.5;
  });

const hands: Hands = {
  reset() {
    game = undefined;
    fresh = false;
    began = clock = 0;
  },
  over: (x, y) => (!game?.over && taskAt(x, y) >= 0 ? 'tap' : undefined),
  tap(x, y) {
    const i = taskAt(x, y);
    if (i < 0 || game?.over) return;
    if (!game) {
      const t = (clock - began) % LOOP;
      const places = placesNow();
      const order = [0, 1, 2, 3].sort((a, b) => places[a].row - places[b].row);
      // The two that the pointer ticked keep their ticks.
      const done = (task: number) => ((task === 0 || task === 3) && t > CLICK && t < GONE ? clock - 9 : NEVER);
      game = { at: clock, touched: clock, tasks: places.map((place, k) => ({ ...place, home: order.indexOf(k), done: done(k) })) };
    }
    const { tasks } = game;
    tasks[i].done = tasks[i].done === NEVER ? clock : NEVER;
    game.touched = clock;
    if (tasks.every(({ done }) => done !== NEVER)) game.over = { at: clock + FUSE, won: true };
  },
};

/** The finished tasks burst: pieces fly up from where they were, and fall. */
const PIECES = 96;
const confetti = (c: Context, t: number) => {
  if (t < 0) return;
  for (let i = 0; i < PIECES; i++) {
    // The same numbers each time, but they look like chance.
    const [a, b, d] = [12.9, 78.2, 37.7].map((k) => Math.abs(Math.sin((i + 1) * k) * 43758.5) % 1);
    const row = i % 4;
    const own = t - 0.05 * row;
    if (own < 0) continue;
    const along = Math.floor(i / 4) / (PIECES / 4);
    const x = LEFT + (LENGTHS[row] + 10) * along + (-30 + 100 * a) * (1 - Math.exp(-1.1 * own));
    const y = TOP + row * PITCH + 3 - (14 + 34 * b) * own + 34 * own * own;
    // Each one turns, so it shows its thin side now and then.
    const thin = Math.sin(own * (6 + 8 * d) + i) > 0.2;
    c.fillRect(Math.round(x), Math.round(y), thin && d > 0.5 ? 1 : 2, thin && d <= 0.5 ? 1 : 2);
  }
};

const play = (c: Context, { tasks, over }: Game) => {
  const end = over ? clock - over.at : -1;
  const places = placesNow();
  tasks.forEach(({ done }, i) => {
    const won = over?.won;
    const gone = won ? ramp(end, 0.05 * places[i].row, 0.22) : 0;
    const row = end > 0 && !won ? mix(places[i].row, i, ramp(end, 0, 0.4)) : places[i].row;
    paint(c, i, {
      x: LEFT + places[i].shift,
      row: () => row,
      size: places[i].size * (1 - gone),
      from: gone,
      to: ramp(places[i].size, 0, 1),
      since: end > 0 && !won ? -1 : clock - done,
    });
  });
  if (over?.won) confetti(c, end);
};

const task = (c: Context, i: number, t: number) => {
  const pair = i === 0 || i === 3;
  const again = pair && t >= NEW;
  const born = NEW + (i === 3 ? 0.55 : -1);
  const gone = pair && !again ? ramp(t, GONE + (i ? 0 : 0.12), 0.4) : 0;
  // After a party, the whole list is new.
  const late = fresh && !again && t < 2 ? 0.1 * i : -9;
  paint(c, i, {
    x: LEFT + shiftAt(i, t),
    row: (ago) => rowAt(i, again ? Math.max(NEW, t - ago) : t - ago),
    size: again ? ramp(t, born, 0.25) : (1 - gone) * ramp(t, late, 0.25),
    from: gone,
    to: again ? ramp(t, born + 0.15, 0.7) : ramp(t, late + 0.1, 0.6),
    since: pair && !again ? t - CLICK - (i ? 0 : 0.22) : -1,
    front: i === 0 && t > GRAB && t < DROP + 0.3,
  });
};

const draw = (c: Context, time: number, dot: number) => {
  clock = time;
  inDots(c, dot);
  if (game && !game.over && clock - game.touched > IDLE) game.over = { at: clock, won: false };
  if (game?.over && clock - game.over.at > (game.over.won ? PARTY : 0.6)) {
    fresh = game.over.won;
    game = undefined;
    began = clock;
  }
  if (game) return play(c, game);
  if (clock - began > LOOP) fresh = false;
  const t = (clock - began) % LOOP;
  [1, 2, 3, 0].forEach((i) => task(c, i, t));

  // The line from a task to its subtask.
  const tied = ramp(t, DROP + 0.15, 0.3) * (1 - ramp(t, GONE - 0.1, 0.2));
  if (tied) {
    const y = Math.round(TOP + 2 * PITCH) + 7;
    c.fillRect(LEFT + 3, y, 1, Math.round(5 * clamp(tied * 2)));
    c.fillRect(LEFT + 3, y + 4, Math.round(5 * clamp(tied * 2 - 1)), 1);
  }

  if (t < 0.8 || t > CLICK + 1.2) return;
  // The hand comes, takes the task, and later presses the circle of the parent.
  const come = ramp(t, 0.8, 0.8);
  const held = [LEFT + 25 + shiftAt(0, Math.min(t, DROP)), TOP + 2 + rowAt(0, Math.min(t, DROP)) * PITCH];
  const go = ramp(t, DROP + 0.5, 0.7);
  const leave = ramp(t, CLICK + 0.35, 0.7);
  const press = Math.abs(t - CLICK) < 0.1 || Math.abs(t - GRAB) < 0.1 ? 1 : 0;
  const x = mix(mix(mix(36, held[0], come), LEFT + 3, go), -44, leave);
  const y = mix(mix(mix(12, held[1], come), TOP + 2 * PITCH + 3, go), 20, leave);
  stampOver(c, POINTER, Math.round(x), Math.round(y) + press);
};

export default { draw, still: 4.5, follow: 24, hands } satisfies Picture;
