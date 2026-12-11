import type { Island } from '@sporelore/core';
import type { GardenScene } from '../scene/scene.ts';
import { createCard } from './card.ts';
import { describeEvent } from './describe.ts';
import { slideOutOf } from './layout.ts';

type Garden = Pick<GardenScene, 'choose' | 'whereIs' | 'slide'>;

/**
 * Connects the card with the garden: a choice in the garden opens the card,
 * and a choice on the card is made in the garden. `garden` is a function
 * because the card exists before the garden is drawn.
 */
export function connectCard(
  frame: HTMLElement,
  islands: readonly Island[],
  garden: () => Garden | undefined,
): { readonly element: HTMLElement; show(eventId: string | undefined): void } {
  const page = frame.ownerDocument;
  // Following a relation on the card moves the focus along with it, so a
  // keyboard stays where the reading goes on.
  let following = false;
  const card = createCard(page, (eventId) => {
    following = eventId !== undefined;
    garden()?.choose(eventId);
    following = false;
  });

  // Once the card has its place, the picture slides the mushroom out from
  // behind it.
  const clear = (eventId: string) => {
    const point = garden()?.whereIs(eventId);
    if (!point || card.element.hidden) return;
    const outer = frame.getBoundingClientRect();
    const inner = card.element.getBoundingClientRect();
    const move = slideOutOf(point, {
      x: inner.left - outer.left,
      y: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    });
    if (move.x !== 0 || move.y !== 0) garden()?.slide(move.x, move.y);
  };

  return {
    element: card.element,
    show(eventId) {
      const details = eventId === undefined ? undefined : describeEvent(eventId, islands);
      if (eventId === undefined || !details) {
        card.hide();
        return;
      }
      card.show(details, following);
      page.defaultView?.requestAnimationFrame(() => clear(eventId));
    },
  };
}
