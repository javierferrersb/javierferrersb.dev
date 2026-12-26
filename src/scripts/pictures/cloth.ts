/**
 * The picture for the robot that learns to grasp cloth. The sheet lies down on a table, and a gripper tries
 * to take it: first it closes too high, then the edge slips out, and the third time it works.
 *
 * On the table, the cloth is a small simulation: points with a weight, held together by threads.
 */
import { type Context, type Picture, clearing, inDots, ramp } from '../drawing/tools';
import { TAU } from '../math';

const COLS = 15;
const ROWS = 9;
const COUNT = COLS * ROWS;
const WIDTH = 38;
const DEPTH = 20;
const LIE = 1.3;
const LAID = 2.2;
const OPEN_UP = 10.3;
const LOOP = 11.8;

/** Where the fingers are: the time, the place from left to right, and the height over the table. */
const WAY = [
  [2, -7, 32],
  [2.9, -7, 6.5],
  [3.4, -7, 6.5],
  [3.9, -7, 13],
  [4.6, 16.3, 13],
  [5.1, 16.3, 0.6],
  [5.4, 16.3, 0.6],
  [6.1, 14, 9],
  [6.4, 14, 10],
  [7, 0, 13],
  [7.5, 0, 0.6],
  [7.8, 0, 0.6],
  [8.8, 0, 13],
  [9.4, -5, 13],
  [10.1, 5, 13],
  [10.4, 4, 13],
  [11.1, 4, 34],
];
/** When the gripper is closed, and the point of the cloth that it holds then. */
const GRIPS = [
  { from: 3.05, to: 3.6 },
  { from: 5.2, to: 6.15, col: 13, row: 4 },
  { from: 7.6, to: OPEN_UP, col: 7, row: 4 },
];
const grip = (t: number) => {
  const next = Math.max(1, WAY.findIndex(([at]) => at > t));
  const [a, b] = [WAY[next - 1], WAY[next]];
  const k = ramp(t, a[0], b[0] - a[0]);
  return { x: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, z: DEPTH / 2 };
};

const at = (col: number, row: number) => row * COLS + col;
const home = (i: number) => ({ x: ((i % COLS) / (COLS - 1) - 0.5) * WIDTH, h: (Math.floor(i / COLS) / (ROWS - 1)) * DEPTH });

/** The threads: two points, their distance, and how stiff they are. */
const threads: [number, number, number, number][] = [];
for (let row = 0; row < ROWS; row++)
  for (let col = 0; col < COLS; col++)
    for (const [i, j, stiff] of [[1, 0, 0.5], [0, 1, 0.5], [1, 1, 0.3], [-1, 1, 0.3], [2, 0, 0.06], [0, 2, 0.06]]) {
      if (col + i < 0 || col + i >= COLS || row + j >= ROWS) continue;
      threads.push([at(col, row), at(col + i, row + j), Math.hypot((i * WIDTH) / (COLS - 1), (j * DEPTH) / (ROWS - 1)), stiff]);
    }

/** The sheet while it lies down. `k` is 0 when it stands, and 1 when it lies. */
const lying = (t: number, k: number, out: Float32Array) => {
  for (let i = 0; i < COUNT; i++) {
    const { x, h } = home(i);
    const wave = Math.sin(x * 0.23 + h * 0.07 + (t / LOOP) * TAU * 2);
    const angle = ((1 - k) * Math.PI) / 2;
    out[i * 3] = x;
    out[i * 3 + 1] = (h + 2.8 * wave) * Math.sin(angle) + 0.7 * (1 + wave) * k;
    out[i * 3 + 2] = h * Math.cos(angle);
  }
  return out;
};

