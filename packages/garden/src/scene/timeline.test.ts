import { describe, expect, it } from 'vitest';
import { timelineOf } from './timeline.ts';

const DAY = 86_400_000;

describe('timelineOf', () => {
  const dates = [0, 3, 3, 400].map((day) => day * DAY);
  const timeline = timelineOf(dates);

  it('runs from the first piece of work to the last', () => {
    expect(timeline.start).toBe(0);
    expect(timeline.end).toBe(400 * DAY);
    expect(timeline.total).toBe(4);
  });

  it('gives every piece of work the same share of the story', () => {
    expect(timeline.countAt(timeline.momentAt(0))).toBe(0);
    expect(timeline.countAt(timeline.momentAt(0.25))).toBe(1);
    expect(timeline.countAt(timeline.momentAt(0.5))).toBeGreaterThanOrEqual(2);
    // A quiet year is crossed between the last two quarters.
    expect(timeline.momentAt(0.9)).toBeGreaterThan(3 * DAY);
    expect(timeline.countAt(timeline.momentAt(0.9))).toBe(3);
    expect(timeline.countAt(timeline.momentAt(1))).toBe(4);
  });

  it('only moves forward as the share grows', () => {
    let before = Number.NEGATIVE_INFINITY;
    for (let share = 0; share <= 1; share += 0.01) {
      const moment = timeline.momentAt(share);
      expect(moment).toBeGreaterThanOrEqual(before);
      before = moment;
    }
  });

  it('shows exactly what was done by a moment, and nothing later', () => {
    for (const at of [-1, 0, 3 * DAY - 1, 3 * DAY, 399 * DAY, 400 * DAY]) {
      const shown = dates.filter((date) => timeline.grown(date, at)).length;
      expect(shown).toBe(dates.filter((date) => date <= at).length);
      expect(timeline.countAt(at)).toBe(shown);
    }
  });

  it('works for nothing, for one piece of work and for thousands', () => {
    expect(timelineOf([]).momentAt(0.5)).toBe(0);
    const one = timelineOf([5]);
    expect(one.countAt(one.momentAt(1))).toBe(1);
    const many = Array.from({ length: 5000 }, (_, i) => ((i * 7919) % 5000) * DAY);
    const long = timelineOf(many);
    expect(long.countAt(long.momentAt(1))).toBe(5000);
    expect(long.countAt(long.momentAt(0.5))).toBe(2500);
  });
});
