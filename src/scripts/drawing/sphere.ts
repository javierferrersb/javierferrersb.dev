import { TAU } from '../math';
import type { Context } from './tools';

/** The ball: its place and its size. */
export interface Ball {
  x: number;
  y: number;
  r: number;
}
/** A line on a sphere with a radius of 1. The first number goes to the right, the second down, and the last to the front. */
export type Seam = [number, number, number][];

/** Draws a ball that turns. A small one is only a full circle. `spin` is its turn, and `leanX` and `leanZ` are the lean of its axis to the side and to the front. */
export const sphere = (c: Context, { x, y, r }: Ball, seams: Seam[], spin: number, leanX: number, leanZ: number) => {
  c.save();
  c.translate(x, y);
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  c.arc(0, 0, r + 0.8, 0, TAU);
  c.fill();
  c.globalCompositeOperation = 'source-over';
  c.beginPath();
  c.arc(0, 0, r, 0, TAU);
  if (r < 4) c.fill();
  else {
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    for (const seam of seams) {
      let drawing = false;
      for (const [sx, sy, sz] of seam) {
        // Around the upright axis, and then the lean of that axis to the side and to the front.
        const px = sx * Math.cos(spin) + sz * Math.sin(spin);
        const pz = sz * Math.cos(spin) - sx * Math.sin(spin);
        const qx = px * Math.cos(leanX) - sy * Math.sin(leanX);
        const qy = px * Math.sin(leanX) + sy * Math.cos(leanX);
        const front = pz * Math.cos(leanZ) - qy * Math.sin(leanZ);
        const down = qy * Math.cos(leanZ) + pz * Math.sin(leanZ);
        // Only the front of the ball shows.
        if (front > -0.02) {
          if (drawing) c.lineTo(qx * r, down * r);
          else c.moveTo(qx * r, down * r);
          drawing = true;
        } else drawing = false;
      }
    }
    c.stroke();
  }
  c.restore();
};
