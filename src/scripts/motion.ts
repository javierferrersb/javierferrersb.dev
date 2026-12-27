import { mix } from './math';

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
/** Also a phone on its side. */
export const phone = matchMedia('(max-width: 699px), (max-height: 500px)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');

declare global {
  interface Window {
    arrival?: Promise<void>;
  }
}
/** To start the dots takes several frames. After this, no movement between two pages can lose them. */
export const arrived = async () => window.arrival;

let quietUntil = 0;
/** Stops the dot pictures for a moment, and on a phone also the flag, so that a large movement gets all the time. */
export const hush = (length: number) => (quietUntil = performance.now() + length);
export const quiet = (now: number) => now < quietUntil;

type RGB = [number, number, number];

export const isDark = () => darkScheme.matches;

export const palette = () =>
  isDark()
    ? { low: [30, 44, 92] as RGB, high: [126, 166, 255] as RGB, grid: 'rgb(33 37 46)' }
    : { low: [196, 201, 212] as RGB, high: [31, 92, 255] as RGB, grid: 'rgb(231 234 240)' };

export const onSchemeChange = (run: () => void) => darkScheme.addEventListener('change', run);

/** A colour between two others. */
export const blend = (a: RGB, b: RGB, t: number) =>
  `rgb(${a.map((from, i) => Math.round(mix(from, b[i], t))).join(' ')})`;
