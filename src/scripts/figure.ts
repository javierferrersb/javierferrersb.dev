import type { Picture } from './drawing/tools';
import { TAU, smooth } from './math';
import { onSchemeChange, palette, quiet, reducedMotion } from './motion';
import { blend } from './page-colors';

/** The pictures, by the name that a project gives in its `figure` field. Each one loads on its own. */
const files = import.meta.glob<Picture>('./pictures/*.ts', { import: 'default' });
const pictures = new Map<string, Picture>();
export const load = async (name: string) => {
  const picture = await files[`./pictures/${name}.ts`]();
  pictures.set(name, picture);
  return picture;
};
/** Loads the pictures of all projects, one after the other, so that they are there before someone opens one. */
export const loadPictures = async () => {
  for (const path in files) {
    const name = path.match(/(\w+)\.ts$/)![1];
    if (name !== 'lost') await load(name);
  }
};

/** How long the wave takes from one picture to the next. */
const CHANGE = 760;
const SHADES = 16;
/** The pictures are drawn with this many pixels for each dot, in both directions. */
const DETAIL = 6;
/** Every picture fits in 33 rows and 64 columns of dots, and one more on each side stays empty. */
const ROWS = 35;
const COLS = 66;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** What each cell of the grid shows: the size of its dot, and its shade from grey (0) to blue (1). */
interface Cells {
  radii: Float32Array;
  shades: Float32Array;
}

/**
 * A picture made of dots. Every dot stays in its place on the grid, and only its size and shade change,
 * as in the flag. From one picture to the next, a fold of the same silk goes over the grid and leaves
 * the new picture behind it.
 */
export class Figure {
  private ctx: CanvasRenderingContext2D;
  /** The empty grid. It changes only with the size and the theme, so it is drawn once. */
  private empty = document.createElement('canvas');
  private sheet = document.createElement('canvas');
  private ink: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private cell = 7;
  private cols = 0;
  private rows = 0;

