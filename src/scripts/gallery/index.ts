import { limit } from '../math';
import { resume } from '../loops';
import { hush, reducedMotion } from '../motion';
import { flight, itemOf, warm } from './flight';
import { swipe } from './swipe';
import { zoom } from './zoom';

/** Back to the poster and its play button. */
function rewind(video: HTMLVideoElement) {
  video.controls = false;
  video.load();
  video.parentElement!.querySelector<HTMLElement>('[data-play]')!.hidden = false;
}

/**
 * Plays the video again and again. Not with `loop`: on an iPhone with the player's controls, that leaves the last
 * picture and the time 00:00 on the screen. So the video goes back a moment before its end, while it still plays.
 */
function repeat(video: HTMLVideoElement) {
  let timer = 0;
  const left = () => video.duration - video.currentTime;
  const back = () => {
    if (!video.paused && left() < 0.2) video.currentTime = 0;
  };
  video.ontimeupdate = () => {
    clearTimeout(timer);
    // This event comes about four times a second, so the last part needs a timer.
    if (!video.paused && left() < 0.6) timer = window.setTimeout(back, Math.max(0, (left() - 0.08) / video.playbackRate) * 1000);
  };
  // If the timer was too late.
  video.onended = () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  };
}

const SLIDE = 180;
const slideOf = (slides: Element) => Math.round(slides.scrollLeft / slides.clientWidth);

/**
 * Goes to a slide at once, and lets the pictures catch up from where you see them now.
 * So the next key press never has to wait for this one.
 */
