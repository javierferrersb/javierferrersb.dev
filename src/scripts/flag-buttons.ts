import { type RGB, isFlag } from '../data/colors';
import { mix, smooth } from './math';
import { reducedMotion } from './motion';
import { choose, chosen, colorsOf } from './page-colors';
import { type Wave, wave } from './wave';

/** The page breathes in first: the flag pulls it in, and the colour gathers there. */
const BREATH = 680;
/** Then the wave goes to the farthest corner. */
const CROSS = 1250;
/** Its colour stays at the border of the screen for this long. */
const STAY = 1300;
const RELEASE = 'cubic-bezier(0.4, 0.05, 0.45, 1)';
/** The radius of the colour when the breath starts and when it ends. */
const [GATHER, HELD] = [460, 34];
/** The size of the new page when the wave starts. */
const SMALL = 0.88;

/** The new page is not sharp until the wave is almost at the end. */
const [BLUR, BLURRED] = [
  ['blur(12px)', 'blur(9px)', 'blur(0)'],
  [0, 0.55, 1],
];

const root = document.documentElement;
/** The page, tilted away from the viewer. */
const pulled = (tilt: number, size: number) => `perspective(${root.clientHeight * 1.15}px) rotateX(${tilt}deg) scale(${size})`;
/** The numbers of a CSS colour. */
function parts(color: string): RGB {
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
}
/** The drawing of the wave. It is made one time, when the flags come near the screen. */
let made: { wave?: Wave } | undefined;
const drawing = () => {
  if (made?.wave && !made.wave.works()) made = undefined;
  return (made ??= { wave: reducedMotion.matches || !document.startViewTransition ? undefined : wave() }).wave;
};
/**
 * The browser makes a program for each kind of picture: tilted, round, and one for each strength of the blur. The first wave would
 * stop for each of them. So a box that nobody can see goes through all of them before the first press.
 */
async function rehearse() {
  const box = document.createElement('div');
  box.className = 'rehearsal';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<div><i></i></div><b></b>';
  const [open, tilted] = box.querySelectorAll<HTMLElement>('i, b');
  document.body.append(box);
  for (const blur of [12, 10, 8, 6, 4.5, 3, 2, 1, 0.4, 0]) {
    if (end) break;
    // The circle is first inside the page, then over one of its edges, and then over all of them.
    const inset = blur > 6 ? '0' : blur > 3 ? '0 0 50px' : '30px 20px';
    open.style.cssText = `inset: ${inset}; filter: blur(${blur}px); scale: ${1 - blur / 100}; opacity: ${blur > 8 || blur === 3 ? 0.5 : 1}`;
    tilted.style.cssText = `opacity: ${blur > 8 ? 1 : 0.5}; transform: ${pulled(blur * 3, 1 - blur / 20)}`;
    // Two frames, so that the browser does not leave one out.
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  }
  box.remove();
}
/** The first drawing takes the longest. So it happens before the first press, with nothing to see. */
async function warm() {
  const front = drawing();
  // The browser prepares the programs in this time, and the page stays free.
  await new Promise((done) => setTimeout(done, 300));
  if (end || !front?.works()) return;
  // The wave is far outside the screen, so the canvas is clear. It has to be in the page, or the browser leaves a part for later.
  document.body.append(front.canvas);
  front.start([-9999, -9999], colorsOf(undefined).wave);
  for (let i = 0; i < 3 && !end; i++) {
    front.draw({ time: 0, front: 0, strength: 0.02, border: 0, veil: 0, bars: [0, 0, 0] });
    await new Promise(requestAnimationFrame);
  }
  if (!end) front.canvas.remove();
  await rehearse();
}
/** Runs when the page did not scroll for a moment, so that the scroll stays smooth. */
function still(run: () => void) {
  let wait = 0;
  const again = () => {
    clearTimeout(wait);
    wait = setTimeout(() => {
      removeEventListener('scroll', again);
      run();
    }, 150);
  };
  addEventListener('scroll', again, { passive: true });
  again();
}
/** Ends the wave that runs now. */
let end: (() => Promise<void>) | undefined;

