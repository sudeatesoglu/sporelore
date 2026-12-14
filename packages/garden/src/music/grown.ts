import type { EventKind, Island } from '@sporelore/core';

export type Grown = { readonly id: string; readonly kind: EventKind };

/**
 * Finds the work that grew between two moments of the timeline, oldest first,
 * so each piece can sound its note as it appears. Going back finds nothing.
 */
export function grownBetween(islands: readonly Island[]): (from: number, to: number) => Grown[] {
  const work = islands
    .flatMap(({ events }) =>
      events.map(({ id, kind, date }) => ({ id, kind, at: Date.parse(date) })),
    )
    .sort((a, b) => a.at - b.at);
  /** The number of the first piece of work done after `moment`. */
  const after = (moment: number) => {
    let [low, high] = [0, work.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((work[middle]?.at ?? 0) <= moment) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return (from, to) =>
    to <= from ? [] : work.slice(after(from), after(to)).map(({ id, kind }) => ({ id, kind }));
}
