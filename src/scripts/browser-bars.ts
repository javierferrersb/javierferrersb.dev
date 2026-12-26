/** The bars of the browser take the colour of what is open. Newer Safari versions read it from the body, and others read it here. */
export function browserBars() {
  const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
  const usual = metas.map((meta) => meta.content);
  new MutationObserver(() => {
    const colour = document.querySelector('dialog[open]') && getComputedStyle(document.body).backgroundColor;
    metas.forEach((meta, i) => (meta.content = colour || usual[i]));
  }).observe(document.body, { subtree: true, attributeFilter: ['open'] });
}
