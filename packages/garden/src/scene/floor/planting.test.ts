import { type GardenEvent, type Island, placeGarden } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { mossiness, plantIsland } from './planting.ts';

const NOW = '2026-06-01T00:00:00Z';
const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString();

const event = (n: number, kind: GardenEvent['kind'] = 'commit'): GardenEvent => ({
  id: `event-${n}`,
  kind,
  title: `Event ${n}`,
  date: day(n),
  link: 'https://github.com/octocat/hello',
});

function place(events: GardenEvent[], date = day(0)) {
  const island: Island = {
    id: 'island',
    name: 'hello',
    date,
    link: 'https://github.com/octocat/hello',
    events,
  };
  const [placed] = placeGarden({
    version: 1,
    collectedAt: NOW,
    owner: { name: 'Octo', link: 'https://github.com/octocat' },
    islands: [island],
  });
  if (!placed) throw new Error('The island is missing.');
  return placed;
}
const events = (count: number) => Array.from({ length: count }, (_, n) => event(n));
const cellOf = ({ x, z }: { x: number; z: number }) => `${Math.round(x)},${Math.round(z)}`;

describe('mossiness', () => {
  it('rises from a fresh island to one that was quiet for a year', () => {
    const after = (date: string) => mossiness(place([{ ...event(0), date }]), NOW);
    expect(after('2026-05-30T00:00:00Z')).toBe(0);
    expect(after('2025-12-01T00:00:00Z')).toBeGreaterThan(0.2);
    expect(after('2025-12-01T00:00:00Z')).toBeLessThan(0.8);
    expect(after('2020-01-01T00:00:00Z')).toBe(1);
  });

  it('counts from the last event, whatever the order in the file', () => {
    const old = { ...event(0), date: '2020-01-01T00:00:00Z' };
    const fresh = { ...event(1), date: '2026-05-31T00:00:00Z' };
    expect(mossiness(place([fresh, old], old.date), NOW)).toBe(0);
  });

  it('counts from the day an empty island was made', () => {
    expect(mossiness(place([], '2020-01-01T00:00:00Z'), NOW)).toBe(1);
    expect(mossiness(place([], '2026-05-31T00:00:00Z'), NOW)).toBe(0);
  });
});

describe('plantIsland', () => {
  it('lays one tile on every cell of the land', () => {
    const placed = place(events(60));
    const { tiles } = plantIsland(placed, NOW);
    expect(tiles.map(({ x, z }) => [x - placed.x, z - placed.z])).toEqual(
      placed.land.map(({ x, z }) => [x, z]),
    );
  });

  it('grows the same floor every time', () => {
    const placed = place(events(60));
    expect(plantIsland(placed, NOW)).toEqual(plantIsland(placed, NOW));
  });

  it('keeps ferns and stones away from mushrooms, and off all nine cells of a release', () => {
    const placed = place([...events(80), event(80, 'release')]);
    const taken = new Set([...placed.places.values()].map(cellOf));
    const release = placed.places.get('event-80');
    if (!release) throw new Error('The release is missing.');
    for (const dx of [-1, 0, 1]) {
      for (const dz of [-1, 0, 1]) taken.add(cellOf({ x: release.x + dx, z: release.z + dz }));
    }
    const large = plantIsland(placed, NOW).plants.filter(
      ({ kind }) => kind === 'fern' || kind === 'stone',
    );
    expect(large.length).toBeGreaterThan(5);
    for (const { x, z } of large) {
      expect(taken).not.toContain(cellOf({ x: x - placed.x, z: z - placed.z }));
    }
  });

  it('leaves the grass where it is when the island grows', () => {
    const grass = (count: number) => {
      const placed = place(events(count));
      const { plants } = plantIsland(placed, NOW);
      return new Set(
        plants
          .filter(({ kind }) => kind === 'grass')
          .map(({ x, z }) => `${(x - placed.x).toFixed(6)},${(z - placed.z).toFixed(6)}`),
      );
    };
    const before = grass(60);
    const after = grass(61);
    const stayed = [...before].filter((tuft) => after.has(tuft));
    expect(stayed.length / before.size).toBeGreaterThan(0.9);
  });

  it('lets more ferns grow on a quiet island', () => {
    const ferns = (collectedAt: string) =>
      plantIsland(place(events(150)), collectedAt).plants.filter(({ kind }) => kind === 'fern')
        .length;
    expect(ferns('2029-01-01T00:00:00Z')).toBeGreaterThan(ferns(NOW) * 1.3);
  });
});
