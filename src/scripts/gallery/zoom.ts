import { clamp, limit, mix } from '../math';
import { reducedMotion } from '../motion';
import type { Place } from './flight';

/** The free space around the zoomed picture when you get to its edge: a tenth of the shorter side of the screen. */
const spaceOf = ({ clientWidth, clientHeight }: Element) => Math.round(limit(Math.min(clientWidth, clientHeight) / 10, 36, 96));
/** How long the picture takes to follow, in milliseconds. A finger holds it, so there it is direct. */
const FOLLOW = 75;
const GLIDE = 325;
/** For a finger that does not wait until the picture is back. */
const QUICK = 45;
/** How long the way back from past an edge takes, and how fast a picture can go past it, in pixels per millisecond. */
const SPRING = 90;
const FASTEST = 3.5;
/** Past an edge, the picture goes only a part of the way of the finger, and less the further it is. */
const PULL = 0.5;
const soften = (past: number, screen: number) => screen * (1 - 1 / ((past * PULL) / screen + 1));
const harden = (past: number, screen: number) => (screen / PULL) * (1 / (1 - past / screen) - 1);
/** Changes only the part of `value` that is outside of the range. */
const outside = (value: number, [high, low]: number[], screen: number, change: typeof soften) =>
  value > high ? high + change(value - high, screen) : value < low ? low - change(low - value, screen) : value;

/** One frame of a picture that a finger let go: it slows down, and a spring brings it back from past an edge. */
function drift(at: number, speed: number, [high, low]: number[], passed: number) {
  const past = at > high ? at - high : at < low ? at - low : 0;
  if (!past) {
    const slower = Math.exp(-passed / GLIDE);
    return [at + speed * GLIDE * (1 - slower), speed * slower];
  }
  const start = limit(speed, -FASTEST, FASTEST);
  const push = start + past / SPRING;
  const less = Math.exp(-passed / SPRING);
  return [at - past + (past + push * passed) * less, (start - (push * passed) / SPRING) * less];
}
/** After this many pixels, a finger moves the picture and does not press it. */
const CLEAR = 6;

/**
 * A press on a picture makes it large, on top of the whole gallery, and the next press puts it back.
 * In between, it follows the mouse, a finger or the arrow keys.
 * It is a copy, because the slides cut off what is outside them.
 */
