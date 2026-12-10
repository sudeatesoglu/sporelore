import { cellsUntil } from './beds.ts';
import { type Cell, cellKey, cellsOf } from './cells.ts';

/**
 * Known ground beyond the bed in use. Three beds are always wider than a stump
 * and the bends of the coast together, so the edge of the known ground never
 * has a say in where something stands.
 */
const BEDS_AROUND = 3;

/** The cells of one island, and which of them are taken. */
export class Ground {
  /** The outermost bed with something in it. */
  lastBed = 0;
  private readonly islandId: string;
  private cells: readonly Cell[] = [];
  /** Position of each cell in the order from the middle outwards. */
  private rank: ReadonlyMap<string, number> = new Map();
  private readonly used = new Set<string>();

  constructor(islandId: string) {
    this.islandId = islandId;
  }

  /** Larger ground begins with the same cells, so this changes nothing that stands. */
  private reach(bed: number): void {
    if (this.cells.length >= cellsUntil(bed + BEDS_AROUND)) return;
    this.cells = cellsOf(this.islandId, cellsUntil(bed + BEDS_AROUND + 2));
    this.rank = new Map(this.cells.map(({ x, z }, i) => [cellKey(x, z), i]));
  }

  /** Takes a random free cell of a bed. */
  takeAny(bed: number, random: () => number): Cell {
    return this.search(bed, random, (cell) => [cell]);
  }

  /** Takes three by three free cells and returns the one in the middle. */
  takeSquare(bed: number, random: () => number): Cell {
    return this.search(bed, random, ({ x, z }) =>
      [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dz) => ({ x: x + dx, z: z + dz }))),
    );
  }

  /** Takes the free cell closest to a point, up to the end of a bed. */
  takeNear(point: Cell, bed: number): Cell | undefined {
    this.reach(bed);
    let best: Cell | undefined;
    let bestFar = Number.POSITIVE_INFINITY;
    for (const cell of this.cells.slice(0, cellsUntil(bed))) {
      const far = Math.hypot(cell.x - point.x, cell.z - point.z);
      if (far < bestFar && this.isFree(cell)) [best, bestFar] = [cell, far];
    }
    if (best) this.take([best]);
    return best;
  }

  /**
   * Draws cells until one has room, first in the given bed and then in those
   * after it. The draws depend only on the event, so a change somewhere else
   * rarely matters to it.
   */
  private search(bed: number, random: () => number, shape: (cell: Cell) => Cell[]): Cell {
    for (let current = bed; ; current++) {
      this.reach(current);
      const start = cellsUntil(current - 1);
      const size = cellsUntil(current) - start;
      for (let draw = 0; draw < size * 4; draw++) {
        const cell = this.cells[start + Math.floor(random() * size)];
        if (!cell) continue;
        const cells = shape(cell);
        if (!cells.every((one) => this.isFree(one))) continue;
        this.take(cells);
        return cell;
      }
    }
  }

  private isFree({ x, z }: Cell): boolean {
    const key = cellKey(x, z);
    return this.rank.has(key) && !this.used.has(key);
  }

  private take(cells: readonly Cell[]): void {
    for (const { x, z } of cells) {
      const key = cellKey(x, z);
      this.used.add(key);
      const rank = this.rank.get(key) ?? 0;
      while (rank >= cellsUntil(this.lastBed)) this.lastBed++;
    }
  }
}
