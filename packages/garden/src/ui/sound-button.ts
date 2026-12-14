/**
 * The button that turns the music on and off. It is a toggle: a screen reader
 * says "Sound, toggle button, not pressed" while the garden is silent.
 */
export function createSoundButton(page: Document, toggle: () => boolean): HTMLButtonElement {
  const button = page.createElement('button');
  button.type = 'button';
  button.className = 'sl-button';
  button.textContent = '♪ Sound';
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(toggle()));
  });
  return button;
}
