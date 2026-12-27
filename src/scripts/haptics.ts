/**
 * Lets an iPhone tick when a finger presses this button. Safari has no way to ask for that, but its own switch ticks
 * when a finger flips it. So an invisible one lies in the button and takes the tap, which then goes on to the button.
 * A flip from code does not tick since iOS 26.5.
 */
export const ticks = (button: HTMLButtonElement) => {
  if (!('switch' in HTMLInputElement.prototype) || !navigator.maxTouchPoints) return;
  const flip = document.createElement('input');
  flip.type = 'checkbox';
  flip.setAttribute('switch', '');
  flip.setAttribute('aria-hidden', 'true');
  flip.tabIndex = -1;
  flip.className = 'tick';
  button.append(flip);
};
