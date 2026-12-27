import { limit } from '../math';
import { reducedMotion } from '../motion';

/** A pull this long closes the gallery, and also a shorter one that is this fast, in pixels per millisecond. */
const FAR = 100;
const FAST = 0.3;
/** After this many pixels, it is clear where the finger goes. */
const CLEAR = 6;

/**
 * On a touch screen, the picture follows a finger down, and the page behind it comes through.
 * These are touch events and not pointer events: only they can keep Safari from taking the finger
 * over for a scroll in the middle of the pull.
 */
export function swipe(gallery: HTMLElement, slides: HTMLElement, close: (fall: number) => void) {
  const back = gallery.querySelector<HTMLElement>('.gallery-back')!;
  /** Down is a pull. A finger that goes up does nothing, and one that goes to the side scrolls the slides. */
  let way: 'open' | 'down' | 'up' | 'side' = 'side';
  let start = { x: 0, y: 0 };
  let last = { y: 0, at: 0 };
  let speed = 0;
  let pulled = 0;

  // The slides move as a whole, because they cut off what leaves them.
  const place = (y: number) => {
    const part = Math.min(1, y / 400);
    return { transform: `translateY(${y}px) scale(${1 - 0.2 * part})`, opacity: String(1 - 0.7 * part) };
  };
  /** While the picture still opens, its copy moves with the slides. */
  const moving = () => [slides, ...gallery.querySelectorAll<HTMLElement>('.sky')];
  const reset = () => {
    moving().forEach(({ style }) => (style.transform = style.zIndex = ''));
    back.style.opacity = '';
    way = 'side';
    pulled = 0;
  };
  const settle = () => {
    const { transform, opacity } = place(pulled);
    const moved = pulled > 0;
    reset();
    if (!moved || reducedMotion.matches) return;
    const timing = { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
    moving().forEach((element) => element.animate({ transform: [transform, 'none'] }, timing));
    back.animate({ opacity: [opacity, '1'] }, timing);
  };

  gallery.ontouchstart = (event) => {
    // A second finger makes the picture larger, and then one finger moves it around.
    if (event.touches.length > 1) return settle();
    if (gallery.dataset.flying === 'home' || (visualViewport?.scale ?? 1) > 1.01) return;
    const { clientX: x, clientY: y } = event.touches[0];
    way = 'open';
    start = { x, y };
    last = { y, at: event.timeStamp };
    speed = pulled = 0;
  };
  const move = (event: TouchEvent) => {
    if (way === 'side' || event.touches.length > 1) return;
    const { clientX: x, clientY: y } = event.touches[0];
    if (way === 'open') {
      const [across, down] = [Math.abs(x - start.x), y - start.y];
      if (Math.max(across, Math.abs(down)) < CLEAR) return;
      way = across > Math.abs(down) ? 'side' : down > 0 ? 'down' : 'up';
      if (way === 'side') return;
      // The picture starts from here, so that it does not jump.
      start.y = y;
    }
    if (event.cancelable) event.preventDefault();
    if (way === 'up') return;
    const passed = event.timeStamp - last.at;
    if (passed > 0) speed = 0.4 * speed + (0.6 * (y - last.y)) / passed;
    last = { y, at: event.timeStamp };
    pulled = Math.max(0, y - start.y);
    const { transform, opacity } = place(pulled);
    moving().forEach(({ style }) => {
      style.transform = transform;
      // In front of the previews.
      style.zIndex = '3';
    });
    back.style.opacity = opacity;
  };
  gallery.addEventListener('touchmove', move, { passive: false });
  gallery.ontouchend = (event) => {
    if (way !== 'down') return;
    // A finger that stopped before it let go is not fast, and one that goes back up wants to stay.
    const now = event.timeStamp - last.at < 80 ? speed : 0;
    if ((pulled > FAR && now > -0.1) || (pulled > 16 && now > FAST)) {
      way = 'side';
      close(60 + 100 * limit(now, 0, 1.5));
    } else settle();
  };
  gallery.ontouchcancel = settle;

  return {
    reset,
    stop() {
      reset();
      gallery.removeEventListener('touchmove', move);
    },
  };
}
