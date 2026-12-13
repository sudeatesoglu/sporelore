import { type GardenEvent, placeGarden } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { birthsOf } from './births.ts';

const day = (n: number) => `2026-03-${String(n).padStart(2, '0')}T00:00:00Z`;
const events: GardenEvent[] = Array.from({ length: 24 }, (_, i) => ({
  id: `e${i}`,
  kind: i === 20 ? 'release' : 'commit',
  title: `e${i}`,
  date: day(1 + i),
  link: 'https://github.com/octocat/hello',
}));
const [placed] = placeGarden({
  version: 1,
  collectedAt: '2026-06-01T00:00:00Z',
  owner: { name: 'Octo', link: 'https://github.com/octocat' },
  islands: [
    { id: 'hello', name: 'hello', date: day(1), link: 'https://github.com/octocat/hello', events },
  ],
});

describe('birthsOf', () => {
  if (!placed) throw new Error('no island');
  const births = birthsOf(placed);

  it('gives every cell a moment within the island story', () => {
    expect(births).toHaveLength(placed.land.length);
    for (const at of births) {
      expect(at).toBeGreaterThanOrEqual(Date.parse(day(1)));
      expect(at).toBeLessThanOrEqual(Date.parse(day(24)));
    }
  });

  it('grows the island from its middle outwards', () => {
    const half = Math.floor(births.length / 2);
    const inner = births.slice(0, half).filter((at) => at <= Date.parse(day(6))).length;
    const outer = births.slice(half).filter((at) => at <= Date.parse(day(6))).length;
    expect(inner).toBeGreaterThan(outer);
  });

  it('has the ground ready before anything grows on it', () => {
    const cells = new Map(placed.land.map(({ x, z }, i) => [`${x},${z}`, i]));
    for (const { id, date } of events) {
      const place = placed.places.get(id);
      if (!place) continue;
      const cell = cells.get(`${Math.round(place.x)},${Math.round(place.z)}`);
      if (cell === undefined) continue;
      expect(births[cell]).toBeLessThanOrEqual(Date.parse(date));
    }
  });

  it('has ground from the start for an island without work', () => {
    const [bare] = placeGarden({
      version: 1,
      collectedAt: '2026-06-01T00:00:00Z',
      owner: { name: 'Octo', link: 'https://github.com/octocat' },
      islands: [
        {
          id: 'bare',
          name: 'bare',
          date: day(1),
          link: 'https://github.com/octocat/bare',
          events: [],
        },
      ],
    });
    if (bare) for (const at of birthsOf(bare)) expect(at).toBe(0);
  });
});
