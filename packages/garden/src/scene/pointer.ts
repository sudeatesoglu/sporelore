/** A press that moves further than this is turning the garden, not choosing. */
const STILL = 6;

export type PointerHandlers<Thing> = {
  /** Whatever lies under this point of the element: something to choose or nothing. */
  readonly find: (x: number, y: number) => Thing | undefined;
  readonly choose: (thing: Thing | undefined) => void;
};

/**
 * Tells choosing from turning: a press that ends where it began chooses what is
 * under it. With a mouse, the pointer shows a hand above something to choose.
 */
export function watchPointer<Thing>(
  element: HTMLElement,
  { find, choose }: PointerHandlers<Thing>,
): () => void {
  let down: { x: number; y: number } | undefined;
  let hover: { x: number; y: number } | undefined;
  let waiting = 0;
  const view = element.ownerDocument.defaultView ?? globalThis.window;
  const at = (event: PointerEvent) => {
    const { left, top } = element.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };

  const press = (event: PointerEvent) => {
    if (event.isPrimary) down = at(event);
  };
  const release = (event: PointerEvent) => {
    const start = down;
    down = undefined;
    if (!start || !event.isPrimary) return;
    const end = at(event);
    if (Math.hypot(end.x - start.x, end.y - start.y) < STILL) choose(find(end.x, end.y));
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.buttons) return;
    hover = at(event);
    // Looking once per picture is enough.
    waiting ||= view.requestAnimationFrame(() => {
      waiting = 0;
      if (hover) element.style.cursor = find(hover.x, hover.y) ? 'pointer' : '';
    });
  };
  const key = (event: KeyboardEvent) => {
    if (event.key === 'Escape') choose(undefined);
  };

  element.addEventListener('pointerdown', press);
  element.addEventListener('pointerup', release);
  element.addEventListener('pointermove', move);
  view.addEventListener('keydown', key);
  return () => {
    view.cancelAnimationFrame(waiting);
    element.removeEventListener('pointerdown', press);
    element.removeEventListener('pointerup', release);
    element.removeEventListener('pointermove', move);
    view.removeEventListener('keydown', key);
  };
}
