/**
 * Randomness that is always the same for the same seed.
 *
 * A mushroom's place, size and tint come from the id of its event, so the
 * garden looks natural but never changes between two visits. Changing either
 * function moves every mushroom in every garden.
 */

/**
 * Turns any text into a whole number from 0 to 2^32 - 1 (FNV-1a). Texts that
 * differ only at the end get numbers close to each other, so this is a seed and
 * not a random number. For a random number, use randomFrom(text)().
 */
export function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  }
  return value >>> 0;
}

/** Returns a function that gives the next number from 0 up to, not including, 1 (mulberry32). */
export function randomFrom(seed: string): () => number {
  let state = hash(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
