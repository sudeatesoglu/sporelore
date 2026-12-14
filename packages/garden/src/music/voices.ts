/** Notes are never placed further back than this before a newer one. */
const BACK = 10;

/**
 * Counts the voices of a sound. A note may only start when fewer than `most`
 * voices ring at every moment it would ring, so a burst of notes cannot pile
 * up and clip. Notes may be placed in any order.
 */
export class Voices {
  private rings: { start: number; end: number }[] = [];

  constructor(private readonly most: number) {}

  /** Takes a voice from `start` to `end`, in seconds, if one is free. */
  take(start: number, end: number): boolean {
    this.rings = this.rings.filter((ring) => ring.end > start - BACK);
    // The count only goes up where a note starts, so those are the moments
    // to look at.
    const moments = [
      start,
      ...this.rings.map((ring) => ring.start).filter((at) => at > start && at < end),
    ];
    if (moments.some((at) => this.ringing(at) >= this.most)) return false;
    this.rings.push({ start, end });
    return true;
  }

  /** How many ring at this moment. */
  ringing(at: number): number {
    return this.rings.filter(({ start, end }) => start <= at && end > at).length;
  }
}
