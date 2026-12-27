/** Bots collect the addresses that they find in a page, so this one is in parts until a person uses the link. */
export function email(link: HTMLAnchorElement) {
  // From the end to the start. The build would join a plain sum of texts into the full address.
  const parts = ['dev', 'javierferrersb', 'contact'];
  const fill = () => {
    const [name, ...domain] = parts.toReversed();
    link.href = `mailto:${name}@${domain.join('.')}`;
  };
  // A screen reader can click without the others.
  for (const use of ['pointerenter', 'pointerdown', 'focus', 'click']) link.addEventListener(use, fill, { once: true });
}
