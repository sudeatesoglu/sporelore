import { byTime } from '../by-time.ts';
import { cellsUntil } from './beds.ts';
import { COAST } from './cells.ts';

/** A moment when an island reached a new bed. The first one is its beginning. */
export type Growth = { readonly id: string; readonly date: string; readonly lastBed: number };

type Point = { readonly x: number; readonly z: number };

/** The middle of an island, and how far from there the sea belongs to it. */
export type Site = Point & { readonly room: number };

const MIDDLE: Point = { x: 0, z: 0 };

/**
 * Room is given three beds at a time, so an island can become about three times
 * as large before it asks for more. With less, islands move more often. With
 * more, small ones get lost in an empty sea.
 */
const BEDS_AT_ONCE = 3;
/** Open water between the rooms of two islands. */
const WATER = 2;
/** What grows at the foot of a mushroom on the coast can stand a little outside. */
const EDGE = 1;
/** Turning by this angle each time never points in the same direction twice. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const STEP = 1.2;

/**
 * Gives every island its place by playing the garden's history again from the
 * start. Each island settles as close to the middle as those already there
 * allow. One that outgrows its room takes the closest free place that is large
 * enough, which can be where it already is. The others stay: nobody ever moves
 * because of somebody else.
 *
 * The size of the window plays no part here. Fitting the garden into it is the
 * work of the camera.
 */
export function placeIslands(history: readonly Growth[]): ReadonlyMap<string, Site> {
  const sites = new Map<string, Site>();
  for (const { id, lastBed } of [...history].sort(byTime)) {
    const now = sites.get(id) ?? MIDDLE;
    const others = [...sites].filter(([other]) => other !== id).map(([, site]) => site);
    sites.set(id, closestFreeSite(now, roomFor(lastBed), others));
  }
  return sites;
}

/** Looks around a point in a widening spiral, beginning with the point itself. */
function closestFreeSite(from: Point, room: number, others: readonly Site[]): Site {
  for (let step = 0; ; step++) {
    const far = STEP * Math.sqrt(step);
    const angle = step * GOLDEN_ANGLE;
    const site = { x: from.x + Math.cos(angle) * far, z: from.z + Math.sin(angle) * far, room };
    if (isFree(site, others)) return site;
  }
}

const isFree = ({ x, z, room }: Site, others: readonly Site[]): boolean =>
  others.every((other) => Math.hypot(other.x - x, other.z - z) >= other.room + room + WATER);

function roomFor(lastBed: number): number {
  const reserved = Math.ceil((lastBed + 1) / BEDS_AT_ONCE) * BEDS_AT_ONCE - 1;
  return Math.sqrt(cellsUntil(reserved) / Math.PI) + COAST + EDGE;
}
