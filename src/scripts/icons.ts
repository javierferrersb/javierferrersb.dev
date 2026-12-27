/**
 * Plays the animation of an icon when its button is pointed at or pressed (`data-live`), and when it is let
 * go (`data-released`). It always plays to its end, also when the pointer has left, so that no shape jumps
 * back in the middle.
 */
export function icons() {
  const play = (state: 'data-live' | 'data-released') => ({ target, relatedTarget }: PointerEvent) => {
    const button = (target as Element).closest('a, button');
    // Only when the pointer comes in, not when it moves between the parts of a button.
    if (!button || (relatedTarget instanceof Node && button.contains(relatedTarget))) return;
    const icon = button.querySelector(`[data-icon]:not([${state}])`);
    if (!icon) return;
    icon.setAttribute(state, '');
    const animations = icon.getAnimations({ subtree: true }).filter((animation) => animation instanceof CSSAnimation);
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => icon.removeAttribute(state));
  };
  document.addEventListener('pointerover', play('data-live'));
  document.addEventListener('pointerdown', play('data-live'));
  document.addEventListener('pointerup', play('data-released'));
  // Safari on phones shows the pressed state only on a page that listens to touches.
  document.addEventListener('touchstart', () => {}, { passive: true });
}
