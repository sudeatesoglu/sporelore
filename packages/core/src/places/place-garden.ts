import type { GardenData, Island } from '../garden-data.ts';
import type { Cell } from './cells.ts';
import { type Place, placeEvents } from './place-events.ts';
import { placeIslands, type Site } from './place-islands.ts';

export type PlacedIsland = Site & {
  readonly island: Island;
  /** The cells above the water, from the middle of the island outwards. */
  readonly land: readonly Cell[];
  /** The place of every event by its id, measured from the middle of the island. */
  readonly places: ReadonlyMap<string, Place>;
};

/**
 * Decides where everything in a garden stands. The answer depends only on the
 * data, and not on the window: fitting the garden into it is the work of the
 * camera. To show an earlier moment, place the whole garden and hide what came
 * later: that way nothing moves while the timeline plays.
 */
export function placeGarden({ islands }: GardenData): PlacedIsland[] {
  const placed = islands.map((island) => ({ island, ...placeEvents(island) }));
  const sites = placeIslands(placed.flatMap(({ history }) => history));
  return placed.flatMap(({ island, land, places }) => {
    const site = sites.get(island.id);
    return site ? [{ ...site, island, land, places }] : [];
  });
}
