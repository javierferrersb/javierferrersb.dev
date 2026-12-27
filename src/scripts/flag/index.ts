import { limit, smooth } from '../math';
import { onSchemeChange, phone, quiet, reducedMotion } from '../motion';
import { webgl } from './webgl';

export interface Grid {
  /** x, y and strength of each dot, one after the other. */
  dots: number[];
  width: number;
  height: number;
  cell: number;
  /** Length of the largest wave. */
  wave: number;
  /** How much more of the flag fits in the same space. Above 1 on phones, so that they do not show only one fold. */
  zoom: number;
  /** Canvas pixels per CSS pixel. */
  scale: number;
}
export interface Painter {
  place(grid: Grid): void;
  color(): void;
  /** `front` is how far the flag has unrolled. */
  draw(time: number, front: number): void;
  /** Uses the processor, so it waits while something large moves. */
  slow?: boolean;
}

const INTRO = 1500;

/** Finds where the dots go. This runs only when the size changes, not for each frame. */
function measure(canvas: HTMLCanvasElement): Grid {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const wide = width > 760;
  const cell = wide ? 11 : 8;
  const zoom = wide ? 1 : limit(600 / width, 1, 1.7);
  // How strong the flag is at each place. It fills the top except around the links, stays above
  // the text, and runs down beside it if there is room.
  const text = canvas.parentElement!.querySelector('h1')!.getBoundingClientRect();
  const links = document.querySelector('.top nav')!.getBoundingClientRect();
  const { top, left } = canvas.getBoundingClientRect();
  const above = (text.top - top - 8) / height;
  const beside = wide ? (text.right + 40) / width : 2;
  const dots: number[] = [];
  for (let y = cell / 2; y < height; y += cell)
    for (let x = cell / 2; x < width; x += cell) {
      const edge = above + (0.96 - above) * smooth(beside - 0.06, beside + 0.16, x / width);
      const fromLinks = Math.hypot(
        Math.max(links.left - left - x, 0, x + left - links.right),
        Math.max(links.top - top - y, 0, y + top - links.bottom),
      );
      const strength = smooth(0, 60, fromLinks) * (1 - smooth(edge - 0.2, edge, y / height));
      if (strength >= 0.03) dots.push(x, y, strength);
    }
  const wave = limit(width * zoom * 0.5, 300, 620) * 1.35;
  return { dots, width, height, cell, wave, zoom, scale: Math.min(devicePixelRatio || 1, 2) };
}

/** A striped flag of silk, made of dots. It moves from left to right, and unrolls when the page opens. */
export async function flag(canvas: HTMLCanvasElement) {
  const painter = webgl(canvas, () => refresh()) ?? (await import('./canvas2d')).canvas2d(canvas);
  if (!painter) return;

  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  /** Time spent waiting, so that the flag goes on from where it stopped. */
  let skipped = 0;
  let visible = true;
  const born = performance.now();

  const draw = (now = performance.now()) => {
    const time = now - skipped;
    const age = reducedMotion.matches ? INTRO : time - born;
    painter.draw(time / 1000, age >= INTRO ? 1e6 : (1 - Math.pow(1 - age / INTRO, 2)) * (width + 260));
  };
  const refresh = () => {
    const grid = measure(canvas);
    ({ width, height } = grid);
    canvas.width = Math.round(width * grid.scale);
    canvas.height = Math.round(height * grid.scale);
    painter.place(grid);
    painter.color();
    draw();
  };

  /** An open gallery covers the whole page. While it opens and closes, the flag shows behind it. */
  const covered = () => document.querySelector('.gallery[open]:not([data-flying])') !== null;
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // At most 60 frames per second, also on faster screens.
    if (now - last < 15) return;
    if (phone.matches || painter.slow ? quiet(now) : covered()) {
      skipped += now - last;
      last = now;
      return;
    }
    last = now;
    draw(now);
  };
  const update = () => {
    const run = visible && !document.hidden && !reducedMotion.matches;
    if (run && !frame) frame = requestAnimationFrame(tick);
    if (!run) {
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
    }
  };

  refresh();
  new ResizeObserver(() => {
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) refresh();
  }).observe(canvas);
  document.fonts.ready.then(refresh);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);
  onSchemeChange(() => {
    painter.color();
    draw();
  });
}
