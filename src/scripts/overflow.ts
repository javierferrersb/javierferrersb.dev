import { reducedMotion } from './motion';

/** The arrow and the fade next to it cover this much of a side. */
const COVER = 60;

/** Marks a row that goes sideways: `data-before` and `data-after` tell on which side there is more. Its arrows move it. */
export function overflow(row: HTMLElement) {
  const items = [...row.children].filter((item): item is HTMLElement => !item.matches('.actions-more'));
  /** The left and right side of every item in the row. */
  const edges = () => items.map(({ offsetLeft, offsetWidth }) => [offsetLeft - row.offsetLeft, offsetLeft - row.offsetLeft + offsetWidth]);
  /** Not from `scrollWidth`, because that grows while the items glide. */
  const end = () => Math.max(0, edges().at(-1)![1] + parseFloat(getComputedStyle(row).paddingRight) - row.clientWidth);
  const mark = () => {
    // A few pixels are only rounding.
    row.toggleAttribute('data-before', row.scrollLeft > 4);
    row.toggleAttribute('data-after', row.scrollLeft < end() - 4);
  };

  /** Where the row goes for the next item that is not completely in view. It stops there with that item next to the fade. */
  const stop = (way: number) => {
    if (row.matches('[data-row]')) {
      // The large pictures have no fade beside them. The row stops at the start of one, where a swipe stops too.
      const side = parseFloat(getComputedStyle(row).paddingLeft);
      const starts = edges().map(([left]) => Math.min(left - side, end()));
      return way > 0 ? (starts.find((start) => start > row.scrollLeft + 4) ?? end()) : (starts.findLast((start) => start < row.scrollLeft - 4) ?? 0);
    }
    const [from, to] = [row.scrollLeft, row.scrollLeft + row.clientWidth];
    const next =
      way > 0
        ? (edges().find(([, right]) => right > to - COVER)?.[0] ?? Infinity) - COVER
        : (edges().findLast(([left]) => left < from + COVER)?.[1] ?? 0) + COVER - row.clientWidth;
    // Not a stop just before the end.
    if (way > 0) return next > end() - COVER || next <= from ? end() : next;
    return next < COVER || next >= from ? 0 : next;
  };

  /** The row is there at once, and its items glide after it. A scroll moves in whole pixels, and that is not smooth on a phone. */
  const go = (way: number) => {
    const shift = new DOMMatrix(getComputedStyle(items[0]).transform).m41;
    const before = row.scrollLeft;
    row.scrollTo({ left: stop(way), behavior: 'instant' });
    mark();
    const offset = shift + row.scrollLeft - before;
    if (reducedMotion.matches || !offset) return;
    // Otherwise the row would snap to where the items are on their way.
    row.style.scrollSnapType = 'none';
    const glides = items.map((item) => {
      item.getAnimations().forEach((animation) => animation.cancel());
      return item.animate({ transform: [`translateX(${offset}px)`, 'none'] }, { duration: 460, easing: 'cubic-bezier(0.3, 0.7, 0.1, 1)' });
    });
    // The next press cancels these, and then that one takes care of it.
    glides[0].onfinish = () => (row.style.scrollSnapType = '');
  };

  row.addEventListener('scroll', mark, { passive: true });
  new ResizeObserver(mark).observe(row);
  mark();
  row.querySelectorAll<HTMLElement>('[data-scroll]').forEach((arrow) => arrow.addEventListener('click', () => go(Number(arrow.dataset.scroll))));
}