  private name = '';
  private picture?: Picture;
  private radii = new Float32Array(0);
  private target = new Float32Array(0);
  /** The picture before, while the wave goes over it. `way` is 1 to the right and -1 to the left. */
  private change?: { from: Float32Array; start: number; way: number };
  /** How long the picture has been at rest. */
  private rested = 0;
  private frame = 0;
  private last = 0;
  private visible = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    // The picture is read back for each frame, so it stays out of the graphics chip.
    this.ink = this.sheet.getContext('2d', { willReadFrequently: true })!;
    new ResizeObserver(() => {
      if (!this.fit()) return;
      this.change = undefined;
      this.rest();
      this.paint();
    }).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.play();
    }).observe(canvas);
    reducedMotion.addEventListener('change', () => this.visible && this.play());
    this.listen();
    onSchemeChange(() => {
      this.drawGrid();
      this.paint();
    });
  }

  /** Some pictures can be played with: a tap, or a pull on something in them. */
  private listen() {
    const { canvas } = this;
    /** The hands of the picture, while they can do something. */
    const hands = () => (this.change || reducedMotion.matches ? undefined : this.picture?.hands);
    const placeOf = ({ clientX, clientY }: PointerEvent): [number, number] => {
      const { left, top } = canvas.getBoundingClientRect();
      const { cols, rows, cell, width, height } = this;
      return [
        (clientX - left - (width - cols * cell) / 2) / cell - Math.floor(cols / 2),
        (clientY - top - (height - rows * cell) / 2) / cell - Math.floor(rows / 2),
      ];
    };
    let start: { x: number; y: number; at: [number, number] } | undefined;
    let pulling = false;

    canvas.addEventListener('pointerdown', (event) => {
      const own = hands();
      start = undefined;
      if (!own || !event.isPrimary || event.button) return;
      const at = placeOf(event);
      const what = own.over(...at);
      if (!what) return;
      start = { x: event.clientX, y: event.clientY, at };
      if (what !== 'pull') return;
      // This press belongs to the picture, and does not pull the tray down.
      event.stopImmediatePropagation();
      pulling = true;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = own.move ? 'none' : 'grabbing';
      own.pull?.(0, 0);
    });
    // The page must not scroll below a finger that holds something.
    canvas.addEventListener('touchstart', (event) => pulling && event.preventDefault(), { passive: false });
    canvas.addEventListener('pointermove', (event) => {
      const own = hands();
      if (!own) return;
      const [x, y] = placeOf(event);
      if (pulling) return own.pull?.(x - start!.at[0], y - start!.at[1]);
      if (event.pointerType !== 'mouse') return;
      const what = own.over(x, y);
      canvas.style.cursor = what ? { tap: 'pointer', pull: own.move ? 'none' : 'grab' }[what] : '';
    });
    addEventListener('pointermove', (event) => {
      const own = hands();
      if (own?.move && !pulling && event.pointerType === 'mouse') own.move(...placeOf(event));
    });
    canvas.addEventListener('pointerup', (event) => {
      const own = hands();
      // A finger that moved wanted something else, for example to pull the tray.
      if (!own || !start || pulling || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) return;
      own.tap(...start.at);
    });
    canvas.addEventListener('lostpointercapture', () => {
      if (!pulling) return;
      pulling = false;
      canvas.style.cursor = '';
      this.picture?.hands?.release?.();
    });
  }

  /** `way` is the direction of the wave: 1 to the right, -1 to the left. At 0, the new picture is simply there. */
  async show(name: string, way = 0) {
    this.name = name;
    if (!pictures.has(name)) {
      // On a slow connection, an old picture must not stay under a new title.
      if (!way) this.swap(undefined, 0);
      await load(name);
      // Someone may be at another project already.
      if (this.name !== name) return;
    }
    this.swap(pictures.get(name), way);
  }

  private swap(picture: Picture | undefined, way: number) {
    const now = performance.now();
    const before = this.radii;
    const resized = this.fit();
    this.picture = picture;
    if (!this.width) return;
    this.rest();
    if (!way || reducedMotion.matches || resized || before.length !== this.radii.length) this.change = undefined;
    else if (this.change) {
      // One wave at a time: it goes on, and the dots behind it ease to the newest picture.
      this.target = this.radii;
      this.radii = before;
    } else this.change = { from: before, start: now, way };
    this.paint(now);
    this.play();
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.change = undefined;
    this.name = '';
  }

  /** Follows the size of the canvas on the page. Tells if it changed. */
  private fit() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || (width === this.width && height === this.height)) return false;
    [this.width, this.height] = [width, height];
    // A larger picture gets larger dots, and not more of them. So a line that is one dot thick stays sharp.
    this.cell = Math.min(height / ROWS, width / COLS);
    // The small number makes up for rounding.
    this.rows = Math.floor(height / this.cell + 0.001);
    this.cols = Math.floor(width / this.cell + 0.001);
    const scale = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [this.canvas, this.empty]) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.sheet.width = this.cols * DETAIL;
    this.sheet.height = this.rows * DETAIL;
    this.drawGrid();
    return true;
  }

  private drawGrid() {
    const c = this.empty.getContext('2d')!;
    c.setTransform(this.ctx.getTransform());
    c.clearRect(0, 0, this.width, this.height);
    c.fillStyle = palette().grid;
    for (let row = 0; row < this.rows; row++)
      for (let col = 0; col < this.cols; col++) c.fillRect(this.x(col) - 0.6, this.y(row) - 0.6, 1.2, 1.2);
  }

  private play() {
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now: number) => {
      this.frame = requestAnimationFrame(tick);
      const passed = now - this.last;
      // At most 60 frames per second, also on faster screens.
      if (passed < 15) return;
      this.last = now;
      if (this.change) {
        this.ease(Math.min(passed, 50), 70);
        if (now - this.change.start >= CHANGE) this.change = undefined;
        this.paint(now);
      } else if (quiet(now)) return;
      else if (this.visible && this.picture && !reducedMotion.matches) {
        if (this.sway(Math.min(passed, 50))) this.paint(now);
      } else {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
      }
    };
    this.frame = requestAnimationFrame(tick);
  }

  /** Puts the picture at its start. */
  private rest() {
    this.rested = 0;
    this.picture?.hands?.reset();
    this.canvas.style.cursor = '';
    const size = this.cols * this.rows;
    this.radii = new Float32Array(size);
    this.sample(reducedMotion.matches ? (this.picture?.still ?? 0) : 0, this.radii);
    this.target = this.radii.slice();
  }

  /** Moves the picture on. Tells if a dot changed. */
  private sway(passed: number) {
    this.rested += passed / 1000;
    this.sample(this.rested, this.target);
    return this.ease(passed, this.picture?.follow ?? 45);
  }

  /** Each dot eases to its new size, so none of them jumps. Tells if a dot changed. */
  private ease(passed: number, follow: number) {
    const { radii, target } = this;
    const k = 1 - Math.exp(-passed / follow);
    let moved = false;
    for (let i = 0; i < target.length; i++) {
      const step = target[i] - radii[i];
      if (!step) continue;
      moved = true;
      radii[i] = Math.abs(step) < 0.01 ? target[i] : radii[i] + step * k;
    }
    return moved;
  }

  /** Draws the picture at time `t`, and writes the dot size for each cell of the grid. */
  private sample(t: number, radii: Float32Array) {
    const { ink: c, sheet, cell, cols, rows } = this;
    if (!this.picture || !radii.length) return;
    const { width, height } = sheet;
    c.clearRect(0, 0, width, height);
    c.save();
    const scale = Math.min(width / 64, height / 32) * 0.86;
    c.translate((width - 64 * scale) / 2, (height - 32 * scale) / 2);
    c.scale(scale, scale);
    this.picture.draw(c, t, DETAIL);
    c.restore();

    const { data } = c.getImageData(0, 0, width, height);
    // The outer line of dots stays empty.
    for (let row = 1; row < rows - 1; row++)
      for (let col = 1; col < cols - 1; col++) {
        let sum = 0;
        for (let y = 0; y < DETAIL; y++) {
          const start = ((row * DETAIL + y) * width + col * DETAIL) * 4 + 3;
          for (let x = 0; x < DETAIL; x++) sum += data[start + x * 4];
        }
        const filled = sum / (DETAIL * DETAIL * 255);
        radii[row * cols + col] = filled > 0.3 ? cell * (0.2 + 0.22 * filled) : 0;
      }
  }

  private x(col: number) {
    return (col + 0.5) * this.cell + (this.width - this.cols * this.cell) / 2;
  }
  private y(row: number) {
    return (row + 0.5) * this.cell + (this.height - this.rows * this.cell) / 2;
  }

  /** What the grid shows in the middle of a change. */
  private cells(now: number, { from, start, way }: NonNullable<Figure['change']>): Cells {
    const { radii, width, height, cell, cols } = this;
    const t = (now - start) / 1000;
    const reach = Math.max(150, width * 0.42);
    const front = -70 + (width + reach + 70) * easeInOut(Math.min(1, (t * 1000) / CHANGE));
    const next: Cells = { radii: new Float32Array(radii.length), shades: new Float32Array(radii.length) };
    for (let i = 0; i < radii.length; i++) {
      const x = this.x(i % cols);
      const y = this.y(Math.floor(i / cols));
      const along = way > 0 ? x : width - x;
      // The edge of the silk is not straight, and folds run through it.
      const behind = front - along - 26 * Math.sin((y / height) * 4.2 + t * 5);
      const fold = 0.5 + 0.5 * Math.sin(((y - 20 * Math.sin(along / 70 - t * 6)) / 62) * TAU);
      const light = smooth(-34, 6, behind) * Math.exp(-Math.max(0, behind - 6) / (reach * 0.3)) * (0.3 + 0.7 * fold);
      const old = 1 - smooth(-24, 24, behind);
      const fresh = smooth(reach * 0.12, reach * 0.62, behind);
      const picture = from[i] * old + radii[i] * fresh;
      const silk = light > 0.06 ? cell * (0.08 + 0.34 * light) : 0;
      next.radii[i] = Math.max(picture, silk);
      next.shades[i] = picture >= silk ? Math.max(light, old, fresh) : 0.25 + 0.75 * light;
    }
    return next;
  }

  private paint(now = performance.now()) {
    const { ctx, cols } = this;
    const { low, high } = palette();
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(this.empty, 0, 0, this.width, this.height);

    // All dots of one shade are one path.
    const { radii, shades } = this.change ? this.cells(now, this.change) : { radii: this.radii, shades: undefined };
    const paths: (Path2D | undefined)[] = [];
    for (let i = 0; i < radii.length; i++) {
      const r = radii[i];
      if (r <= 0.3) continue;
      const x = this.x(i % cols);
      const y = this.y(Math.floor(i / cols));
      const path = (paths[shades ? Math.round(shades[i] * (SHADES - 1)) : SHADES - 1] ??= new Path2D());
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
    }
    paths.forEach((path, shade) => {
      if (!path) return;
      ctx.fillStyle = blend(low, high, shade / (SHADES - 1));
      ctx.fill(path);
    });
  }
}
