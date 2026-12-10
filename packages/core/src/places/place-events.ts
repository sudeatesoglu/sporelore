import { byTime } from '../by-time.ts';
import type { GardenEvent, Island } from '../garden-data.ts';
import { randomFrom } from '../random.ts';
import { bedAt } from './beds.ts';
import type { Cell } from './cells.ts';
import { Ground } from './ground.ts';
import type { Growth } from './place-islands.ts';

/** Where a mushroom stands, measured from the middle of its island. */
export type Place = { readonly x: number; readonly z: number };

export type PlacedEvents = {
  readonly places: ReadonlyMap<string, Place>;
  /** The land above the water, from the middle outwards. */
  readonly land: readonly Cell[];
  /** Every moment when the land grew. */
  readonly history: readonly Growth[];
};

/**
 * A release grows an old stump on three by three cells. It is counted as more,
 * because large squares leave gaps between them that nothing else fits into.
 */
const STUMP_CELLS = 16;
/** How far a mushroom can stand from the middle of its cell. */
const SWAY = 0.17;
/** Turning by this angle each time never points in the same direction twice. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const cellsFor = ({ kind }: GardenEvent): number => (kind === 'release' ? STUMP_CELLS : 1);

/**
 * Gives every event of an island its place. Events are taken in order of time
 * and each one only looks at those before it, so something new never moves
 * what is already there.
 *
 * Something can also arrive late, for example a commit that was made on Monday
 * and pushed on Wednesday. Then a few places near it change; beds.ts explains
 * why it is only a few.
 */
export function placeEvents(island: Island): PlacedEvents {
  const events = [...island.events].sort(byTime);
  const whole = events.filter(({ belongsTo }) => belongsTo === undefined);
  const ground = new Ground(island.id);
  const places = new Map<string, Place>();

  let land = ground.land();
  let bedOfLand = ground.lastBed;
  const history: Growth[] = [{ id: island.id, date: island.date, radius: radiusOf(land) }];
  let taken = 0;
  for (const event of whole) {
    places.set(event.id, placeOnGround(event, ground, bedAt(taken), places));
    taken += cellsFor(event);
    if (ground.lastBed === bedOfLand) continue;
    bedOfLand = ground.lastBed;
    land = ground.land();
    // Work from before the island began came with it, when it began.
    const cameAlong = event.date < island.date;
    history.push({
      id: island.id,
      date: cameAlong ? island.date : event.date,
      radius: radiusOf(land),
    });
  }
  placeParts(events, places);
  return { places, land, history };
}

function placeOnGround(
  event: GardenEvent,
  ground: Ground,
  bed: number,
  places: ReadonlyMap<string, Place>,
): Place {
  const random = randomFrom(event.id);
  if (event.kind === 'release') return ground.takeSquare(bed, random);

  const solved = event.solves?.map((id) => places.get(id)).find((place) => place !== undefined);
  const cell = (solved && ground.takeNear(solved, bed)) ?? ground.takeAny(bed, random);
  return { x: cell.x + sway(random), z: cell.z + sway(random) };
}

/** Distance from the middle to the outermost corner of the land. */
const radiusOf = (land: readonly Cell[]): number =>
  land.reduce(
    (most, { x, z }) => Math.max(most, Math.hypot(Math.abs(x) + 0.5, Math.abs(z) + 0.5)),
    0,
  );

const sway = (random: () => number): number => (random() * 2 - 1) * SWAY;

/**
 * Parts stand around the foot of the whole. Commits and reviews are counted
 * separately: a pull request's commits only arrive when it is merged, with
 * dates from before its reviews, and must not push those aside.
 */
function placeParts(events: readonly GardenEvent[], places: Map<string, Place>): void {
  const counts = new Map<string, number>();
  for (const { id, kind, belongsTo } of events) {
    const whole = belongsTo === undefined ? undefined : places.get(belongsTo);
    if (belongsTo === undefined || !whole) continue;
    const row = `${kind} of ${belongsTo}`;
    const index = counts.get(row) ?? 0;
    counts.set(row, index + 1);

    // Reviews turn the other way, so both rows share one pattern without meeting.
    const turns = kind === 'review' ? -1 - index : index;
    const angle = randomFrom(belongsTo)() * 2 * Math.PI + turns * GOLDEN_ANGLE;
    const far = 0.44 * Math.sqrt(1 + index / 6);
    places.set(id, { x: whole.x + Math.cos(angle) * far, z: whole.z + Math.sin(angle) * far });
  }
}
