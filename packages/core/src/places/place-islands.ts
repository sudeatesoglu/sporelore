import { byTime } from '../by-time.ts';

/** A moment when the land of an island grew. The first one is its beginning. */
export type Growth = { readonly id: string; readonly date: string; readonly radius: number };

/** The middle of an island, and the distance from there to its outermost coast. */
export type Site = { readonly x: number; readonly z: number; readonly radius: number };

type Drifting = { x: number; z: number; radius: number };

/** Open water between the coasts of two neighbours. It is the same everywhere. */
export const WATER = 4;
/** How strongly islands are drawn together while they make room. */
const PULL = 0.002;
const ROUNDS_WITH_PULL = 200;
const MOST_ROUNDS = 1000;
/** Islands may be this much too close, which nobody can see. */
const CLOSE_ENOUGH = 0.001;

/**
 * Gives every island its place by playing the garden's history again from the
 * start. A new island settles beside the others, as close to the middle as it
 * can. When one grows, its coast pushes the neighbours away and they push
 * theirs, like drifting continents, so the water between them stays as wide as
 * it was. Large islands move less than small ones.
 */
export function placeIslands(history: readonly Growth[]): ReadonlyMap<string, Site> {
  const islands = new Map<string, Drifting>();
  for (const { id, radius } of [...history].sort(byTime)) {
    const all = [...islands.values()];
    const grown = islands.get(id);
    if (grown) {
      grown.radius = radius;
      makeRoom(all);
    } else {
      islands.set(id, { ...closestFreeSpot(radius, all), radius });
    }
  }
  return islands;
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
type Point = { readonly x: number; readonly z: number };

const weight = ({ radius }: Site): number => radius ** 2;

/** The point the garden balances on. */
function middleOf(islands: readonly Site[]): Point {
  const total = islands.reduce((sum, island) => sum + weight(island), 0);
  return {
    x: islands.reduce((sum, island) => sum + island.x * weight(island), 0) / total,
    z: islands.reduce((sum, island) => sum + island.z * weight(island), 0) / total,
  };
}

function closestFreeSpot(radius: number, islands: readonly Site[]): Point {
  const [first] = islands;
  if (!first) return { x: 0, z: 0 };

  // Beyond the easternmost coast there is always room.
  const east = islands.reduce((a, b) => (b.x + b.radius > a.x + a.radius ? b : a), first);
  let best: Point = { x: east.x + east.radius + WATER + radius, z: east.z };

  const middle = middleOf(islands);
  const isFree = (spot: Point) =>
    islands.every(
      (island) => distance(spot, island) >= island.radius + WATER + radius - CLOSE_ENOUGH,
    );
  for (const [i, a] of islands.entries()) {
    for (const b of islands.slice(i + 1)) {
      for (const spot of spotsBeside(a, b, radius)) {
        if (distance(spot, middle) < distance(best, middle) && isFree(spot)) best = spot;
      }
    }
  }
  return best;
}

/** The two places that are exactly one stretch of water away from both islands. */
function spotsBeside(a: Site, b: Site, radius: number): Point[] {
  const apart = distance(a, b);
  const fromA = a.radius + WATER + radius;
  const fromB = b.radius + WATER + radius;
  if (apart > fromA + fromB || apart < Math.abs(fromA - fromB)) return [];
  const along = (fromA ** 2 - fromB ** 2 + apart ** 2) / (2 * apart);
  const aside = Math.sqrt(Math.max(0, fromA ** 2 - along ** 2));
  const [x, z] = [(b.x - a.x) / apart, (b.z - a.z) / apart];
  return [1, -1].map((side) => ({
    x: a.x + x * along - z * aside * side,
    z: a.z + z * along + x * aside * side,
  }));
}

function makeRoom(islands: readonly Drifting[]): void {
  for (let round = 0; round < MOST_ROUNDS; round++) {
    // Without the pull, islands that were pushed aside would leave wide gaps.
    const pulling = round < ROUNDS_WITH_PULL;
    if (pulling) drawTogether(islands);
    const closest = pushApart(islands);
    if (!pulling && closest < CLOSE_ENOUGH) return;
  }
}

function drawTogether(islands: readonly Drifting[]): void {
  const middle = middleOf(islands);
  for (const island of islands) {
    island.x += (middle.x - island.x) * PULL;
    island.z += (middle.z - island.z) * PULL;
  }
}

/** Moves every two islands apart that are too close, and returns the worst case. */
function pushApart(islands: readonly Drifting[]): number {
  let worst = 0;
  for (const [i, a] of islands.entries()) {
    for (const b of islands.slice(i + 1)) {
      const apart = distance(a, b);
      const missing = a.radius + WATER + b.radius - apart;
      if (missing <= 0) continue;
      worst = Math.max(worst, missing);
      const [x, z] = [((b.x - a.x) / apart) * missing, ((b.z - a.z) / apart) * missing];
      const share = weight(b) / (weight(a) + weight(b));
      a.x -= x * share;
      a.z -= z * share;
      b.x += x * (1 - share);
      b.z += z * (1 - share);
    }
  }
  return worst;
}
