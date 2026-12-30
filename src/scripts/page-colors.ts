import { type Flag, type RGB, flags, isFlag, usual } from '../data/colors';
import { mix } from './math';

/** The place in the storage where the choice of the visitor stays from page to page. `Base.astro` reads it, and forgets it after a reload. */
export const KEY = 'colors';

const root = document.documentElement;
const changes = new EventTarget();

export const chosen = (): Flag | undefined => (isFlag(root.dataset.colors) ? root.dataset.colors : undefined);
export const colorsOf = (flag?: Flag) => (flag ? flags[flag] : usual);

/** Gives the whole page the colours of a flag, or the usual ones. */
export function choose(flag?: Flag) {
  if (flag) root.dataset.colors = flag;
  else delete root.dataset.colors;
  try {
    if (flag) sessionStorage.setItem(KEY, flag);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Without storage, for example in a private window, the colours last until the next page.
  }
  changes.dispatchEvent(new Event('change'));
}
export const onColors = (run: () => void) => changes.addEventListener('change', run);

/** A colour between two others. */
export const mixed = (a: RGB, b: RGB, t: number) => a.map((from, i) => mix(from, b[i], t)) as RGB;
export const blend = (a: RGB, b: RGB, t: number) => `rgb(${mixed(a, b, t).map(Math.round).join(' ')})`;
