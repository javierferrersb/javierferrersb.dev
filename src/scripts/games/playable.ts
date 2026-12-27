/**
 * What all games in the dot pictures share: how one starts, ends, and gives the picture back.
 *
 * They are easter eggs. Nothing in the picture tells that they are there, and each one starts only when someone catches the
 * right thing in it.
 */
import { middle, rowsOf, write } from '../drawing/letters';
import { type Context, type Hands, type Picture, inDots } from '../drawing/tools';

/** The words at the end, the first one large. Or a drawing, with the seconds since the end. */
type Ending = string[] | ((c: Context, t: number) => void);

/** One round of a game. Places are the units of `inDots`: 0, 0 is the middle, and 32 and 16 always fit to each side. */
export abstract class Game {
  /** As soon as this is there, the game is over. */
  ending?: Ending;
  /** How long the end stays, and after how long a tap starts the next round, in seconds. */
  readonly stay: number = 3.6;
  readonly again: number = 0.8;
  /** `now` is the clock of the picture, in seconds. */
  constructor(protected now: number) {}
  /** Moves the game on by `passed` seconds, and draws it. */
  protected abstract play(c: Context, passed: number, dot: number): void;
  /** `dot` is the space for one dot, for a game that also draws its picture. */
  run(c: Context, now: number, dot = 6) {
    const passed = Math.min(0.05, now - this.now);
    this.now = now;
    this.play(c, passed, dot);
  }
  /** With "pull" the game gets `press`, `drag` and `release`. With "tap", a finger can still pull the tray down. */
  over(_x: number, _y: number): 'tap' | 'pull' | undefined {
    return 'pull';
  }
  tap(_x: number, _y: number) {}
  press(_x: number, _y: number) {}
  /** How far the finger is from the place of its press. */
  drag(_x: number, _y: number) {}
  release() {}
  /** Only for a game that `steers`: the mouse goes to this place. */
  move(_x: number, _y: number) {}
}

/** Writes lines that appear letter by letter, the first one large. */
export const words = (c: Context, lines: string[], t: number) => {
  const top = lines.length > 2 ? -14 : -10;
  lines.forEach((line, i) => {
    const shown = line.slice(0, Math.max(0, Math.ceil((t - 0.25 * i) / 0.04)));
    if (i) write(c, shown, middle(line), top + 9 + 7 * i);
    else write(c, shown, -rowsOf(line)[0].length, top, 2);
  });
};
/** Points at the top left. */
export const points = (c: Context, value: number | string) => write(c, String(value), -31, -16);
/** What is left of the time, as a line at the bottom. */
export const timer = (c: Context, left: number, from = -31, to = 31, y = 16) =>
  c.fillRect(from, y, Math.max(0, Math.round((to - from) * left)), 1);

/** How long the words at the start stay. */
const INTRO = 1.4;
/** After this many seconds without a hand, the picture comes back. */
const IDLE = 20;

/** The middle and the radius, in the units of `inDots`. */
export type Spot = [x: number, y: number, radius: number];

interface Options {
  /** What someone can catch at a moment of the picture, as circles. `t` goes on after the first loop. */
  spots: (t: number) => Spot[];
  /** The name of the game and what to do, for a game that nobody would understand without that. */
  intro?: [string, string];
  /** `t` is the moment of the picture where someone caught it. The next rounds have none. */
  start: (now: number, t?: number) => Game;
  /** The mouse moves something without a press. */
  steers?: boolean;
}

/** Hides a game in a picture. */
export const playable = (picture: Picture, { spots, intro, start, steers }: Options): Picture => {
  let clock = 0;
  /** When the loop of the picture started the last time. */
  let began = 0;
  let game: Game | undefined;
  /** Since when the words at the start are there. */
  let introduced: number | undefined;
  let ended: number | undefined;
  let touched = 0;
  /** Where the last press was, and if it still holds. */
  let place: [number, number] = [0, 0];
  let holding = false;

  const rest = () => {
    game = introduced = ended = undefined;
    holding = false;
    began = clock;
  };
  const begin = () => {
    introduced = ended = undefined;
    game = start(clock, game ? undefined : clock - began);
    touched = clock;
  };
  const active = () => (game && ended === undefined ? game : undefined);

  const hands: Hands = {
    reset() {
      clock = 0;
      rest();
    },
    over(x, y) {
      place = [x, y];
      if (active()) return game!.over(x, y);
      if (introduced !== undefined) return clock - introduced > 0.3 ? 'tap' : undefined;
      // After the end, any place starts the next round.
      if (ended !== undefined) return clock - ended > game!.again && Math.abs(x) < 34 && Math.abs(y) < 17 ? 'tap' : undefined;
      return spots(clock - began).some(([left, top, radius]) => Math.hypot(x - left, y - top) < radius) ? 'tap' : undefined;
    },
    tap(x, y) {
      touched = clock;
      if (active()) return game!.tap(x, y);
      // Someone who sees the words already knows, and so does someone who plays again.
      if (!intro || game || introduced !== undefined) begin();
      else introduced = clock;
    },
    pull(x, y) {
      touched = clock;
      if (holding) return active()?.drag(x, y);
      holding = true;
      active()?.press(...place);
    },
    release() {
      if (holding) active()?.release();
      holding = false;
    },
  };
  if (steers)
    hands.move = (x, y) => {
      if (!active()) return;
      touched = clock;
      game!.move(x, y);
    };

  const draw = (c: Context, time: number, dot: number) => {
    clock = time;
    if (ended !== undefined ? clock - ended > game!.stay : game && !holding && clock - touched > IDLE) rest();
    if (introduced !== undefined && clock - introduced > INTRO) begin();
    if (!game && introduced === undefined) return picture.draw(c, clock - began, dot);

    inDots(c, dot);
    if (!game) return words(c, intro!, clock - introduced!);
    if (ended === undefined) {
      game.run(c, clock, dot);
      if (game.ending) ended = clock;
      return;
    }
    const ending = game.ending!;
    if (typeof ending === 'function') ending(c, clock - ended);
    else words(c, ending, clock - ended);
  };
  return { ...picture, draw, hands };
};
