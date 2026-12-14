export type Timeline = {
  /** When the first piece of work was done, in milliseconds. */
  readonly start: number;
  /** When the last piece of work was done. */
  readonly end: number;
  /** How many pieces of work there are. */
  readonly total: number;
  /**
   * The moment a share of the story has been told, from 0 to 1. Every piece
   * of work gets the same share, so busy weeks unfold one by one and quiet
   * years pass quickly.
   */
  momentAt(share: number): number;
  /** Whether something from `date` exists at the moment `at`. */
  grown(date: number, at: number): boolean;
  /** How many pieces of work were done by `at`. */
  countAt(at: number): number;
};

/** The story of a garden, told piece of work by piece of work. */
export function timelineOf(dates: readonly number[]): Timeline {
  const sorted = [...dates].sort((a, b) => a - b);
  const start = sorted[0] ?? 0;
  const end = sorted.at(-1) ?? start;
  return {
    start,
    end,
    total: sorted.length,
    momentAt(share) {
      if (sorted.length === 0) return end;
      // Before the first piece of work there is only bare soil.
      const place = Math.min(1, Math.max(0, share)) * sorted.length - 1;
      if (place < 0) return start - 1;
      const before = sorted[Math.floor(place)] ?? end;
      const after = sorted[Math.ceil(place)] ?? end;
      return before + (after - before) * (place - Math.floor(place));
    },
    grown: (date, at) => date <= at,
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
