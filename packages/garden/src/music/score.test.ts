import { describe, expect, it } from 'vitest';
import {
  barOf,
  CHORDS,
  chordAt,
  frequencyOf,
  MELODY_NOTES,
  melodyFor,
  noteOfWork,
} from './score.ts';

/** Pitch classes of F major: F G A B flat C D E. */
const F_MAJOR = new Set([5, 7, 9, 10, 0, 2, 4]);
const PENTATONIC = new Set([5, 7, 9, 0, 2]);
const KINDS = ['pull-request', 'issue', 'release', 'review', 'commit'] as const;

describe('the score', () => {
  it('tunes A to 440 hertz', () => {
    expect(frequencyOf(69)).toBe(440);
    expect(frequencyOf(81)).toBe(880);
  });

  it('stays in F major and comes round every eight bars, two bars a chord', () => {
    for (const { bass, notes } of CHORDS) {
      for (const note of [bass, ...notes]) expect(F_MAJOR.has(note % 12)).toBe(true);
    }
    expect(chordAt(1)).toBe(chordAt(0));
    expect(chordAt(2)).not.toBe(chordAt(0));
    expect(chordAt(8)).toBe(chordAt(0));
    expect(chordAt(-1)).toBe(chordAt(7));
    expect(barOf(true)).toBeGreaterThan(barOf(false));
  });

  it('plays pentatonic notes inside each bar, and rests every sixteenth', () => {
    for (const night of [false, true]) {
      for (let bar = 0; bar < 64; bar++) {
        const notes = melodyFor(bar, night);
        if (bar % 16 === 15) {
          expect(notes).toEqual([]);
          continue;
        }
        for (const { beat, note, strength, pan } of notes) {
          expect(beat).toBeGreaterThan(-0.05);
          expect(beat).toBeLessThan(4);
          expect(PENTATONIC.has(note % 12)).toBe(true);
          expect(strength).toBeGreaterThan(0);
          expect(strength).toBeLessThanOrEqual(1);
          expect(Math.abs(pan)).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(melodyFor(5)).toEqual(melodyFor(5));
  });

  it('plays a tune that comes back within a phrase, and ends it with a breath', () => {
    const placesOf = (bar: number) => melodyFor(bar).map(({ beat }) => Math.round(beat * 2));
    // The same places in the bar, three times; then only the first half.
    expect(placesOf(1)).toEqual(placesOf(0));
    expect(placesOf(2)).toEqual(placesOf(0));
    for (const place of placesOf(3)) expect(place).toBeLessThan(4);
  });

  it('plays an octave lower at night', () => {
    const lower = new Set(MELODY_NOTES.map((note) => note - 12));
    for (let bar = 0; bar < 15; bar++) {
      for (const { note } of melodyFor(bar, true)) expect(lower.has(note)).toBe(true);
    }
  });

  it('lets every piece of work sound a note of the chord that is playing', () => {
    for (let bar = 0; bar < 8; bar++) {
      const chord = new Set(chordAt(bar).notes.map((note) => note % 12));
      for (const kind of KINDS) {
        for (const id of ['a', 'b', 'c', 'd']) {
          expect(chord.has(noteOfWork(id, kind, bar) % 12)).toBe(true);
        }
      }
    }
  });
});