const STEP = 1 / 60;
/** Calculates where all points are, from the two steps before. */
const step = (t: number, before: Float32Array, earlier: Float32Array) => {
  const now = before.slice();
  for (let i = 0; i < now.length; i++) {
    const speed = (before[i] - earlier[i]) * 0.985;
    now[i] += speed - (i % 3 === 1 ? 90 * STEP * STEP : 0);
  }
  const held = GRIPS.find(({ from, to, col }) => col !== undefined && t >= from && t < to);
  const hand = grip(t);
  for (let round = 0; round < 12; round++) {
    for (const [a, b, length, stiff] of threads) {
      const [i, j] = [a * 3, b * 3];
      const [dx, dy, dz] = [now[j] - now[i], now[j + 1] - now[i + 1], now[j + 2] - now[i + 2]];
      const pull = (1 - length / (Math.hypot(dx, dy, dz) || 1)) * stiff;
      now[i] += dx * pull;
      now[i + 1] += dy * pull;
      now[i + 2] += dz * pull;
      now[j] -= dx * pull;
      now[j + 1] -= dy * pull;
      now[j + 2] -= dz * pull;
    }
    if (held)
      for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        // The fingers pull the cloth together a little.
        const p = at(held.col! + i, held.row! + j) * 3;
        now[p] = hand.x + i * 1.1;
        now[p + 1] = hand.y;
        now[p + 2] = hand.z + j * 1.1;
      }
    // The table holds the cloth, and slows what slides on it.
    for (let i = 0; i < now.length; i += 3)
      if (now[i + 1] < 0) {
        now[i + 1] = 0;
        now[i] += (before[i] - now[i]) * 0.3;
        now[i + 2] += (before[i + 2] - now[i + 2]) * 0.3;
      }
  }
  return now;
};
/** Every step that is calculated already, with its time. The loop is always the same, so this happens only once. */
const steps: { t: number; points: Float32Array }[] = [];
/** The cloth at a moment on the table. */
const simulate = (t: number) => {
  if (!steps.length) steps.push({ t: LAID, points: lying(LAID, 1, new Float32Array(COUNT * 3)) });
  for (let last = steps.at(-1)!; last.t + STEP <= t; last = steps.at(-1)!)
    steps.push({ t: last.t + STEP, points: step(last.t, last.points, (steps.at(-2) ?? last).points) });
  // The times are sums, so rounding can move the step by one.
  let i = Math.min(steps.length - 1, Math.floor((t - LAID) / STEP));
  while (steps[i].t > t) i--;
  while (steps[i + 1]?.t <= t) i++;
  return steps[i].points;
};

const FRONT = 10;
const gripper = (c: Context, x: number, y: number, closed: number) => {
  const half = 4.5 - 3 * closed;
  const parts = [
    [x - 1.5, -40, 3, y - 7 + 40],
    [x - 5.5, y - 8, 11, 2],
    [x - half - 2, y - 6, 2, 6],
    [x + half, y - 6, 2, 6],
  ];
  clearing(c, () => {
    parts.forEach(([x, y, w, h]) => c.fillRect(x - 1, y - 1, w + 2, h + 1));
  });
  parts.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
};

const falling = new Float32Array(COUNT * 3);
const standing = new Float32Array(COUNT * 3);
const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);

  const lie = ramp(t, LIE, LAID - LIE);
  const now = t < LAID ? lying(t, lie, falling) : simulate(Math.min(t, OPEN_UP + 1.2));
  const back = ramp(t, OPEN_UP + 0.05, 1.1);
  lying(t, 0, standing);

  // From the front, and a little from above.
  const screen = Array.from({ length: COUNT }, (_, i) => {
    const [x, y, z] = [now[i * 3], now[i * 3 + 1], now[i * 3 + 2]];
    const flat = [x + 0.3 * (z - (DEPTH / 2) * lie), FRONT - y - 0.6 * z];
    const up = [standing[i * 3], FRONT - standing[i * 3 + 1]];
    return [flat[0] + (up[0] - flat[0]) * back, flat[1] + (up[1] - flat[1]) * back];
  });
  // The parts at the back come first, and those in front cover them.
  const cells = [];
  for (let row = 0; row < ROWS - 1; row++)
    for (let col = 0; col < COLS - 1; col++) {
      const corners = [at(col, row), at(col + 1, row), at(col + 1, row + 1), at(col, row + 1)];
      cells.push({ row, col, corners, z: corners.reduce((sum, i) => sum + now[i * 3 + 2], 0) });
    }
  cells.sort((a, b) => b.z - a.z);
  c.lineWidth = 1.15;
  c.lineCap = c.lineJoin = 'round';
  for (const { row, col, corners } of cells) {
    const [a, b, d, e] = corners.map((i) => screen[i]);
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    [a, b, d, e].forEach(([x, y]) => c.lineTo(x, y));
    c.fill();
    c.globalCompositeOperation = 'source-over';
    // Only every second thread shows. Both of its neighbors draw it, because each one clears its own area.
    c.beginPath();
    const edge = (p: number[], q: number[]) => {
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
    };
    if (row % 2 === 0) edge(a, b);
    else edge(d, e);
    if (col % 2 === 0) edge(a, e);
    else edge(b, d);
    c.stroke();
  }

  if (t > WAY[0][0] && t < WAY.at(-1)![0]) {
    const hand = grip(t);
    const closed = GRIPS.reduce((sum, { from, to }) => sum + ramp(t, from - 0.2, 0.2) * (1 - ramp(t, to, 0.2)), 0);
    gripper(c, Math.round(hand.x), Math.round(FRONT - hand.y - 0.6 * hand.z) + 1, closed);
  }
};

export default { draw, still: 8.9 } satisfies Picture;
