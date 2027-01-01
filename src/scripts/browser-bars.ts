import type { RGB } from '../data/colors';
import { blend, chosen, colorsOf, onColors } from './page-colors';

/** The background of the page in light and in dark mode, as `--bg` in the styles. */
const usual = (): string[] => {
  const flag = chosen();
  if (!flag) return ['#ffffff', '#0c0d10'];
  const { light, dark } = colorsOf(flag);
  return [blend([255, 255, 255] as RGB, light.high, 0.04), blend([12, 13, 16] as RGB, dark.high, 0.05)];
};

/** The bars of the browser take the colour of what is open. Newer Safari versions read it from the body, and others read it here. */
export function browserBars() {
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  const update = () => {
    const colour = document.querySelector('dialog[open]') && getComputedStyle(document.body).backgroundColor;
    metas.forEach((meta, i) => (meta.content = colour || usual()[i]));
  };
  if (chosen()) update();
  new MutationObserver(update).observe(document.body, { subtree: true, attributeFilter: ['open'] });
  onColors(update);
}
