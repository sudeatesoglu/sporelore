import { describe, expect, it } from 'vitest';
import { timelineOf } from './timeline.ts';

const DAY = 86_400_000;

describe('timelineOf', () => {
  const dates = [0, 3, 3, 10].map((day) => day * DAY);
  const timeline = timelineOf(dates);

  it('runs from the first piece of work until the last one has grown', () => {
    expect(timeline.start).toBe(0);
    expect(timeline.end).toBeGreaterThan(10 * DAY);
    expect(timeline.total).toBe(4);
  });

  it('shows exactly what was done by a moment, and nothing later', () => {
    for (const at of [-1, 0, 3 * DAY - 1, 3 * DAY, 9.9 * DAY, 10 * DAY, timeline.end]) {
      const shown = dates.filter((date) => timeline.growth(date, at) > 0).length;
      expect(shown).toBe(dates.filter((date) => date <= at).length);
      expect(timeline.countAt(at)).toBe(shown);
    }
  });

  it('grows things from small to full size', () => {
    const early = timeline.growth(0, 1);
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(0.5);
    expect(timeline.growth(0, 2 * DAY)).toBe(1);
    expect(timeline.growth(10 * DAY, timeline.end)).toBe(1);
  });

  it('lets things appear at once when motion is reduced', () => {
    expect(timelineOf(dates, true).growth(0, 1)).toBe(1);
  });

  it('works for a single piece of work and for thousands', () => {
    const one = timelineOf([5]);
    expect(one.growth(5, one.end)).toBe(1);
    const many = Array.from({ length: 5000 }, (_, i) => ((i * 7919) % 5000) * DAY);
    const long = timelineOf(many);
    expect(long.countAt(long.end)).toBe(5000);
    expect(long.countAt(2500 * DAY)).toBe(2501);
  });
});