/** Changes the colours of the page with a wave that starts at `origin`. Behind the wave, the page is at its top. */
async function change(apply: () => void, origin: [number, number], colors: RGB[]) {
  end?.();
  if (reducedMotion.matches || !document.startViewTransition) return apply();

  const [x, y] = origin;
  const { clientWidth: width, clientHeight: height } = root;
  // A little farther than the corner, because the front is not a perfect circle.
  const far = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) + 40;
  const front = drawing();
  front?.start(origin, colors);
  let frame = 0;
  let bars: Animation | undefined;
  /** What moves the pictures of the two pages. These stay after the pictures are gone, and would move those of the next wave. */
  const moves: Animation[] = [];
  const move = (picture: string, frames: PropertyIndexedKeyframes | Keyframe[], time: KeyframeAnimationOptions) => {
    const one = root.animate(frames, { ...time, pseudoElement: `::view-transition-${picture}` });
    moves.push(one);
    return one;
  };
  const background = () => getComputedStyle(document.body, '::before').backgroundColor;
  const before = background();
  root.style.setProperty('--before', before);
  // The browser takes a picture of the whole old page, also of what is above the screen, and shows the new page behind the front.
  root.dataset.waving = 'old';
  const above = scrollY;
  const transition = document.startViewTransition(() => {
    root.dataset.waving = 'new';
    apply();
    scrollTo({ top: 0, behavior: 'instant' });
    if (front) document.body.append(front.canvas);
  });
  /** The new page is everywhere. Only the colour at the border is still there. */
  const crossed = () => {
    if (end !== stop) return;
    delete root.dataset.waving;
    bars?.cancel();
    root.style.removeProperty('--before');
  };
  const stop = async () => {
    if (end !== stop) return;
    crossed();
    end = undefined;
    cancelAnimationFrame(frame);
    bars?.cancel();
    transition.skipTransition();
    front?.canvas.remove();
    await transition.finished.catch(() => {});
    moves.forEach((one) => one.cancel());
  };
  end = stop;

  try {
    await transition.ready;
  } catch {
    // For example, the page is not visible. The colours are there without the wave.
    return stop();
  }
  if (end !== stop) return;
  const at = `${x}px ${y}px`;
  // Safari gives the bars the background colour of the body, so they change together with the page.
  const after = background();
  bars = document.body.animate({ backgroundColor: [before, after] }, { delay: BREATH, duration: CROSS, fill: 'both' });
  // The new page is in a round box that grows. A `clip-path` looks the same, but the browser then draws a mask of the whole screen for each frame.
  const opens = { delay: BREATH, duration: CROSS, easing: RELEASE, fill: 'both' } as const;
  const from = (place: number) => [HELD, far].map((radius) => `${place - radius}px`);
  const sides = [HELD, far].map((radius) => `${2 * radius}px`);
  const cross = move(
    'group(root)',
    { left: from(x), top: from(y), width: sides, height: sides, transform: ['none', 'none'] },
    { ...opens },
  );
  // The page in the box moves the other way, so it stays in its place.
  const back = (place: number) => [HELD, far].map((radius) => `${radius - place}px`);
  move('new(root)', { left: back(x), top: back(y), width: ['100vw', '100vw'], transformOrigin: [at, at], scale: [SMALL, 1] }, { ...opens });
  // It comes out of the light of the flag, so its edge does not show there.
  move('new(root)', { opacity: [0, 1] }, { delay: BREATH, duration: 260, fill: 'both' });
  move('new(root)', { filter: BLUR, offset: BLURRED }, { delay: BREATH, duration: CROSS, fill: 'backwards' });
  // The side of the page at the flag goes away from the viewer, so the page gets narrow there, as in a funnel.
  const away = y > height / 2 ? -1 : 1;
  // The browser cuts a very long picture. On a phone the page is long, so it stays larger, and the cut is outside the screen.
  const tall = height > width;
  const inPage = `${x}px ${y + above}px`;
  // It fades. A blur of such a long picture is too much work for a laptop, and Safari on a phone does not show it at all.
  move(
    'old(page)',
    [
      { transformOrigin: inPage, transform: pulled(0, 1), opacity: 1, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' },
      {
        transformOrigin: inPage,
        transform: tall ? pulled(36 * away, 0.44) : pulled(40 * away, 0.32),
        opacity: 1,
        offset: BREATH / (BREATH + CROSS),
        easing: 'cubic-bezier(0.2, 0, 0.2, 1)',
      },
      { transformOrigin: inPage, transform: pulled(0, 1.12), opacity: 0 },
    ],
    { duration: BREATH + CROSS, fill: 'both' },
  );
  transition.finished.then(crossed, crossed);
  if (!front) return transition.finished.then(stop, stop);

  const [old, fresh] = [parts(before), parts(after)];
  const whole = front.canvas.animate({ opacity: [1, 1] }, BREATH + CROSS + STAY);
  const draw = () => {
    // The wave asks the animations for the time, so that its front is always at the edge of the new page.
    const passed = Number(whole.currentTime);
    const way = cross.effect!.getComputedTiming().progress ?? 1;
    const breath = smooth(0, BREATH, passed);
    const radius = passed < BREATH ? mix(GATHER, HELD, breath) : mix(HELD, far, way);
    const late = passed - BREATH - CROSS;
    const turned = bars?.effect?.getComputedTiming().progress ?? 1;
    front.draw({
      time: passed / 1000,
      front: radius + Math.max(0, late) * 0.8,
      strength: breath * (1 - smooth(-200, 400, late)),
      border: smooth(0, 420, passed) * (1 - smooth(250, STAY, late)),
      veil: smooth(0, 160, passed) * (1 - smooth(0, 500, late)),
      bars: old.map((part, i) => mix(part, fresh[i], turned)) as RGB,
    });
    frame = requestAnimationFrame(draw);
  };
  draw();
  whole.finished.then(stop, stop);
}

/** While a wave runs, the browser gives every press to the root of the page. This ends the wave, and passes the press on. */
root.addEventListener('click', async ({ target, clientX, clientY }) => {
  if (target !== root || !end || !('waving' in root.dataset)) return;
  await end();
  document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('a, button')?.click();
});

/** A press on a small flag gives its colours to the page. A second press on the same flag takes them away. */
export function flagButtons(group: HTMLElement) {
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('[data-flag]')];
  const mark = () => buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.flag === chosen())));
  // The storage can have a name that no longer exists.
  if (!chosen()) delete root.dataset.colors;
  mark();
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      still(warm);
    },
    { rootMargin: '200px' },
  );
  near.observe(group);
  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      const { flag } = button.dataset;
      const next = isFlag(flag) && flag !== chosen() ? flag : undefined;
      const { left, top, width, height } = button.getBoundingClientRect();
      const apply = () => {
        choose(next);
        mark();
      };
      change(apply, [left + width / 2, top + height / 2], colorsOf(next).wave);
    }),
  );
}
