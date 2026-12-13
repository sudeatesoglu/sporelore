import { describe, expect, it } from 'vitest';
import { Voices } from './voices.ts';

describe('Voices', () => {
  it('gives out as many voices as there are, and frees them when they end', () => {
    const voices = new Voices(2);
    expect(voices.take(0, 1)).toBe(true);
    expect(voices.take(0.5, 1.5)).toBe(true);
    expect(voices.take(0.8, 2)).toBe(false);
    expect(voices.take(1, 2)).toBe(true);
    expect(voices.ringing(1.2)).toBe(2);
  });

  it('counts a note placed before others that are already waiting', () => {
    const voices = new Voices(2);
    expect(voices.take(0, 1)).toBe(true);
    expect(voices.take(2, 3)).toBe(true);
    // Rings from 0.5 into 2, where it would meet the second one and a third.
    expect(voices.take(1.5, 2.5)).toBe(true);
    expect(voices.take(0.5, 2.2)).toBe(false);
    expect(voices.take(0.5, 0.9)).toBe(true);
  });
});
