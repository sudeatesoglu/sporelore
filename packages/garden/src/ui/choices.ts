import type { Island } from '@sporelore/core';
import type { GardenScene } from '../scene/scene.ts';
import { addressOf } from './address.ts';
import { createCard } from './card.ts';
import { describeEvent, describeIsland } from './describe.ts';
import { slideOutOf } from './layout.ts';

/** Milliseconds the picture takes to fly to a piece of work, and a little more. */
const FLIGHT = 600;

type Garden = Pick<
  GardenScene,
  'choose' | 'whereIs' | 'slide' | 'flyTo' | 'flyToIsland' | 'whereIsIsland'
>;

/**
 * Connects the card with the garden: a choice in the garden opens the card,
 * and a choice on the card is made in the garden. `garden` is a function
 * because the card exists before the garden is drawn.
 */
export function connectCard(
  frame: HTMLElement,
  islands: readonly Island[],
  garden: () => Garden | undefined,
  {
    onIsland = () => {},
    showNow = () => {},
  }: {
    /** Told which island the card shows, or that it shows none. */
    readonly onIsland?: (island: Island | undefined) => void;
    /**
     * Shows the garden as it is now. Work named on the card of an island may
     * not have grown yet at the moment shown.
     */
    readonly showNow?: () => void;
  } = {},
): {
  readonly element: HTMLElement;
  /** Shows the card for a choice made in the garden, or hides it. */
  show(eventId: string | undefined): void;
  /**
   * Chooses a piece of work from outside the garden, such as the list: the
   * picture flies to it and the focus moves into the card. When the card is
   * closed, the focus goes back where it was, or to `returnTo` if given.
   */
  open(eventId: string, returnTo?: HTMLElement): void;
  /**
   * Shows the card of an island, or closes it. With `fly`, the picture flies
   * to the island first and the focus moves into the card.
   */
  showIsland(islandId: string | undefined, fly?: boolean, returnTo?: HTMLElement): void;
} {
  const page = frame.ownerDocument;
  // Following a relation on the card moves the focus along with it, so a
  // keyboard stays where the reading goes on.
  let following = false;
  let shown: string | undefined;
  let islandShown: string | undefined;
  let cameFrom: HTMLElement | undefined;
  const leaveIsland = () => {
    if (islandShown === undefined) return;
    islandShown = undefined;
    onIsland(undefined);
  };
  const card = createCard(page, (eventId) => {
    // Closing the card of an island chooses nothing in the garden.
    if (eventId === undefined && islandShown !== undefined) {
      showIsland(undefined);
      return;
    }
    following = eventId !== undefined;
    if (following && islandShown !== undefined) showNow();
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

  // The same for an island: it is slid out from behind the card.
  const clearIsland = (islandId: string) => {
    const point = garden()?.whereIsIsland(islandId);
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

  const showIsland = (islandId: string | undefined, fly = false, returnTo?: HTMLElement) => {
    const island = islands.find(({ id }) => id === islandId);
    if (!island) {
      if (islandShown === undefined) return;
      leaveIsland();
      card.hide();
      if (cameFrom?.isConnected && !cameFrom.closest('[hidden]')) cameFrom.focus();
      cameFrom = undefined;
      return;
    }
    // A chosen mushroom is let go of, which closes its card first.
    if (shown !== undefined) garden()?.choose(undefined);
    if (fly) {
      cameFrom = returnTo ?? (page.activeElement as HTMLElement | null) ?? undefined;
      garden()?.flyToIsland(island.id);
    }
    islandShown = island.id;
    card.showIsland(describeIsland(island), addressOf(island), fly);
    onIsland(island);
    page.defaultView?.setTimeout(
      () => {
        if (islandShown === island.id) clearIsland(island.id);
      },
      fly ? FLIGHT : 0,
    );
  };

  const show = (eventId: string | undefined) => {
    const details = eventId === undefined ? undefined : describeEvent(eventId, islands);
    if (eventId !== undefined && details) leaveIsland();
    if (eventId === undefined || !details) {
      // Letting go of a mushroom while an island is shown leaves the island.
      if (islandShown !== undefined) {
        shown = undefined;
        return;
      }
      shown = undefined;
      card.hide();
      // Only where the focus can still go: not into a panel closed meanwhile.
      if (cameFrom?.isConnected && !cameFrom.closest('[hidden]')) cameFrom.focus();
      cameFrom = undefined;
      return;
    }
    shown = eventId;
    card.show(details, following);
    page.defaultView?.requestAnimationFrame(() => clear(eventId));
  };

  return {
    element: card.element,
    show,
    showIsland,
    open(eventId, returnTo) {
      // Whatever has the focus on a page can take it back.
      cameFrom = returnTo ?? (page.activeElement as HTMLElement | null) ?? undefined;
      const before = shown;
      following = true;
      garden()?.flyTo(eventId);
      garden()?.choose(eventId);
      // The garden says nothing when the work was chosen already.
      if (before === eventId) show(eventId);
      following = false;
      // Once the picture has flown there, the work is slid out from behind
      // the card, which on a narrow page covers the middle.
      page.defaultView?.setTimeout(() => {
        if (shown === eventId) clear(eventId);
      }, FLIGHT);
    },
  };
}
