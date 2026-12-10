import type { GardenData, Island } from '../garden-data.ts';
import { type Place, placeEvents } from './place-events.ts';
import { placeIslands, type Site } from './place-islands.ts';

export type PlacedIsland = Site & {
  readonly island: Island;
  /** The place of every event by its id, measured from the middle of the island. */
  readonly places: ReadonlyMap<string, Place>;
};

/**
 * Decides where everything in a garden stands. The answer depends only on the
 * data. To show an earlier moment, place the whole garden and hide what came
 * later: that way nothing moves while the timeline plays.
 */
export function placeGarden({ islands }: GardenData): PlacedIsland[] {
  const placed = islands.map((island) => ({ island, ...placeEvents(island) }));
  const sites = placeIslands(placed.flatMap(({ history }) => history));
  return placed.flatMap(({ island, places }) => {
    const site = sites.get(island.id);
    return site ? [{ ...site, island, places }] : [];
  });
}
