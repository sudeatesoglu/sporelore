import type { Mushroom } from './mushrooms/grow.ts';

/** How large other work on the same island stays while a family is chosen. */
export const ASIDE = 0.4;
/** How large work of another kind stays while one kind stands out. */
export const OTHER_KIND = 0.12;

/**
 * How large a mushroom is drawn while a family is chosen: the family in full,
 * other work on its islands smaller, so the family stands out. Islands without
 * any of the family stay as they are.
 */
export function shareOf(
  mushroom: Mushroom,
  family: ReadonlySet<string> | undefined,
  islands: ReadonlySet<string>,
  islandOf: (eventId: string) => string | undefined,
): number {
  if (!family || family.has(mushroom.eventId)) return 1;
  const island = islandOf(mushroom.eventId);
  return island !== undefined && islands.has(island) ? ASIDE : 1;
}

/** A smooth change from one size to the next, which starts and ends slowly. */
export class Change {
  private started = -Infinity;

  /** `takes` is the number of seconds from start to end. */
  constructor(
    private readonly calm: boolean,
    private readonly takes = 0.35,
  ) {}

  begin(now: number): void {
    this.started = this.calm ? -Infinity : now;
  }

  /** From 0 at the start to 1 at the end. */
  progress(now: number): number {
    const done = Math.min(1, Math.max(0, (now - this.started) / 1000 / this.takes));
    return done * done * (3 - 2 * done);
  }

  running(now: number): boolean {
    return this.progress(now) < 1;
  }
}
