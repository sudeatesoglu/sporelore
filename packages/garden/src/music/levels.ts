/**
 * How loud everything may be, in one place. Each sound has a number of voices
 * it may use at once; a note that finds no free voice is left out. The
 * loudest moment is every voice at its peak together, and that must stay
 * below full scale, so the sound never clips. A test checks it.
 */
export const LEVELS = {
  /** A struck tine: the note and two quiet overtones. */
  box: { voices: 4, gain: 0.07, partials: [1, 0.3, 0.12] },
  /**
   * The notes of the chord, held. While one chord fades out the next fades
   * in, so twice the five notes can sound at once.
   */
  pad: { voices: 10, gain: 0.02, partials: [1] },
  /** A bird by day or a cricket at night. */
  nature: { voices: 2, gain: 0.02, partials: [1] },
  /** A note for each piece of work while the timeline plays. */
  growth: { voices: 6, gain: 0.045, partials: [1, 0.25] },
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
