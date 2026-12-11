/**
 * A short line on how to move around the garden. It goes away the first time
 * the visitor moves the garden, so it is only read once.
 */
export function createHint(page: Document, garden: HTMLElement): HTMLElement {
  const view = page.defaultView ?? globalThis.window;
  const hint = page.createElement('p');
  hint.className = 'sl-panel sl-hint';
  hint.textContent = view.matchMedia('(pointer: coarse)').matches
    ? 'Drag to move · Pinch to zoom and turn'
    : 'Drag to move · Right-drag to turn · Scroll to zoom · Double-click to fly closer';
  const done = () => {
    hint.remove();
    for (const type of EVENTS) garden.removeEventListener(type, done);
  };
  for (const type of EVENTS) garden.addEventListener(type, done);
  return hint;
}

const EVENTS = ['pointerdown', 'wheel', 'keydown'] as const;
