type Dated = { readonly date: string; readonly id: string };

/** Sorts from old to new. The id decides between two things of the same second. */
export function byTime(a: Dated, b: Dated): number {
  return compare(a.date, b.date) || compare(a.id, b.id);
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
