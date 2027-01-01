import { blend, chosen, colorsOf, onColors } from './page-colors';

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

export const isDark = () => darkScheme.matches;

/** The colours of the dots now. */
export const palette = () => {
  const flag = chosen();
  const shades = colorsOf(flag)[isDark() ? 'dark' : 'light'];
  const grid = isDark() ? 'rgb(33 37 46)' : 'rgb(231 234 240)';
  return { ...shades, grid: flag ? blend(isDark() ? [24, 27, 34] : [240, 242, 246], shades.high, isDark() ? 0.1 : 0.12) : grid };
};

/** After a change of the colours or of the dark mode. */
export const onSchemeChange = (run: () => void) => {
  darkScheme.addEventListener('change', run);
  onColors(run);
};
