/**
 * How loud everything may be, in one place. Each sound has a number of voices
 * it may use at once; a note that finds no free voice is left out. The
 * loudest moment is every voice at its peak together, and that must stay
 * below full scale, so the sound never clips. A test checks it.
 */
export const LEVELS = {
  /** A struck kalimba tine: the note, a quiet octave and a short click. */
  box: { voices: 4, gain: 0.06, partials: [1, 0.22, 0.16] },
  /**
   * The notes of the chord, held. While one chord fades out the next fades
   * in, so twice the four notes can sound at once.
   */
  pad: { voices: 8, gain: 0.018, partials: [1] },
  /** A low, round note under each chord. */
  bass: { voices: 2, gain: 0.07, partials: [1] },
  /** A bird or a dove by day, an owl at night. */
  nature: { voices: 2, gain: 0.02, partials: [1] },
  /** The chirps of crickets at night. */
  crickets: { voices: 3, gain: 0.012, partials: [1] },
  /** Wind in the leaves: always there, softly, and calmer at night. */
  air: { voices: 1, gain: 0.012, partials: [1] },
  /** A note for each piece of work while the timeline plays. */
  growth: { voices: 6, gain: 0.04, partials: [1, 0.22, 0.16] },
} as const;

/** The volume of everything together; the visitor's speakers do the rest. */
export const MASTER = 0.8;

export type Sound = keyof typeof LEVELS;

/** The highest a single voice of a sound can reach. */
export const peakOf = (sound: Sound): number =>
  LEVELS[sound].gain * LEVELS[sound].partials.reduce((sum, part) => sum + part, 0);

/** The highest everything together can reach, after the master volume. */
export const loudest = (): number =>
  MASTER *
  (Object.keys(LEVELS) as Sound[]).reduce(
    (sum, sound) => sum + LEVELS[sound].voices * peakOf(sound),
    0,
  );

/** Below this the last step lets the sound through untouched. */
export const KNEE = 0.6;
/** The most the last step lets out, even if something were far too loud. */
export const CEILING = 0.9;

/**
 * The last step before the speakers, from -1 to 1. Quiet sound passes as it
 * is; anything louder than the knee is bent softly towards the ceiling, so
 * not even the echo of the room can ever reach full scale.
 */
export function bend(x: number): number {
  const size = Math.abs(x);
  if (size <= KNEE) return x;
  const room = CEILING - KNEE;
  return Math.sign(x) * (KNEE + room * Math.tanh((size - KNEE) / room));
}
