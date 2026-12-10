import { hash, randomFrom } from '../random.ts';

/** A square of ground, one unit wide, seen from the middle of its island. */
export type Cell = {
  readonly x: number;
  readonly z: number;
  /** Distance from the middle, bent a little so that the coast is no circle. */
  readonly far: number;
};

/** Wide bays and headlands, as a share of the distance from the middle. */
const TWO_BAYS = 0.07;
const THREE_BAYS = 0.05;
/**
 * Single cells that stand out. The next cell towards the middle is at least
 * 0.7 closer, so with less than that no cell is ever cut off from the land.
 */
const ROUGHNESS = 0.6;

export const cellKey = (x: number, z: number): string => `${x},${z}`;

/**
 * The ground of an island from the middle outwards, at least `count` cells.
 * A larger island begins with exactly the same cells as a smaller one, so
 * growing only adds ground at the coast.
 */
export function cellsOf(islandId: string, count: number): Cell[] {
  const reach = Math.ceil(Math.sqrt(count / Math.PI) * 1.1) + 3;
  const random = randomFrom(islandId);
  const [two, three] = [random() * 2 * Math.PI, random() * 2 * Math.PI];
  const cells: Cell[] = [];
  for (let x = -reach; x <= reach; x++) {
    for (let z = -reach; z <= reach; z++) {
      const angle = Math.atan2(z, x);
      const bays = TWO_BAYS * Math.sin(2 * angle + two) + THREE_BAYS * Math.sin(3 * angle + three);
      const rough = (hash(`${islandId} ${cellKey(x, z)}`) / 2 ** 32) * ROUGHNESS;
      const far = Math.hypot(x, z) * (1 + bays) + rough;
      // Past this line some cells are missing from the square, so the order
      // would change as the square grows.
      if (far < reach * (1 - TWO_BAYS - THREE_BAYS)) cells.push({ x, z, far });
    }
  }
  return cells.sort((a, b) => a.far - b.far || a.x - b.x || a.z - b.z);
}
