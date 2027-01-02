import { mix } from '../math';

/** The part of a slide that you see: the phone film or the screenshot. */
export const itemOf = (slide: Element) => slide.querySelector<HTMLElement>('.film, img')!;

/** Pictures that are decoded and drawn already, for the flight. */
const drawn = new WeakMap<Element, { source: HTMLImageElement; canvas: HTMLCanvasElement }>();
const warmed = new WeakSet<Element>();

function draw(source: HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(source, 0, 0, width, height);
  return canvas;
}

/**
 * Loads and draws the large pictures of a project before someone opens its gallery, the one at `index` first.
 * To do that during the flight costs frames.
 */
export async function warm(project: Element, index = 0) {
  if (warmed.has(project)) return;
  warmed.add(project);
  const slides = [...project.querySelectorAll('.slide')];
  for (const slide of [...slides.splice(index, 1), ...slides]) {
    const item = itemOf(slide);
    const video = item.querySelector('video');
    const source = video ? new Image() : (item as HTMLImageElement);
    if (video) source.src = video.poster;
    source.loading = 'eager';
    try {
      await source.decode();
      // It is decoded now, so it can appear in the same frame.
      source.decoding = 'sync';
    } catch {
      continue;
    }
    // Not `naturalWidth`: with a `srcset`, that is the width on the page, which is blurry on a sharp screen.
    const own = video ? source.naturalWidth : Number(source.getAttribute('width'));
    const width = Math.min(own, Math.round(Math.min(innerWidth, 1400) * devicePixelRatio), 2000);
    drawn.set(item, { source, canvas: draw(source, width, Math.round((width * source.naturalHeight) / source.naturalWidth)) });
    // One picture at a time, so the page stays free between them.
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
}

const OPEN = 440;
const CLOSE = 220;
const STEPS = 30;
/** From 0 to 1, a little past it, and back. More `swing` gives more bounce. */
const spring = (swing: number) => (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-7.5 * t) * (Math.cos(swing * t) + (7.5 / swing) * Math.sin(swing * t));
const large = spring(6.4);
// Their curve doubles what goes past the end, so they get almost none.
const small = spring(4.2);

/** Where a picture is on the screen while it moves. Its shape stays the same, so the width is enough. */
export interface Place {
  x: number;
  y: number;
  width: number;
}

/**
 * The frame for the item: a copy that can leave the slides, which cut off what is outside them.
 * It lies in a box as large as the slides, so that a finger can move the two in the same way.
 */
function copyOf(item: HTMLElement, preview: HTMLElement, slides: HTMLElement, closing: boolean) {
  // On whole pixels of the screen, as the browser draws the item itself. Between two pixels, the copy is blurry.
  const pixel = (value: number) => Math.round(value * devicePixelRatio) / devicePixelRatio;
  const exact = item.getBoundingClientRect();
  const [x, y] = [pixel(exact.left), pixel(exact.top)];
  const box = new DOMRect(x, y, pixel(exact.right) - x, pixel(exact.bottom) - y);
  const around = slides.getBoundingClientRect();
  const sky = document.createElement('div');
  sky.className = 'sky';
  sky.style.cssText = `left:${around.left}px;top:${around.top}px;width:${around.width}px;height:${around.height}px`;
  const flyer = document.createElement('div');
  flyer.className = 'flyer';
  const { borderRadius, boxShadow } = getComputedStyle(item);
  flyer.style.cssText = `left:${box.left - around.left}px;top:${box.top - around.top}px;width:${box.width}px;height:${box.height}px;border-radius:${borderRadius};box-shadow:${boxShadow}`;
  const video = item.querySelector('video');
  const film = closing ? video : (preview.querySelector('video') ?? video);
  const ready = drawn.get(item);
  // With as many pixels as it gets on the screen. The browser makes a larger one smaller in a hurry, and that is blurry too.
  const [width, height] = [Math.round(box.width * devicePixelRatio), Math.round(box.height * devicePixelRatio)];
  if (ready && (ready.canvas.width !== width || ready.canvas.height !== height)) ready.canvas = draw(ready.source, width, height);
  let picture: HTMLCanvasElement | HTMLImageElement | undefined = ready?.canvas;
  if (film && film.currentTime > 0 && film.readyState > 1) {
    // The film goes back with the frame that it stopped at.
    picture = document.createElement('canvas');
    picture.width = film.videoWidth;
    picture.height = film.videoHeight;
    picture.getContext('2d')!.drawImage(film, 0, 0);
  } else if (!picture) {
    // Not ready yet: the small picture shows until the large one is there.
    picture = new Image();
    picture.src = video ? video.poster : (item as HTMLImageElement).currentSrc || (item as HTMLImageElement).src;
    picture.style.backgroundImage = `url("${preview.querySelector('img')!.currentSrc}")`;
  }
  flyer.append(picture);
  sky.append(flyer);
  return { sky, flyer, picture, box };
}

/**
 * All the small previews go along a curve to the row below, and the large picture grows out of the chosen one.
 * On the way back, the row goes home and the large picture fades away.
 * Only transforms and opacity change, so the page does not paint again during the flight.
 * In the playground the previews are large. They stay where they are, and only the picture itself goes out and home, also after a swipe down.
 */
export function flight(gallery: HTMLElement, previews: HTMLElement[], index: number, closing = false) {
  const big = previews[index].matches('.show .thumb');
  /** This preview does not crop its picture. */
  const whole = previews[index].matches('.whole');
  const fit = whole ? Math.min : Math.max;
  if (big) previews[index].scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
  // First measure everything, then change it.
  const slides = gallery.querySelector<HTMLElement>('[data-slides]')!;
  const item = itemOf(slides.children[index]);
  // The previews that did not fit come out of the last one that did, and go back into it.
  const last = previews.findLastIndex((preview) => preview.offsetWidth);
  const from = previews.map((_, i) => previews[Math.min(i, last)].getBoundingClientRect());
  // On a phone the previews get narrower to fit. The row takes their shape, so that they land without a jump.
  if (!big) gallery.style.setProperty('--preview', String(from[0].width / from[0].height));
  const thumbs = [...gallery.querySelectorAll<HTMLElement>('[data-thumb]')];
  const to = thumbs.map((thumb) => thumb.getBoundingClientRect());
  const { sky, flyer, picture, box } = copyOf(item, previews[index], slides, closing);
  const back = gallery.querySelector('.gallery-back')!;
  /** The number on the last preview flies with it. */
  const more = last < previews.length - 1 ? (previews[last].querySelector('.more')!.cloneNode(true) as HTMLElement) : undefined;
  const play = more && thumbs[last].querySelector('svg');
  if (more) thumbs[last].append(more);
  const buttons = gallery.querySelectorAll('.gallery-close, .gallery-step');
  const [w, h] = [from[index].width / box.width, from[index].height / box.height];
  const [left, top] = [from[index].left - box.left, from[index].top - box.top];

  /** Each place is a function of the progress: 0 is in the project, 1 is in the gallery. */
  const frame = (p: number) => `translate(${mix(left, 0, p)}px, ${mix(top, 0, p)}px) scale(${mix(w, 1, p)}, ${mix(h, 1, p)})`;
  // A preview shows only a part of its picture. This keeps the picture in proportion while the frame around it opens.
  const inside = (p: number) => {
    const [x, y] = [mix(w, 1, p), mix(h, 1, p)];
    return `scale(${fit(x, y) / x}, ${fit(x, y) / y})`;
  };
  // Down first and then to the side: a quarter of a turn.
  const point = (i: number, p: number) => {
    const rest = 1 - p;
    const [x, y] = [from[i].left - to[i].left, from[i].top - to[i].top];
    return [x * rest * rest + 2 * x * rest * p, y * rest * rest + 60 * rest * p, mix(from[i].width / to[i].width, 1, p)];
  };
  const place = ([x, y, size]: number[]) => `translate(${x}px, ${y}px) scale(${size})`;
  const curve = (i: number) => (p: number) => place(point(i, p));
  // The one in front starts first, whichever was pressed. Otherwise they would cross.
  const toLeft = to[0].left < from[0].left;
  const delayOf = (i: number) => 25 * (toLeft ? i : thumbs.length - 1 - i);

  /** A swipe to the side scrolls the slides, and the copy goes along. */
  const first = slides.scrollLeft;
  const follow = () => (sky.style.translate = `${first - slides.scrollLeft}px`);
  slides.addEventListener('scroll', follow, { passive: true });
  const leave = () => {
    slides.removeEventListener('scroll', follow);
    sky.remove();
  };

  gallery.append(sky);
  // A large preview shows its picture from the left corner, and a small one from the middle of its top. A whole one is in the middle.
  if (big) picture.style.transformOrigin = whole ? '50% 50%' : '0 0';
  flyer.classList.toggle('whole', whole);
  item.style.visibility = 'hidden';
  previews.forEach((preview, i) => (preview.style.visibility = big && i !== index ? '' : 'hidden'));

  const animations: Animation[] = [];
  const move = (element: Element, at: (p: number) => string, progress: (t: number) => number, duration: number, delay = 0) => {
    const frames = Array.from({ length: STEPS + 1 }, (_, i) => ({ transform: at(progress(i / STEPS)) }));
    animations.push(element.animate(frames, { duration, delay, fill: 'both' }));
  };
  const fade = (element: Element, opacity: number[], duration: number, delay = 0) =>
    animations.push(element.animate({ opacity }, { duration, delay, fill: 'both' }));
  const finished = (since: number) => Promise.all(animations.slice(since).map((animation) => animation.finished));
  let started: Animation | undefined;
  /** Something else shows the picture now. */
  let given = false;

  return {
    open() {
      move(flyer, frame, large, OPEN);
      started = animations[0];
      move(picture, inside, large, OPEN);
      // Without a `fill` after it, because a swipe down sets the opacity too.
      animations.push(back.animate({ opacity: [0, 1] }, 180));
      buttons.forEach((button) => fade(button, [0, 1], 140, 160));
      thumbs.forEach((thumb, i) => {
        if (big) return fade(thumb, [0, i === index ? 1 : 0.6], 180, 120);
        move(thumb, curve(i), small, OPEN, delayOf(i));
        if (i !== index || i > last) fade(thumb, [i > last ? 0 : 1, i === index ? 1 : 0.6], OPEN, delayOf(i));
      });
      if (more) fade(more, [1, 0], 180);
      if (play) fade(play, [0, 1], 180);
      return finished(0);
    },
    get given() {
      return given;
    },
    /** Gives the picture away in the middle of the opening, and tells where it is. The row goes on. */
    give(): Place {
      const p = large(Number(started?.currentTime ?? OPEN) / OPEN);
      const [x, y] = [mix(w, 1, p), mix(h, 1, p)];
      const width = box.width * fit(x, y);
      given = true;
      leave();
      item.style.visibility = '';
      return { x: box.left + first - slides.scrollLeft + mix(left, 0, p) + (box.width * x - width) / 2, y: box.top + mix(top, 0, p), width };
    },
    /** The row goes home as one, and the large picture fades away. It can start in the middle of the opening, or `from` a place. */
    close(fall = 0, from?: Place) {
      const since = animations.length;
      const now = started ? Number(started.currentTime) : Infinity;
      const reached = from ? `translate(${from.x - box.left}px, ${from.y - box.top}px) scale(${from.width / box.width})` : frame(large(now / OPEN));
      const shrink = (p: number) => `translateY(${fall * p}px) ${reached} translate(${box.width * 0.04 * p}px, ${box.height * 0.04 * p}px) scale(${1 - 0.08 * p})`;
      if (fall) sky.style.zIndex = '3';
      if (big) {
        const p = large(now / OPEN);
        const size = from && from.width / box.width;
        const [x, y] = from ? [from.x - box.left, from.y - box.top] : [mix(left, 0, p), mix(top, 0, p)];
        const [sx, sy] = [size ?? mix(w, 1, p), size ?? mix(h, 1, p)];
        const scales = (q: number): [number, number] => [mix(sx, w, q), mix(sy, h, q)];
        const out = (t: number) => 1 - (1 - t) ** 3;
        // After a swipe, it still goes down a little before it turns.
        move(flyer, (q) => `translate(${mix(x, left, q)}px, ${mix(y, top, q) + fall * q * (1 - q)}px) scale(${scales(q)})`, out, CLOSE * 1.3);
        // A finger that came during the opening moved the box too, so the box goes back at the same time.
        const { a: scale, f: down } = new DOMMatrix(getComputedStyle(sky).transform);
        move(sky, (q) => `translateY(${mix(down, 0, q)}px) scale(${mix(scale, 1, q)})`, out, CLOSE * 1.3);
        move(picture, (q) => `scale(${scales(q).map((scale) => fit(...scales(q)) / scale)})`, out, CLOSE * 1.3);
      } else {
        move(flyer, shrink, (t) => t, CLOSE * 0.6);
        fade(flyer, [1, 0], CLOSE * 0.6);
      }
      fade(back, [Number(getComputedStyle(back).opacity), 0], CLOSE);
      buttons.forEach((button) => fade(button, [now > 300 ? 1 : 0, 0], 80));
      thumbs.forEach((thumb, i) => {
        if (big) return fade(thumb, [Number(getComputedStyle(thumb).opacity), 0], CLOSE * 0.6);
        const start = point(i, small((now - delayOf(i)) / OPEN));
        const home = point(i, 0);
        // Fast from its first frame, and without a bounce.
        move(thumb, (p) => place(start.map((value, axis) => mix(value, home[axis], p))), (t) => 1 - (1 - t) ** 3, CLOSE);
        if (i !== index || i > last) fade(thumb, [i === index ? 1 : 0.6, i > last ? 0 : 1], CLOSE * 0.6);
      });
      if (more) fade(more, [Number(getComputedStyle(more).opacity), 1], CLOSE * 0.6);
      if (play) fade(play, [Number(getComputedStyle(play).opacity), 0], CLOSE * 0.6);
      return finished(since);
    },
    /** Shows the real item. The copy covers it until it is painted. */
    async land() {
      if (given) return this.clear();
      item.style.visibility = '';
      if (item instanceof HTMLImageElement) await item.decode().catch(() => {});
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      this.clear();
    },
    clear() {
      animations.forEach((animation) => animation.cancel());
      if (!given) item.style.visibility = '';
      leave();
      more?.remove();
    },
  };
}
