import { describe, expect, it } from 'vitest';
import { CLOSE, cuts, levelFor, MIDDLE, shadowLevelFor } from './detail.ts';

describe('levels of detail', () => {
  it('draws closer levels for larger pictures of the garden', () => {
    expect(levelFor(CLOSE)).toBe(0);
    expect(levelFor(CLOSE - 1)).toBe(1);
    expect(levelFor(MIDDLE)).toBe(1);
    expect(levelFor(MIDDLE - 1)).toBe(2);
    expect(levelFor(0.5)).toBe(2);
  });

  it('cuts shapes more coarsely, but never below the least', () => {
    expect(cuts(40, 1)).toBe(40);
    expect(cuts(40, 0.3)).toBe(12);
    expect(cuts(8, 0.12)).toBe(3);
    expect(cuts(8, 0.12, 5)).toBe(5);
  });

  it('takes simpler shadows for a large garden', () => {
    expect(shadowLevelFor(20)).toBe(1);
    expect(shadowLevelFor(200)).toBe(2);
  });
});
