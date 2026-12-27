/** One highlight for a group of links, in place of one per link. So it fades only when the pointer comes in or leaves. */
export function glide(group: HTMLElement) {
  if (!matchMedia('(hover: hover)').matches) return;
  const pill = document.createElement('span');
  pill.className = 'glide-pill';
  pill.ariaHidden = 'true';
  group.prepend(pill);

  group.addEventListener('pointerover', ({ pointerType, target }) => {
    const link = (target as Element).closest('a');
    if (pointerType !== 'mouse' || !link) return;
    const outer = group.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    pill.style.width = `${box.width}px`;
    pill.style.height = `${box.height}px`;
    pill.style.transform = `translate(${box.left - outer.left}px, ${box.top - outer.top}px)`;
    group.classList.add('gliding');
  });
  group.addEventListener('pointerleave', () => group.classList.remove('gliding'));
}
