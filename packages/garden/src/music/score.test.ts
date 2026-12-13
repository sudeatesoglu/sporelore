import { describe, expect, it } from 'vitest';
import { BAR, CHORDS, chordAt, frequencyOf, melodyFor, noteOfWork } from './score.ts';

/** Pitch classes of D major: D E F# G A B C#. */
const D_MAJOR = new Set([2, 4, 6, 7, 9, 11, 1]);
const PENTATONIC = new Set([2, 4, 6, 9, 11]);
const KINDS = ['pull-request', 'issue', 'release', 'review', 'commit'] as const;

describe('the score', () => {
  it('tunes A to 440 hertz', () => {
    expect(frequencyOf(69)).toBe(440);
    expect(frequencyOf(81)).toBe(880);
  });

  it('stays in D major and comes round every four bars', () => {
    for (const chord of CHORDS) {
      for (const note of chord) expect(D_MAJOR.has(note % 12)).toBe(true);
    }
    expect(chordAt(4)).toBe(chordAt(0));
    expect(chordAt(-1)).toBe(chordAt(3));
  });

  it('plays two to four pentatonic notes inside each bar, and rests every eighth', () => {
    for (let bar = 0; bar < 64; bar++) {
      const notes = melodyFor(bar);
      if (bar % 8 === 7) {
        expect(notes).toEqual([]);
        continue;
      }
      expect(notes.length).toBeGreaterThanOrEqual(2);
      expect(notes.length).toBeLessThanOrEqual(4);
      for (const { beat, note, strength } of notes) {
        expect(beat).toBeGreaterThanOrEqual(0);
        expect(beat).toBeLessThan(4);
        expect(PENTATONIC.has(note % 12)).toBe(true);
        expect(strength).toBeGreaterThan(0);
        expect(strength).toBeLessThanOrEqual(1);
      }
      expect(new Set(notes.map(({ beat }) => beat)).size).toBe(notes.length);
    }
    expect(melodyFor(5)).toEqual(melodyFor(5));
    expect(BAR).toBeGreaterThan(3);
  });

  it('lets every piece of work sound a note of the chord that is playing', () => {
    for (let bar = 0; bar < 4; bar++) {
      const chord = new Set(chordAt(bar).map((note) => note % 12));
      for (const kind of KINDS) {
        for (const id of ['a', 'b', 'c', 'd']) {
          expect(chord.has(noteOfWork(id, kind, bar) % 12)).toBe(true);
        }
      }
    }
  });
});
