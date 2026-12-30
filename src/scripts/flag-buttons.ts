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

const root = document.documentElement;
/** The numbers of a CSS colour. */
function parts(color: string): RGB {
  const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data;
  return [red, green, blue];
}
/** The drawing of the wave. It is made one time, when someone is about to press a flag. */
let made: { wave?: Wave } | undefined;
const drawing = () => (made ??= { wave: reducedMotion.matches || !document.startViewTransition ? undefined : wave() }).wave;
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
  const cross = root.animate(
    { clipPath: [`circle(${HELD / SMALL}px at ${at})`, `circle(${far}px at ${at})`], transformOrigin: [at, at], scale: [SMALL, 1] },
    { delay: BREATH, duration: CROSS, easing: RELEASE, fill: 'both', pseudoElement: '::view-transition-new(root)' },
  );
  // It comes out of the light of the flag, so its edge does not show there.
  root.animate({ opacity: [0, 1] }, { delay: BREATH, duration: 260, fill: 'both', pseudoElement: '::view-transition-new(root)' });
  // The new page is not sharp until the wave is almost at the end.
  root.animate(
    { filter: ['blur(12px)', 'blur(9px)', 'blur(0)'], offset: [0, 0.55, 1] },
    { delay: BREATH, duration: CROSS + 150, fill: 'backwards', pseudoElement: '::view-transition-new(root)' },
  );
  // The side of the page at the flag goes away from the viewer, so the page gets narrow there, as in a funnel.
  const pulled = (tilt: number, size: number) => `perspective(${height * 1.15}px) rotateX(${y > height / 2 ? -tilt : tilt}deg) scale(${size})`;
  // The browser cuts a very long picture. On a phone the page is long, so it stays larger, and the cut is outside the screen.
  // Safari on a phone does not show such a long picture while it is blurred, so there it fades.
  const tall = height > width;
  const inPage = `${x}px ${y + above}px`;
  root.animate(
    [
      { transformOrigin: inPage, transform: pulled(0, 1), ...(tall ? { opacity: 1 } : { filter: 'blur(0)' }), easing: 'cubic-bezier(0.6, 0, 0.2, 1)' },
      { transformOrigin: inPage, transform: tall ? pulled(36, 0.44) : pulled(40, 0.32), ...(tall ? { opacity: 1 } : { filter: 'blur(0)' }), offset: BREATH / (BREATH + CROSS), easing: 'cubic-bezier(0.2, 0, 0.2, 1)' },
      { transformOrigin: inPage, transform: pulled(0, 1.12), ...(tall ? { opacity: 0 } : { filter: 'blur(7px)' }) },
    ],
    { duration: BREATH + CROSS, fill: 'both', pseudoElement: '::view-transition-old(page)' },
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
    const radius = passed < BREATH ? mix(GATHER, HELD, breath) : mix(HELD / SMALL, far, way) * mix(SMALL, 1, way);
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
  const mark = () =>
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.flag === chosen())));
  // The storage can have a name that no longer exists.
  if (!chosen()) delete root.dataset.colors;
  mark();
  for (const event of ['pointerover', 'pointerdown', 'focusin']) group.addEventListener(event, drawing, { once: true, passive: true });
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
