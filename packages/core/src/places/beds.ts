/**
 * An island grows in beds: rings of ground around the middle, each with a
 * third more room than the one before. A new mushroom takes a random free
 * cell of the current bed instead of "the next one". That is what keeps the
 * garden calm: one event more or less in the past changes a few places near
 * it, and not the place of everything that came after. Smaller steps would make
 * the land grow more smoothly, but every border between two beds is a place
 * where a late event pushes another one out.
 */

/** Cells that mushrooms stand on in the first bed, and how much each bed adds. */
const FIRST_BED = 6;
const GROWTH = 1.3;
/** The share of cells that mushrooms take. The rest is left for moss and ferns. */
const FILLED = 0.68;

/** Number of the bed that is being filled when `taken` cells are in use. */
export function bedAt(taken: number): number {
  let bed = 0;
  while (taken >= roomUntil(bed)) bed++;
  return bed;
}

/** Cells that mushrooms can take until the end of a bed, with all beds before it. */
function roomUntil(bed: number): number {
  return Math.floor((FIRST_BED * (GROWTH ** (bed + 1) - 1)) / (GROWTH - 1));
}

/** Number of cells until the end of a bed, with the free ones. */
export const cellsUntil = (bed: number): number =>
  bed < 0 ? 0 : Math.ceil(roomUntil(bed) / FILLED);
