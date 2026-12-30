import { isDark, onSchemeChange, palette } from './motion';
import { blend, chosen } from './page-colors';

/** The four dots of `favicon.svg`, in one colour. */
const drawn = (color: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><g fill="${color}"><circle cx="5.7" cy="5.7" r="2.7"/><circle cx="21.7" cy="5.7" r="5.1"/><circle cx="5.7" cy="21.7" r="5.1"/><circle cx="21.7" cy="21.7" r="7.5"/></g></svg>`,
  )}`;

/** `favicon.svg` has both colours, but a browser reads it only once. A new address makes the tab change immediately. */
export function tabIcon() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')!;
  const update = () => {
    const { high } = palette();
    link.href = chosen() ? drawn(blend(high, high, 0)) : `/favicon-${isDark() ? 'dark' : 'light'}.svg`;
  };
  if (chosen()) update();
  onSchemeChange(update);
}
