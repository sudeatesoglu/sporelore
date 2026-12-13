import type { PlacedIsland } from '@sporelore/core';

/**
 * When each land cell of an island appears, in milliseconds, in the order of
 * `land`. The island grows outwards from its middle as work piles up, and a
 * cell is always there by the time something grows on it, so no mushroom
 * stands in the air.
 */
export function birthsOf({ island, land, places }: PlacedIsland): number[] {
  const events = island.events
    .map(({ id, kind, date }) => ({ id, kind, at: Date.parse(date) }))
    .sort((a, b) => a.at - b.at);
  const first = events[0]?.at ?? 0;
  const births = land.map((_, i) => {
    // Cells from the middle outwards, spread evenly over the island's work.
    const share = Math.floor((i / land.length) * events.length);
    return events[share]?.at ?? first;
  });
  const index = new Map(land.map(({ x, z }, i) => [`${x},${z}`, i]));
  for (const { id, kind, at } of events) {
    const place = places.get(id);
    if (!place) continue;
    // A release stands on three by three cells.
    const reach = kind === 'release' ? 1 : 0;
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        const cell = index.get(`${Math.round(place.x) + dx},${Math.round(place.z) + dz}`);
        if (cell !== undefined) births[cell] = Math.min(births[cell] ?? at, at);
      }
    }
  }
  return births;
}
