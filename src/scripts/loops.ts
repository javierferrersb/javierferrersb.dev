import { reducedMotion } from './motion';

/** The film in the large row of a playground page plays by itself, without sound, while it is in view. */
export function loops(page: ParentNode) {
  page.querySelectorAll<HTMLVideoElement>('.show video').forEach((video) => {
    const preview = video.closest<HTMLElement>('.thumb')!;
    video.onplaying = () => (preview.dataset.playing = '');
    new IntersectionObserver(([{ isIntersecting }]) => (isIntersecting ? resume(video) : video.pause()), { threshold: 0.3 }).observe(video);
  });
}

/** Not behind an open gallery, and not for people who do not want motion. */
export function resume(video: HTMLVideoElement) {
  if (reducedMotion.matches || document.querySelector('.gallery[open]')) return;
  video.play().catch(() => {});
}