export function zoom(gallery: HTMLElement, close: () => void) {
  let clear = (): Place | undefined => undefined;
  let press: ((key: string) => boolean) | undefined;

  /** `from` is where the picture is, if it still moves. */
  function open(image: HTMLImageElement, at?: MouseEvent, from?: Place) {
    clear();
    const box = image.getBoundingClientRect();
    /** Two or three times as large: a small picture on a phone gets more. */
    const full = limit(Number(image.getAttribute('width')) / box.width, 2, 3);
    const [width, height] = [box.width * full, box.height * full];

    const layer = document.createElement('div');
    layer.className = 'zoom';
    const back = document.createElement('div');
    back.className = 'zoom-back';
    const picture = image.parentElement!.cloneNode(true) as HTMLElement;
    picture.className = '';
    const copy = picture.querySelector('img')!;
    // It has its large size from the start and only gets smaller, so that it stays sharp.
    picture.querySelectorAll<HTMLSourceElement | HTMLImageElement>('source, img').forEach((one) => (one.sizes = `${Math.round(width)}px`));
    copy.loading = 'eager';
    copy.style.cssText = `width:${width}px;height:${height}px;background-image:url("${image.currentSrc}")`;
    layer.append(back, picture);

    /** From the first to the last place that shows an edge of the picture. A side that fits with its space stays in the middle. */
    const range = (size: number, screen: number) => {
      const space = spaceOf(gallery);
      const middle = (screen - size) / 2;
      return middle >= space ? [middle, middle] : [space, screen - size - space];
    };
    const ranges = () => [range(width, gallery.clientWidth), range(height, gallery.clientHeight)];
    const bound = (x: number, y: number) => {
      const [[left, right], [top, bottom]] = ranges();
      return { x: limit(x, right, left), y: limit(y, bottom, top), size: 1 };
    };
    const home = { x: box.left, y: box.top, size: 1 / full };
    /** Where the picture belongs at this moment. A finger can already pull the slides down while it goes back. */
    const place = () => {
      const { left, top, width: wide } = image.getBoundingClientRect();
      return { x: left, y: top, size: wide / width };
    };
    /** The pressed point stays where it is. */
    const point = at?.clientX ? { x: at.clientX, y: at.clientY } : { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const start = bound(point.x - (point.x - box.left) * full, point.y - (point.y - box.top) * full);

    let now = from ? { x: from.x, y: from.y, size: from.width / width } : { ...home };
    let to = start;
    let leaving = false;
    /** A finger is down since the picture started to go back. */
    let held = false;
    let follow = FOLLOW;
    /** The speed of a picture that moves on its own, after a finger. */
    let free: { x: number; y: number } | undefined;
    let frame = 0;
    let last = 0;

    const draw = () => {
      const part = clamp((now.size - home.size) / (1 - home.size));
      copy.style.transform = `translate(${now.x}px, ${now.y}px) scale(${now.size})`;
      // The corners look the same at every size.
      copy.style.borderRadius = `${12 / now.size}px`;
      back.style.opacity = String(part);
    };
    const step = (time: number) => {
      if (free) {
        const passed = limit(time - last, 0, 50);
        last = time;
        const [across, down] = ranges();
        const [x, vx] = drift(now.x, free.x, across, passed);
        const [y, vy] = drift(now.y, free.y, down, passed);
        const edge = bound(x, y);
        const rest = Math.max(Math.abs(x - edge.x), Math.abs(y - edge.y)) < 0.2 && Math.hypot(vx, vy) < 0.004;
        now = to = rest ? edge : { x, y, size: 1 };
        free = rest ? undefined : { x: vx, y: vy };
        draw();
        frame = rest ? 0 : requestAnimationFrame(step);
        return;
      }
      const k = reducedMotion.matches ? 1 : 1 - Math.exp(-limit(time - last, 0, 50) / follow);
      last = time;
      if (leaving) {
        // It moves with its place at once, and only the rest of the way is soft.
        const at = place();
        now = { x: now.x + at.x - to.x, y: now.y + at.y - to.y, size: now.size + at.size - to.size };
        to = at;
      }
      now = { x: mix(now.x, to.x, k), y: mix(now.y, to.y, k), size: mix(now.size, to.size, k) };
      const rest = Math.max(Math.abs(now.x - to.x), Math.abs(now.y - to.y), Math.abs(now.size - to.size) * width);
      if (rest < 0.2) now = { ...to };
      draw();
      frame = rest < 0.2 ? 0 : requestAnimationFrame(step);
      if (frame || !leaving) return;
      if (!held) return void clear();
      // The real picture goes on. The layer stays until the finger lets go, because the finger started on it.
      image.style.visibility = '';
      picture.hidden = true;
    };
    const go = (next: typeof to, time = FOLLOW) => {
      to = next;
      follow = time;
      free = undefined;
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const toggle = () => {
      leaving = !leaving;
      layer.classList.toggle('leaving', leaving);
      go(leaving ? place() : start);
    };

    /** The finger that moves the picture: where it was, and how fast it goes. */
    let finger: { id: number; x: number; y: number; at: number; vx: number; vy: number } | undefined;
    /** Where the picture would be without the edges. */
    let wanted = { x: 0, y: 0 };
    let moved = false;
    layer.onpointerdown = (event) => {
      moved = false;
      if (event.pointerType === 'mouse' || finger || leaving) return;
      layer.setPointerCapture(event.pointerId);
      finger = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, vx: 0, vy: 0 };
      // A finger stops a picture that still moves on its own.
      if (free) go({ ...now });
      const [across, down] = ranges();
      wanted = { x: outside(to.x, across, gallery.clientWidth, harden), y: outside(to.y, down, gallery.clientHeight, harden) };
    };
    /** While it goes back, a click outside of its place leaves the gallery. */
    const cursor = (event: MouseEvent) => (layer.style.cursor = leaving && !over(event) ? 'default' : '');
    /** On the window, because the mouse can also be over the place of the page's scroll bar. */
    const mouse = (event: PointerEvent) => {
      cursor(event);
      if (leaving || event.pointerType !== 'mouse') return;
      // The edges of the picture are there a little before the mouse gets to the edges of the screen.
      const part = (value: number, screen: number) => clamp((value / screen - 0.1) / 0.8);
      const [[left, right], [top, bottom]] = [range(width, gallery.clientWidth), range(height, gallery.clientHeight)];
      go({ x: mix(left, right, part(event.clientX, gallery.clientWidth)), y: mix(top, bottom, part(event.clientY, gallery.clientHeight)), size: 1 }, 110);
    };
    addEventListener('pointermove', mouse);
    layer.onpointermove = (event) => {
      if (leaving || event.pointerId !== finger?.id) return;
      const [x, y] = [event.clientX - finger.x, event.clientY - finger.y];
      if (!moved && Math.hypot(x, y) < CLEAR) return;
      const passed = event.timeStamp - finger.at;
      const next = { ...finger, x: event.clientX, y: event.clientY, at: event.timeStamp };
      if (passed > 0) {
        next.vx = mix(finger.vx, x / passed, 0.6);
        next.vy = mix(finger.vy, y / passed, 0.6);
      }
      // The first few pixels only tell that it moves, so they do not make it jump.
      const first = !moved;
      finger = next;
      moved = true;
      if (first) return;
      wanted = { x: wanted.x + x, y: wanted.y + y };
      const [across, down] = ranges();
      go(
        { x: outside(wanted.x, across, gallery.clientWidth, soften), y: outside(wanted.y, down, gallery.clientHeight, soften), size: 1 },
        now.size > 0.98 ? 12 : FOLLOW,
      );
    };
    layer.onpointerup = layer.onpointercancel = (event) => {
      if (event.pointerId !== finger?.id) return;
      const { vx, vy, at: stopped } = finger;
      finger = undefined;
      if (leaving) return;
      const edge = bound(to.x, to.y);
      if (now.size < 0.98 || reducedMotion.matches) return go(edge);
      // It glides on, unless the finger stopped first.
      const on = moved && event.type === 'pointerup' && event.timeStamp - stopped < 60;
      // Past an edge it was slower than the finger.
      const speed = on ? { x: vx * (edge.x === to.x ? 1 : PULL), y: vy * (edge.y === to.y ? 1 : PULL) } : { x: 0, y: 0 };
      now = { ...now, size: 1 };
      go(now);
      free = speed;
    };
    const over = ({ clientX, clientY }: MouseEvent) => {
      const { left, top, right, bottom } = image.getBoundingClientRect();
      return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
    };
    layer.onclick = (event) => {
      event.stopPropagation();
      if (moved) return;
      if (!leaving || over(event)) {
        toggle();
        cursor(event);
        return;
      }
      // It goes back already, so the click is for what is below it.
      const below = document.elementsFromPoint(event.clientX, event.clientY).find((element) => !layer.contains(element));
      const button = below?.closest('button');
      if (!button) return close();
      clear();
      button.click();
    };
    // The swipe that closes the gallery gets a finger only when the picture goes back already.
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
      layer.addEventListener(
        type,
        (event) => {
          if (!leaving) return event.stopPropagation();
          held = event.touches.length > 0;
          if (type === 'touchstart') follow = QUICK;
          if (!held && picture.hidden) clear();
        },
        { passive: true },
      );

    press = (key) => {
      // Escape a second time is for the gallery.
      if (leaving && key === 'Escape') return false;
      const by = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key];
      if (by && !leaving) go(bound(to.x + by[0] * gallery.clientWidth * 0.3, to.y + by[1] * gallery.clientHeight * 0.3), 110);
      if (['Enter', ' ', 'Escape'].includes(key)) toggle();
      // Everything else is below the picture now.
      return !!by || ['Enter', ' ', 'Escape', 'Tab'].includes(key);
    };
    // A turned phone gives the picture another place. The bars of a browser only change the height.
    const wide = innerWidth;
    const turned = () => innerWidth !== wide && clear();
    addEventListener('resize', turned);

    clear = () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', turned);
      removeEventListener('pointermove', mouse);
      image.style.visibility = '';
      layer.remove();
      press = undefined;
      clear = () => undefined;
      return { x: now.x, y: now.y, width: now.size * width };
    };
    draw();
    gallery.append(layer);
    image.style.visibility = 'hidden';
    go(start);
  }

  return {
    open,
    /** Tells if the zoomed picture used the key. */
    key: (key: string) => press?.(key) ?? false,
    clear: () => clear(),
  };
}
