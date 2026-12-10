import { hash } from '../random.ts';

/** A square of ground, one unit wide, seen from the middle of its island. */
export type Cell = { readonly x: number; readonly z: number };

/** How far the coast bends in and out. */
export const COAST = 1.7;

export const cellKey = (x: number, z: number): string => `${x},${z}`;

/**
 * The ground of an island from the middle outwards, at least `count` cells.
 * A larger island begins with exactly the same cells as a smaller one, so
 * growing only adds ground at the coast.
 */
export function cellsOf(islandId: string, count: number): Cell[] {
  const reach = Math.ceil(Math.sqrt(count / Math.PI)) + 3;
  const cells: (Cell & { readonly far: number })[] = [];
  for (let x = -reach; x <= reach; x++) {
    for (let z = -reach; z <= reach; z++) {
      const bend = (hash(`${islandId} ${cellKey(x, z)}`) / 2 ** 32) * COAST;
      const far = Math.hypot(x, z) + bend;
      // Past this line some cells are missing from the square, so the order
      // would change as the square grows.
      if (far < reach) cells.push({ x, z, far });
    }
  }
  return cells
    .sort((a, b) => a.far - b.far || a.x - b.x || a.z - b.z)
    .map(({ x, z }) => ({ x, z }));
}
