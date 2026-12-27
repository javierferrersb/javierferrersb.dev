/**
 * The Roast My Run picture. A dot runs the route of a run, as Strava shows it on a map. Then the route becomes
 * the coach: its two ends are the eyes, and its line is the mouth. The coach blinks, unimpressed, and laughs at the run.
 *
 * It starts at rest, with the whole route, and the face goes back to that at the end.
 */
import { type Context, type Picture, type Point, clearing, inDots, ramp } from '../drawing/tools';
import { TAU, clamp, mix } from '../math';

const RUN = 1.7;
const FINISH = 3.7;
const FACE = 4.1;
const BLINK = 4.85;
const LAUGH = 5.2;
const CALM = 7.2;
const BACK = 7.5;
const LOOP = 8.8;

/** The route and the mouth have the same number of points, so that one line can become the other. */
const STEPS = 240;
/** Puts the points at equal distances on a line. */
const even = (line: Point[]): Point[] => {
  const way = [0];
  for (let i = 1; i < line.length; i++) way.push(way[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  let j = 0;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const at = (way[way.length - 1] * i) / STEPS;
    while (j < line.length - 2 && way[j + 1] < at) j++;
    return between(line[j], line[j + 1], (at - way[j]) / (way[j + 1] - way[j]));
  });
};
const between = (a: Point, b: Point, k: number): Point => [mix(a[0], b[0], k), mix(a[1], b[1], k)];

const ROUTE = even([
  [-26, 10], [-26, 2], [-20, -2], [-20, -11], [-8, -11], [-5, -5], [6, -5], [9, -12], [21, -12],
  [25, -4], [19, 2], [19, 10], [8, 10], [4, 4], [-7, 4], [-11, 10], [-17, 10],
]);
const FLAT = even([[-13, 6], [13, 6]]);
/** Half a circle, and the line of the upper teeth back to its start. */
const OPEN = even([
  ...Array.from({ length: 41 }, (_, i): Point => [-17 * Math.cos((i / 40) * Math.PI), 13 * Math.sin((i / 40) * Math.PI)]),
  [-17, 0],
]);
const EYES = { x: 10, y: -8 };

const trace = (c: Context, points: Point[]) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
};
const line = (c: Context, points: Point[], wide = 2) => {
  c.lineWidth = wide;
  trace(c, points);
  c.stroke();
};
/** One end of the route, with an empty border. The finish is a ring. */
const end = (c: Context, [x, y]: Point, full: boolean) => {
  const circle = (r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
  };
  clearing(c, () => {
    circle(4.2);
    c.fill();
  });
  c.lineWidth = 1.3;
  circle(full ? 3.1 : 2.6);
  if (full) c.fill();
  else c.stroke();
};

const draw = (c: Context, time: number, dot: number) => {
  const t = time % LOOP;
  inDots(c, dot);
  c.lineCap = c.lineJoin = 'round';

  /** 0 is the route, and 1 is the face. */
  const face = ramp(t, FACE, 0.5) - ramp(t, BACK, 0.55);
  const open = ramp(t, LAUGH, 0.18) - ramp(t, CALM, 0.3);
  const beat = Math.sin((t - LAUGH) * TAU * 3);
  /** The whole face goes up and down while it laughs, and the mouth gets smaller and larger. */
  const bob = Math.round(1.3 * beat * open);
  const jaw = 0.91 - 0.09 * beat;

  // The runner is at the start until the run, and then goes along the route.
  const run = t < BACK ? Math.round(clamp((t - RUN) / (FINISH - RUN)) * STEPS) : 0;
  if (!face) {
    const running = t < FACE ? ramp(t, 1.5, 0.2) : 0;
    c.globalAlpha = run < STEPS ? 1 - 0.55 * running : 1;
    line(c, ROUTE);
    c.globalAlpha = 1;
    if (run) line(c, ROUTE.slice(0, run + 1));
    end(c, ROUTE[STEPS], false);
    end(c, ROUTE[run], true);
    return;
  }

  const mouth = ROUTE.map((place, i) => {
    const [x, y] = between(FLAT[i], [OPEN[i][0], OPEN[i][1] * jaw + 1], open);
    return between(place, [x, y + bob], face);
  });
  line(c, mouth, mix(2, 2.4, face));
  if (open > 0.6) {
    // The tongue stays inside the mouth.
    c.save();
    trace(c, mouth);
    c.clip();
    c.beginPath();
    c.ellipse(0, 13 * jaw + 1 + bob, 9, 6, 0, 0, TAU);
    c.fill();
    c.restore();
  }

  const y = EYES.y + bob;
  for (const side of [1, -1]) {
    const x = side * EYES.x;
    if (open > 0.5) line(c, [[x - 4, y + 2], [x, y - 2], [x + 4, y + 2]]);
    else if (t > BLINK && t < BLINK + 0.13) c.fillRect(x - 3, y, 6, 1);
    else {
      // The finish is the right eye, and the runner the left one. Both jump to their places.
      const [ex, ey] = between(ROUTE[side > 0 ? STEPS : run], [x, y], face);
      end(c, [ex, ey - 6 * Math.sin(face * Math.PI)], side < 0 || face > 0.5);
    }
  }
};

export default { draw, still: 5.95, follow: 35 } satisfies Picture;
