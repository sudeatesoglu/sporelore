import { describe, expect, it } from 'vitest';
import { hash, randomFrom } from './random.ts';

const take = (seed: string, count: number): number[] => {
  const next = randomFrom(seed);
  return Array.from({ length: count }, () => next());
};

describe('hash', () => {
  it('matches the published FNV-1a values', () => {
    expect(hash('')).toBe(0x811c9dc5);
    expect(hash('a')).toBe(0xe40c292c);
    expect(hash('foobar')).toBe(0xbf9cf968);
  });
});

describe('randomFrom', () => {
  it('repeats the same numbers for the same seed', () => {
    expect(take('spore', 50)).toEqual(take('spore', 50));
  });

  it('gives different numbers for different seeds', () => {
    expect(take('issue-1', 5)).not.toEqual(take('issue-2', 5));
  });

  it('stays in range and spreads evenly', () => {
    const numbers = take('even', 10_000);
    const tenths = Array.from({ length: 10 }, () => 0);
    for (const n of numbers) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const tenth = Math.floor(n * 10);
      tenths[tenth] = (tenths[tenth] ?? 0) + 1;
    }
    for (const count of tenths) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it('never changes, because every garden depends on it', () => {
    expect(take('sporelore', 3)).toMatchInlineSnapshot(`
      [
        0.25838470249436796,
        0.558371917810291,
        0.110399218974635,
      ]
    `);
  });
});