function go(slides: HTMLElement, index: number) {
  const items = [...slides.children].map(itemOf);
  const next = limit(index, 0, items.length - 1);
  const shift = new DOMMatrix(getComputedStyle(items[0]).transform).m41;
  const before = slides.scrollLeft;
  slides.scrollTo({ left: next * slides.clientWidth, behavior: 'instant' });
  const offset = shift + slides.scrollLeft - before;
  if (reducedMotion.matches || !offset) return;
  items.forEach((item) => {
    item.getAnimations().forEach((animation) => animation.cancel());
    item.animate({ transform: [`translateX(${offset}px)`, 'none'] }, { duration: SLIDE, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  });
}

/** Marks the preview of the picture that shows, and the arrows that have nowhere to go. */
function select(gallery: Element, current: number, behavior: ScrollBehavior = reducedMotion.matches ? 'instant' : 'smooth') {
  const thumbs = gallery.querySelectorAll<HTMLElement>('[data-thumb]');
  if (thumbs[current]?.hasAttribute('aria-current')) return;
  thumbs.forEach((thumb, i) => (i === current ? thumb.setAttribute('aria-current', 'true') : thumb.removeAttribute('aria-current')));
  // A row with many previews scrolls. The current one goes to its middle.
  const row = thumbs[current]?.closest<HTMLElement>('.many');
  if (row) {
    const { offsetLeft, offsetWidth } = thumbs[current];
    row.scrollTo({ left: offsetLeft + (offsetWidth - row.clientWidth) / 2, behavior });
  }
  // Not `disabled`: that would take the focus away, and the arrow keys with it.
  gallery.querySelectorAll<HTMLElement>('[data-step]').forEach((step) => {
    step.ariaDisabled = String(!thumbs[current + Number(step.dataset.step)]);
  });
}

function open(button: HTMLElement, pressed: MouseEvent) {
  const project = button.closest('.project')!;
  const previews = [...project.querySelectorAll<HTMLElement>('.reel .thumb, .show .thumb')];
  const index = Number(button.dataset.open);
  const gallery = project.querySelector<HTMLDialogElement>('dialog.gallery')!;
  const slides = gallery.querySelector<HTMLElement>('[data-slides]')!;
  /** The film that plays in the page, and the same one here. After the gallery, the page goes on where the gallery was. */
  const loop = project.querySelector<HTMLVideoElement>('.show video');
  const film = loop && gallery.querySelector<HTMLVideoElement>('.film video');
  let current: ReturnType<typeof flight> | undefined;
  let closing = false;

  const closed = () => {
    previews.forEach((preview) => (preview.style.visibility = ''));
    if (gallery.open) gallery.close();
    delete gallery.dataset.flying;
    current?.clear();
    zoomed.clear();
    pull.reset();
    gallery.querySelectorAll('video').forEach((video) => video.currentTime > 0 && rewind(video));
    if (loop) resume(loop);
    hush(0);
  };
  /** `fall` is how far the picture still goes down, after a swipe. */
  const close = (fall = 0) => {
    if (closing) return;
    closing = true;
    const from = zoomed.clear();
    gallery.dataset.flying = 'home';
    gallery.querySelectorAll('video').forEach((video) => video.pause());
    if (film?.currentTime) loop!.currentTime = film.currentTime;
    if (reducedMotion.matches) return closed();
    [...slides.children].forEach((slide) => itemOf(slide).getAnimations().forEach((animation) => animation.cancel()));
    // The opening was for another picture if someone swiped to the side.
    if (current?.given || slideOf(slides) !== index) {
      current?.clear();
      current = undefined;
    }
    current ??= flight(gallery, previews, slideOf(slides), true);
    current.close(fall, from).then(closed, closed);
  };
  const pull = swipe(gallery, slides, close);
  const zoomed = zoom(gallery, () => close());
  gallery.oncancel = (event) => {
    event.preventDefault();
    if (!zoomed.key('Escape')) close();
  };
  /** A change of picture during the opening ends the opening. */
  const turn = (to: number) => {
    if (closing) return;
    current?.clear();
    current = undefined;
    delete gallery.dataset.flying;
    go(slides, to);
  };
  gallery.onclick = (event) => {
    const target = event.target as Element;
    if (current && !current.given && !closing && slideOf(slides) === index) {
      // Still in the opening. A second click in the same place is for the picture, whatever flies by there.
      const { clientX: x, clientY: y } = event;
      const again = event.detail > 0 && Math.hypot(x - pressed.clientX, y - pressed.clientY) < 10;
      const other = target.closest<HTMLElement>('button');
      // The picture counts where it is now, and where it lands.
      const onPicture = [itemOf(slides.children[index]), gallery.querySelector('.flyer')!].some((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return x >= left && x <= right && y >= top && y <= bottom;
      });
      if (again || (other ? other.dataset.thumb === String(index) : onPicture)) {
        const image = slides.children[index].querySelector<HTMLImageElement>(':scope > img');
        if (!image) return;
        const place = current.give();
        delete gallery.dataset.flying;
        return zoomed.open(image, event, place);
      }
      if (!other) return close();
    }
    // A picture that two fingers already made larger stays as it is.
    if (target.matches('.slide > img') && !('flying' in gallery.dataset) && (visualViewport?.scale ?? 1) < 1.01) return zoomed.open(target as HTMLImageElement, event);
    const thumb = target.closest<HTMLElement>('[data-thumb]');
    if (thumb) turn(Number(thumb.dataset.thumb));
    const step = target.closest<HTMLElement>('[data-step]');
    if (step) turn(slideOf(slides) + Number(step.dataset.step));
    // Outside the picture.
    const outside = !target.closest('.film, img, button');
    if (outside || target.closest('[data-gallery-close]')) close();
  };
  // On the way down, because a playing video would keep the arrow keys for itself.
  const keys = (event: KeyboardEvent) => {
    const { key } = event;
    // Escape comes as a `cancel` of the dialog.
    if (key !== 'Escape' && zoomed.key(key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (key === 'Enter' && event.target === slides && !('flying' in gallery.dataset)) {
      const image = slides.children[slideOf(slides)].querySelector<HTMLImageElement>(':scope > img');
      if (image) zoomed.open(image);
      return;
    }
    const by = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!by) return;
    event.preventDefault();
    event.stopPropagation();
    if ((event.target as Element).closest('video')) slides.focus({ preventScroll: true });
    turn(slideOf(slides) + by);
  };
  gallery.addEventListener('keydown', keys, true);
  // Also when the browser's back button closes it.
  gallery.onclose = () => {
    gallery.removeEventListener('keydown', keys, true);
    previews.forEach((preview) => (preview.style.visibility = ''));
    zoomed.clear();
    pull.stop();
    if (loop) resume(loop);
  };

  // Nothing behind the gallery has to move while it covers the page.
  hush(Infinity);
  if (!reducedMotion.matches) gallery.dataset.flying = '';
  warm(project, index);
  loop?.pause();
  // It starts at its beginning. To move its time before an iPhone has the video can leave its player at 00:00.
  if (film) film.preload = 'auto';
  gallery.showModal();
  slides.scrollLeft = index * slides.clientWidth;
  // Now, and not with the scroll event: the previews fly down with the right one selected.
  select(gallery, index, 'instant');
  // A press on the video's own preview is a press on play.
  const start = () => {
    if (button.matches('.thumb') && slideOf(slides) === index) slides.children[index].querySelector<HTMLElement>('[data-play]:not([hidden])')?.click();
  };
  if (reducedMotion.matches) return start();
  current = flight(gallery, previews, index);
  current
    .open()
    .then(() => (closing ? undefined : current?.land()))
    .then(
      () => {
        if (closing || !current) return;
        current = undefined;
        delete gallery.dataset.flying;
        start();
      },
      () => {},
    );
}

/** The project galleries: the previews below a project open them, the ones inside choose the slide, and videos start from their play button. */
export function galleries() {
  document.addEventListener('pointerover', ({ target }) => {
    const reel = (target as Element).closest('.reel, .show');
    if (reel) warm(reel.parentElement!, Number((target as Element).closest<HTMLElement>('[data-open]')?.dataset.open ?? 0));
  });
  document.addEventListener('click', (event) => {
    const target = event.target as Element;

    const opener = target.closest<HTMLElement>('[data-open]');
    if (opener) open(opener, event);

    const button = target.closest<HTMLButtonElement>('[data-play]');
    const video = button?.parentElement?.querySelector('video');
    if (!button || !video) return;
    button.hidden = true;
    video.controls = true;
    video.focus({ preventScroll: true });
    repeat(video);
    video.play().catch(() => (button.hidden = false));
  });

  // Scroll events do not bubble, but they can be caught on the way down.
  document.addEventListener(
    'scroll',
    ({ target }) => {
      if (!(target instanceof HTMLElement) || !target.matches('[data-slides]')) return;
      const current = slideOf(target);
      select(target.closest('.gallery')!, current);
      target.querySelectorAll('video').forEach((video) => target.children[current].contains(video) || video.pause());
    },
    { capture: true, passive: true },
  );
}
