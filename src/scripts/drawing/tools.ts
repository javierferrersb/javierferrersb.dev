import { smooth } from '../math';

export type Context = CanvasRenderingContext2D;
export type Point = [number, number];

/**
 * For a picture that people can play with. All places are in the units of `inDots`, with 0, 0 in the middle.
 * It uses the moment of the last drawing as its clock.
 */
export interface Hands {
  /** Someone opens the picture again: everything goes back to its start. */
  reset(): void;
  /** What a finger or a mouse can do here. */
  over(x: number, y: number): 'tap' | 'pull' | undefined;
  tap(x: number, y: number): void;
  /** The mouse goes to this place, also outside the picture and without a press. The picture hides the pointer for this. */
  move?(x: number, y: number): void;
  /** Only after a press where `over` gives "pull". `x` and `y` are how far the hand went since then. */
  pull?(x: number, y: number): void;
  release?(): void;
}

/** A dot picture, one per project. */
export interface Picture {
  /**
   * Draws the picture in a 64 × 32 box, which is then sampled into dots. `t` is the time in seconds since
   * the picture came to rest, and `dot` is the space for one dot, for a picture that follows the grid.
   */
  draw(c: Context, t: number, dot: number): void;
  /** The moment that tells the most, for people who do not want motion. */
  still: number;
  /** How fast the dots follow, in milliseconds. Quick movements need less than the usual 45, or they fade. */
  follow?: number;
  hands?: Hands;
}

/** Goes from 0 to 1, softly, from `start` and for `length` seconds. */
export const ramp = (t: number, start: number, length: number) => smooth(0, length, t - start);

/** How far something wrong shakes to the side, `since` seconds after the mistake. */
export const shakeAt = (since: number) => (since < 0.4 ? Math.round(2 * Math.sin(since * 40) * (1 - since / 0.4)) : 0);

/** Puts 0, 0 in the middle, and makes one unit one dot, so that small things stay sharp. */
export const inDots = (c: Context, dot: number) => {
  const cols = c.canvas.width / dot;
  const rows = c.canvas.height / dot;
  c.setTransform(dot, 0, 0, dot, Math.floor(cols / 2) * dot, Math.floor(rows / 2) * dot);
};

/** Everything that `draw` draws takes the ink away. */
export const clearing = (c: Context, draw: () => void) => {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  draw();
  c.restore();
};
export const erase = (c: Context, x: number, y: number, w: number, h: number) => clearing(c, () => c.fillRect(x, y, w, h));

/** Small shapes. Each mark is one dot. */
export const POINTER = ['#.....', '##....', '###...', '####..', '#####.', '###...', '#.##..', '...#..'];
export const CHECK = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];
export const CROSS = ['##...##', '.##.##.', '..###..', '..###..', '.##.##.', '##...##'];
/** Stands for the language model. */
export const STAR = ['..#..', '..#..', '#####', '..#..', '..#..'];

export const stamp = (c: Context, rows: string[], x: number, y: number, size = 1) =>
  rows.forEach((row, j) =>
    [...row].forEach((mark, i) => mark === '#' && c.fillRect(x + i * size, y + j * size, size, size)),
  );
/** A shape with an empty border around it, so that it stands out from what is behind it. */
export const stampOver = (c: Context, rows: string[], x: number, y: number) => {
  clearing(c, () => [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([i, j]) => stamp(c, rows, x + i, y + j)));
  stamp(c, rows, x, y);
};
