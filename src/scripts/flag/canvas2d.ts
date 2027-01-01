import { TAU, smooth } from '../math';
import { palette } from '../motion';
import { blend, mixed } from '../page-colors';
import type { Grid, Painter } from '.';

const SHADES = 10;

/** The same calculation as the vertex shader in webgl.ts. Change both together. */
const silk = (time: number, { width, wave, zoom }: Grid) => {
  const burstAt = (stripe: number, along: number) => {
    const own = ((stripe % 12) + 12) % 12;
    const run = time * (0.25 + 0.05 * ((own * 5) % 4)) - along * 0.8 + own * 0.37;
    const behind = run - Math.floor(run);
    return smooth(0, 0.05, behind) * Math.exp(-behind * 4.6);
  };
  return (left: number, top: number) => {
    const x = left * zoom;
    const y = top * zoom;
    const bend = 0.9 * Math.sin((y / 540 + x / (wave * 2.1) - time * 0.12) * TAU);
    const big = (x / wave + y / 1400 - time * 0.21) * TAU + bend;
    const across = (y / 480 + x / (wave * 1.6) - time * 0.17) * TAU;
    const phase = (y - Math.sin(big) * wave * 0.1 - Math.sin(across) * 28.6) / 110;
    const burst = burstAt(Math.floor(phase + 0.25), left / width);
    const fold = 0.5 + 0.5 * Math.cos(big + 0.6 * Math.sin(across));
    const stripe = smooth(-0.65 - burst * 0.5, 0.8 - burst * 0.5, Math.sin(phase * TAU));
    return Math.min(1, stripe * (0.14 + 0.42 * Math.pow(fold, 1.4) + 0.75 * burst) + 0.06 * fold);
  };
};

/** Draws the flag with the processor. It loads only in a browser without WebGL 2. */
export function canvas2d(canvas: HTMLCanvasElement): Painter | undefined {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let grid: Grid;
  let shades: string[] = [];

  return {
    slow: true,
    place(next) {
      grid = next;
      ctx.setTransform(grid.scale, 0, 0, grid.scale, 0, 0);
    },
    color() {
      const { low, high, glint } = palette();
      shades = Array.from({ length: SHADES }, (_, i) => {
        const light = i / (SHADES - 1);
        return blend(mixed(low, high, light), glint, smooth(0.66, 0.86, light));
      });
    },
    draw(time, front) {
      const { dots, cell, width, height } = grid;
      const lightAt = silk(time, grid);
      const paths = shades.map(() => new Path2D());
      for (let i = 0; i < dots.length; i += 3) {
        const x = dots[i];
        const y = dots[i + 1];
        const gap = front - x - y * 0.25;
        if (gap < 0) continue;
        const light = lightAt(x, y) * dots[i + 2] * smooth(0, 160, gap);
        const r = cell * (0.06 + 0.36 * light);
        const path = paths[Math.min(SHADES - 1, Math.floor(light * SHADES))];
        // The smallest dots look the same as squares, and squares are much faster to draw.
        if (r < 1.3) path.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
        else {
          path.moveTo(x + r, y);
          path.arc(x, y, r, 0, TAU);
        }
      }
      ctx.clearRect(0, 0, width, height);
      paths.forEach((path, i) => {
        ctx.fillStyle = shades[i];
        ctx.fill(path);
      });
    },
  };
}
