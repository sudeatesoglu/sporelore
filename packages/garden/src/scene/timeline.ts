/** An hour in milliseconds: the shortest time anything takes to grow. */
const HOUR = 3_600_000;
/** The whole story is about this many growing times long. */
const STEPS = 50;
/** How large a mushroom is in the moment it appears, so that it can be seen. */
const SEED = 0.15;

export type Timeline = {
  /** When the first piece of work was done, in milliseconds. */
  readonly start: number;
  /** When the last piece of work was done. */
  readonly last: number;
  /** When the last piece of work has grown to its full size. */
  readonly end: number;
  /** How many pieces of work there are. */
  readonly total: number;
  /**
   * How large something from `date` is at the moment `at`: nothing before its
   * date, then growing to full size. Nothing that came later is ever shown.
   */
  growth(date: number, at: number): number;
  /** How many pieces of work were done by `at`. */
  countAt(at: number): number;
};

/**
 * The story of a garden in time. Each piece of work grows for a short while,
 * which is the same share of every story, long or short. With reduced motion
 * things appear at once, at full size.
 */
export function timelineOf(dates: readonly number[], calm = false): Timeline {
  const sorted = [...dates].sort((a, b) => a - b);
  const start = sorted[0] ?? 0;
  const last = sorted.at(-1) ?? start;
  const growing = Math.max(HOUR, (last - start) / STEPS);
  return {
    start,
    last,
    end: last + growing,
    total: sorted.length,
    growth(date, at) {
      if (at < date) return 0;
      if (calm) return 1;
      const done = Math.min(1, (at - date) / growing);
      return SEED + (1 - SEED) * done * done * (3 - 2 * done);
    },
    countAt(at) {
      // The first date that comes later, found by halving the search.
      let [low, high] = [0, sorted.length];
      while (low < high) {
        const middle = (low + high) >> 1;
        if ((sorted[middle] ?? 0) <= at) low = middle + 1;
        else high = middle;
      }
      return low;
    },
  };
}
