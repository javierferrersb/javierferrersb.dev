import { isDark, onSchemeChange } from './motion';

/** `favicon.svg` has both colours, but a browser reads it only once. A new address makes the tab change immediately. */
export function tabIcon() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')!;
  onSchemeChange(() => (link.href = `/favicon-${isDark() ? 'dark' : 'light'}.svg`));
}
