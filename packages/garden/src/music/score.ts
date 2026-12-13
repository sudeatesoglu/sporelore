import { type EventKind, randomFrom } from '@sporelore/core';

/** Seconds in one beat: slow, like a music box winding down. */
export const BEAT = 60 / 66;
export const BAR = 4 * BEAT;

/** The frequency of a MIDI note number; 69 is A above middle C. */
export const frequencyOf = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/**
 * Four warm chords in D major that come round again and again. Each is a low
 * root and four notes above it, as MIDI numbers.
 */
export const CHORDS: readonly (readonly number[])[] = [
  [38, 57, 61, 64, 66], // D major with C sharp and E: Dmaj9
  [35, 54, 57, 62, 66], // B minor seventh
  [31, 50, 54, 59, 62], // G major seventh
  [33, 52, 57, 61, 64], // A major, open
];

/** The notes the music box may play: D major pentatonic, two octaves up. */
const MELODY_NOTES = [74, 76, 78, 81, 83, 86, 88, 90];

export const chordAt = (bar: number): readonly number[] =>
  CHORDS[((bar % CHORDS.length) + CHORDS.length) % CHORDS.length] ?? [];

export type Note = {
  /** When in the bar, in beats from its start. */
  readonly beat: number;
  readonly note: number;
  /** How hard it is struck, from 0 to 1. */
  readonly strength: number;
};

/** Places in a bar where the music box may play, strong ones first. */
const PLACES = [0, 2, 1, 3, 1.5, 3.5];

/**
 * The music box in one bar. Every bar has its own few notes, chosen by its
 * number, and every eighth bar rests. Strong beats prefer notes of the chord.
 */
export function melodyFor(bar: number): readonly Note[] {
  if (bar % 8 === 7) return [];
  const random = randomFrom(`melody ${bar}`);
  const count = 2 + Math.floor(random() * 3);
  const chord = new Set(chordAt(bar).map((note) => note % 12));
  const places = PLACES.slice(0, 4)
    .concat(PLACES.slice(4).filter(() => random() < 0.4))
    .sort(() => random() - 0.5)
    .slice(0, count)
    .sort((a, b) => a - b);
  return places.map((beat) => {
    const strong = Number.isInteger(beat) && beat % 2 === 0;
    const choices = strong ? MELODY_NOTES.filter((note) => chord.has(note % 12)) : MELODY_NOTES;
    const note = choices[Math.floor(random() * choices.length)] ?? 74;
    return { beat, note, strength: strong ? 0.9 : 0.55 + random() * 0.25 };
  });
}

/** Which note of the chord each kind of work sounds, and how high. */
const KIND_NOTES: Readonly<Record<EventKind, { readonly of: number; readonly up: number }>> = {
  'pull-request': { of: 1, up: 12 },
  issue: { of: 2, up: 12 },
  release: { of: 3, up: 24 },
  review: { of: 4, up: 12 },
  commit: { of: 0, up: 0 },
};

/**
 * The note a new piece of work sounds while the garden grows: a note of the
 * chord that is playing, so it always fits. Commits are the highest and
 * pick one of the chord's notes by their id.
 */
export function noteOfWork(eventId: string, kind: EventKind, bar: number): number {
  const chord = chordAt(bar);
  if (kind === 'commit') {
    const tones = chord.slice(1);
    const pick = Math.floor(randomFrom(`${eventId} note`)() * tones.length);
    return (tones[pick] ?? 62) + 24;
  }
  const { of, up } = KIND_NOTES[kind];
  return (chord[of] ?? 62) + up;
}
