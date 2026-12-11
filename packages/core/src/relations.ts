import type { Island } from './garden-data.ts';

/** A thread of mycelium from the work that solved something to what it solved. */
export type Thread = {
  readonly from: string;
  readonly to: string;
  /** A thread grows when both of its ends are there. */
  readonly since: string;
};

/** Every thread of the garden: one for each event named in "solves". */
export function threadsOf(islands: readonly Island[]): Thread[] {
  const dates = new Map(islands.flatMap(({ events }) => events.map(({ id, date }) => [id, date])));
  return islands.flatMap(({ events }) =>
    events.flatMap(({ id, date, solves = [] }) =>
      solves.flatMap((to) => {
        const solved = dates.get(to);
        if (solved === undefined) return [];
        // Compared as moments, because dates can be written with any time zone.
        return [{ from: id, to, since: Date.parse(solved) > Date.parse(date) ? solved : date }];
      }),
    ),
  );
}

/**
 * Sorts events into families: a pull request with its commits and reviews, the
 * issues it solved, and everything else that is joined to those. Every event
 * of a family gets the same set, so whichever one is chosen, the family is the
 * same.
 */
export function familiesOf(islands: readonly Island[]): ReadonlyMap<string, ReadonlySet<string>> {
  // Every event starts as a family of its own. A link joins two families by
  // pointing one leader at the other ("union-find").
  const leader = new Map<string, string>();
  const leaderOf = (id: string): string => {
    let top = id;
    while (leader.get(top) !== top) top = leader.get(top) ?? top;
    // Shortcut for the next time.
    leader.set(id, top);
    return top;
  };
  const join = (one: string, other: string) => {
    if (leader.has(one) && leader.has(other)) leader.set(leaderOf(one), leaderOf(other));
  };

  const events = islands.flatMap((island) => island.events);
  for (const { id } of events) leader.set(id, id);
  for (const { id, solves = [], belongsTo } of events) {
    for (const solved of solves) join(id, solved);
    if (belongsTo !== undefined) join(id, belongsTo);
  }

  const families = new Map<string, Set<string>>();
  for (const { id } of events) {
    const top = leaderOf(id);
    const family = families.get(top) ?? new Set<string>();
    family.add(id);
    families.set(top, family);
  }
  return new Map(events.map(({ id }) => [id, families.get(leaderOf(id)) ?? new Set([id])]));
}
