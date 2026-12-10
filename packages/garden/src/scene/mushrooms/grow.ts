import { type GardenEvent, type PlacedIsland, randomFrom, speciesOf } from '@sporelore/core';
import { Color } from 'three';
import type { Copy } from '../copies.ts';
import { heightOf } from '../floor/planting.ts';
import type { Look } from './look.ts';
import { LOOKS, type LookId } from './looks.ts';

/** One mushroom of the garden: which shapes to draw, and where and how. */
export type Mushroom = Copy & { readonly eventId: string; readonly look: LookId };

/** The colour of work that was given up: a mushroom that has dried out. */
const DRIED = new Color('#8f8a7e');

/** Decides how the mushrooms of an island look. Their places are known already. */
export function growIsland({ x, z, island, places }: PlacedIsland): Mushroom[] {
  const y = heightOf(island.id);
  return island.events.flatMap((event) => {
    const place = places.get(event.id);
    return place ? [growMushroom(event, { x: x + place.x, y, z: z + place.z })] : [];
  });
}

export function growMushroom(
  event: GardenEvent,
  place: { readonly x: number; readonly y: number; readonly z: number },
): Mushroom {
  const random = randomFrom(`${event.id} look`);
  const species = speciesOf(event).id;
  const open = event.progress?.state === 'open';
  const colour = naturalColour(LOOKS[species], random);
  if (event.progress?.state === 'dropped') colour.lerp(DRIED, 0.85);
  const size = sizeOf(event, random());
  const wide = 0.88 + random() * 0.24;
  const mushroom = { ...place, eventId: event.id, colour };

  // An old stump does not lean, and its door looks at the visitor.
  if (event.kind === 'release') {
    return { ...mushroom, look: species, turn: Math.PI / 4 + (random() - 0.5) * 0.5 };
  }
  return {
    ...mushroom,
    look: open ? 'button' : species,
    size: open ? size * 0.95 : size,
    turn: random() * 2 * Math.PI,
    tilt: (random() - 0.5) * 0.26,
    wide,
    // What is narrow is also tall, as if all had the same amount of flesh.
    tall: 2 - wide,
  };
}

/** One of the colours the species has in nature, and no two exactly alike. */
export function naturalColour(look: Look | undefined, random: () => number): Color {
  const colours = look?.colours ?? [];
  const colour = new Color(colours[Math.floor(random() * colours.length)]);
  return colour.offsetHSL(
    (random() - 0.5) * 0.02,
    (random() - 0.5) * 0.08 - 0.06,
    (random() - 0.5) * 0.05,
  );
}

function sizeOf({ kind, size = 0, belongsTo }: GardenEvent, chance: number): number {
  switch (kind) {
    // Ten times as many changed lines are one step larger. Without this, one
    // huge change would cover the island.
    case 'pull-request':
      return 0.66 + 0.17 * Math.log10(size + 1);
    case 'issue':
      return 0.85 + chance * 0.4;
    // At the foot of a pull request there is less room.
    case 'commit':
      return (belongsTo ? 0.85 : 1.3) * (0.85 + chance * 0.35);
    case 'review':
      return 0.85 + chance * 0.25;
    case 'release':
      return 1;
  }
}
