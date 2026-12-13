import { type EventKind, randomFrom } from '@sporelore/core';

/**
 * Seconds in one beat. The night is slower, like a music box winding down.
 */
export const beatOf = (night: boolean): number => (night ? 60 / 64 : 60 / 74);
export const barOf = (night: boolean): number => 4 * beatOf(night);

/** The frequency of a MIDI note number; 69 is A above middle C. */
export const frequencyOf = (note: number): number => 440 * 2 ** ((note - 69) / 12);

export type Chord = {
  /** A low, round note under the chord. */
  readonly bass: number;
  /** The notes held above it. */
  readonly notes: readonly number[];
};

/**
 * Four chords in F major that come round again and again, two bars each:
 * home, a little sad, warm, and longing to go home. The old, simple turn of
 * many lullabies and songs.
 */
export const CHORDS: readonly Chord[] = [
  { bass: 41, notes: [53, 57, 60, 64] }, // F major seventh
  { bass: 38, notes: [50, 57, 60, 65] }, // D minor seventh
  { bass: 34, notes: [53, 57, 58, 62] }, // B flat major seventh
  { bass: 36, notes: [52, 55, 57, 60] }, // C sixth
];
/** How many bars each chord is held. */
export const CHORD_BARS = 2;

export const chordAt = (bar: number): Chord => {
  const step = Math.floor(bar / CHORD_BARS);
  return CHORDS[((step % CHORDS.length) + CHORDS.length) % CHORDS.length] ?? (CHORDS[0] as Chord);
};

/** The notes the music box may play: F major pentatonic, lowest first. */
export const MELODY_NOTES = [65, 67, 69, 72, 74, 77, 79, 81];

export type Note = {
  /** When in the bar, in beats from its start. */
  readonly beat: number;
  readonly note: number;
  /** How hard it is struck, from 0 to 1. */
  readonly strength: number;
  /** Left (-1) to right (1): low notes a little left, high ones right. */
  readonly pan: number;
};

/** Eighths in a bar. */
const SLOTS = 8;

/**
 * A short tune that wanders over the pentatonic notes, step by step, one for
 * every phrase of four bars. Hearing it come back is what makes it a tune.
 * Empty places are rests.
 */
function motifOf(phrase: number, night: boolean): readonly number[] {
  const random = randomFrom(`motif ${phrase}`);
  let place = 2 + Math.floor(random() * 3);
  return Array.from({ length: SLOTS }, (_, slot) => {
    place = Math.max(0, Math.min(MELODY_NOTES.length - 1, place + Math.floor(random() * 5) - 2));
    const chance = slot % 2 ? (night ? 0.3 : 0.45) : 0.78;
    return random() < chance ? place : -1;
  });
}

/**
 * The music box in one bar. A phrase plays its tune three times, each time
 * a little different, and then half of it, like taking a breath. Every
 * sixteenth bar is silent. At night it plays an octave lower.
 */
export function melodyFor(bar: number, night = false): readonly Note[] {
  if (bar % 16 === 15) return [];
  const motif = motifOf(Math.floor(bar / 4), night);
  const random = randomFrom(`melody ${bar}`);
  const last = bar % 4 === 3;
  const notes: Note[] = [];
  for (const [slot, place] of motif.entries()) {
    if (place < 0 || (last && slot >= SLOTS / 2)) continue;
    // Now and then a neighbour note, so no two times are the same.
    const index = random() < 0.15 ? Math.min(MELODY_NOTES.length - 1, place + 1) : place;
    const note = (MELODY_NOTES[index] ?? 65) - (night ? 12 : 0);
    notes.push({
      // A hand is never exactly on time.
      beat: slot / 2 + (random() - 0.5) * 0.03,
      note,
      strength: slot % 4 === 0 ? 1 : 0.7,
      pan: (index - 3.5) * 0.12,
    });
  }
  return notes;
}

/** Which note of the chord each kind of work sounds, and how high. */
const KIND_NOTES: Readonly<Record<EventKind, { readonly of: number; readonly up: number }>> = {
  'pull-request': { of: 1, up: 12 },
  issue: { of: 2, up: 12 },
  release: { of: 0, up: 24 },
  review: { of: 3, up: 12 },
  commit: { of: 0, up: 0 },
};

/**
 * The note a new piece of work sounds while the garden grows: a note of the
 * chord that is playing, so it always fits. Commits are the highest and
 * pick one of the chord's notes by their id.
 */
export function noteOfWork(eventId: string, kind: EventKind, bar: number): number {
  const { notes } = chordAt(bar);
  if (kind === 'commit') {
    const pick = Math.floor(randomFrom(`${eventId} note`)() * notes.length);
    return (notes[pick] ?? 60) + 24;
  }
  const { of, up } = KIND_NOTES[kind];
  return (notes[of] ?? 60) + up;
}
