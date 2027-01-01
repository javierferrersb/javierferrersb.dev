import { overflow } from './overflow';
import { Figure } from './figure';
import { warm } from './gallery/flight';
import { ticks } from './haptics';
import { loops } from './loops';
import { limit } from './math';
import { hush, reducedMotion } from './motion';

/**
 * Opens projects in a tray over the page. Without JavaScript, or in a new tab,
 * the same links go to the full project page.
 */
export function tray(dialog: HTMLDialogElement, links: HTMLAnchorElement[]) {
  const holder = dialog.querySelector<HTMLElement>('[data-content]')!;
  const canvas = dialog.querySelector('canvas')!;
  const count = dialog.querySelector<HTMLElement>('[data-count]')!;
  const templates = new Map(
    [...document.querySelectorAll<HTMLTemplateElement>('template[data-project]')].map((t) => [t.dataset.project!, t]),
  );
  /** They give the browser bars their colour. They must be above the tray, which moves past them. */
  const edges = dialog.querySelectorAll<HTMLElement>(':scope > .edge');
  const slugs = links.map((link) => link.dataset.slug!);
  const homeTitle = document.title;
  const figure = new Figure(canvas);
  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
  /** A little longer than the tray takes to open. */
  const SETTLE = 560;
  let index = -1;

  const fill = (next: number) => {
    const template = templates.get(slugs[next])!;
    const page = document.createElement('div');
    page.className = 'tray-page';
    page.append(template.content.cloneNode(true));
    const title = page.querySelector('h1, h2')!;
    title.id = 'tray-title';
    count.textContent = `${next + 1} of ${slugs.length}`;
    document.title = `${title.textContent} · Javier Ferrer`;
    return { page, figure: template.dataset.figure! };
  };

  /** `direction` is 1 to the next project and -1 to the one before, also from the last one to the first. */
  const show = (next: number, direction = next > index ? 1 : -1) => {
    const opening = !dialog.open;
    if (!opening && next === index) return;
    const { page, figure: name } = fill(next);
    index = next;
    page.querySelectorAll<HTMLElement>('.actions, [data-row]').forEach(overflow);
    setTimeout(() => {
      if (!page.isConnected) return;
      warm(page.querySelector('.project')!);
      loops(page);
    }, SETTLE);

    if (opening) {
      hush(SETTLE);
      holder.replaceChildren(page);
      dialog.showModal();
      edges.forEach((edge) => {
        edge.hidePopover?.();
        edge.showPopover?.();
      });
      dialog.focus();
      holder.scrollTop = 0;
      figure.show(name);
      return;
    }

    // The back button can come here from an open gallery, which holds the dots.
    hush(0);
    // Tray to tray: the height follows the content while old and new cross over.
    const before = holder.getBoundingClientRect().height;
    const old = holder.querySelector<HTMLElement>('.tray-page:not([data-leaving])');
    holder.querySelectorAll('[data-leaving]').forEach((node) => node.remove());
    holder.getAnimations().forEach((animation) => animation.cancel());
    old?.remove();
    holder.append(page);
    holder.scrollTop = 0;
    const after = holder.getBoundingClientRect().height;
    figure.show(name, direction);
    if (reducedMotion.matches || !old) return;

    old.dataset.leaving = '';
    old.setAttribute('aria-hidden', 'true');
    old.querySelector('#tray-title')?.removeAttribute('id');
    old.inert = true;
    holder.append(old);
    old.animate({ opacity: [1, 0], transform: ['none', `translateX(${-18 * direction}px)`] }, { duration: 160, easing: 'ease-out', fill: 'forwards' }).onfinish = () => old.remove();
    page.animate({ opacity: [0, 1], transform: [`translateX(${28 * direction}px)`, 'none'] }, { duration: 420, delay: 60, easing: EASE, fill: 'backwards' });
    holder.dataset.resizing = '';
    const resize = holder.animate({ height: [`${before}px`, `${after}px`] }, { duration: 460, easing: EASE });
    resize.onfinish = () => delete holder.dataset.resizing;
  };

  const step = (by: number) => {
    const next = (index + by + slugs.length) % slugs.length;
    history.replaceState({ tray: true }, '', links[next].href);
    show(next, by);
  };

  links.forEach((link, i) =>
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.pushState({ tray: true }, '', link.href);
      show(i);
    }),
  );
  dialog.querySelector('[data-previous]')!.addEventListener('click', () => step(-1));
  dialog.querySelector('[data-next]')!.addEventListener('click', () => step(1));
  dialog.querySelectorAll<HTMLButtonElement>('[data-previous], [data-next]').forEach(ticks);
  dialog.querySelector('[data-close]')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    // There, the arrows move the gallery.
    if ((event.target as Element).closest('.gallery')) return;
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
    // The focus is on the tray and not on the text in it, so the browser would not scroll the text.
    const down = { ArrowDown: 1, ArrowUp: -1, PageDown: Infinity, PageUp: -Infinity }[event.key];
    if (!down || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const text = holder.scrollHeight > holder.clientHeight + 1 ? holder : holder.querySelector('.tray-page:not([data-leaving]) .prose')!;
    const page = text.clientHeight * 0.85;
    text.scrollBy(0, limit(down * 48, -page, page));
  });
  // Not with `closedby`: in Safari, the same tap then also opens the project that lies below it.
  const outside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return target === dialog && (x < left || x > right || y < top || y > bottom);
  };
  let pressed = false;
  dialog.addEventListener('pointerdown', (event) => (pressed = outside(event)));
  dialog.addEventListener('click', (event) => pressed && outside(event) && dialog.close());

  dialog.addEventListener('close', () => {
    const link = links[index];
    index = -1;
    figure.stop();
    holder.querySelectorAll('video').forEach((video) => video.pause());
    // The browser's back button closes both. An open gallery would block the page.
    holder.querySelector<HTMLDialogElement>('dialog[open]')?.close();
    hush(SETTLE);
    document.title = homeTitle;
    if (history.state?.tray) history.back();
    link?.focus({ preventScroll: true });
  });
  addEventListener('popstate', () => {
    const slug = links.findIndex((link) => new URL(link.href).pathname === location.pathname);
    if (slug >= 0) show(slug);
    else if (dialog.open) dialog.close();
  });

  // Pull the picture down to close, as on a phone. A picture that is a game can keep a press for itself.
  let pulling = false;
  let start = 0;
  let pulled = 0;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    pulling = true;
    start = event.clientY;
    pulled = 0;
    canvas.setPointerCapture(event.pointerId);
    dialog.style.transition = 'none';
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pulling) return;
    const distance = event.clientY - start;
    pulled = distance > 0 ? distance : distance * 0.15;
    dialog.style.translate = `0 ${pulled}px`;
  });
  const release = () => {
    if (!pulling) return;
    pulling = false;
    dialog.style.transition = '';
    dialog.style.translate = '';
    if (pulled > 90) dialog.close();
    pulled = 0;
  };
  canvas.addEventListener('lostpointercapture', release);
}
