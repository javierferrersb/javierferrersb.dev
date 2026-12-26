export const TAU = Math.PI * 2;
/** Keeps `v` between two numbers. */
export const limit = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
export const clamp = (v: number) => limit(v, 0, 1);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Goes softly from 0 to 1 while `v` goes from `a` to `b`. */
export const smooth = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
