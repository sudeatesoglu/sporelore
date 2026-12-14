import { describe, expect, it } from 'vitest';
import { Springs } from './springs.ts';

const settle = (springs: Springs, goal: number, calm = false) => {
  const seen: number[] = [];
  for (let frame = 0; frame < 120; frame++) {
    const moving = springs.step(() => goal, 1 / 60, calm);
    seen.push(springs.values[0] ?? 0);
    if (!moving) break;
  }
  return seen;
};

describe('Springs', () => {
  it('pops up a little past its goal and settles there', () => {
    const seen = settle(new Springs(1, 0), 1);
    expect(Math.max(...seen)).toBeGreaterThan(1);
    expect(seen.at(-1)).toBe(1);
    expect(seen.length).toBeLessThan(60);
  });

  it('never shrinks below nothing', () => {
    const seen = settle(new Springs(1, 1), 0);
    expect(Math.min(...seen)).toBe(0);
    expect(seen.at(-1)).toBe(0);
  });

  it('jumps at once when motion is reduced', () => {
    const springs = new Springs(1, 0);
    expect(springs.step(() => 1, 1 / 60, true)).toBe(false);
    expect(springs.values[0]).toBe(1);
  });

  it('is not thrown off by a long pause between pictures', () => {
    const springs = new Springs(1, 0);
    springs.step(() => 1, 5, false);
    expect(springs.values[0]).toBeLessThan(1.5);
  });
});
