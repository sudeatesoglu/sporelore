import { describe, expect, it } from 'vitest';
import type { EventKind, GardenData, GardenEvent, Island } from '../garden-data.ts';
import { randomFrom } from '../random.ts';
import { bedAt, cellsUntil } from './beds.ts';
import { cellsOf } from './cells.ts';
import { type Place, placeEvents } from './place-events.ts';
import { placeGarden } from './place-garden.ts';
import { placeIslands, WATER } from './place-islands.ts';

// These are property tests: instead of a few examples, each rule is checked on
// many made-up gardens. The gardens are random but the same in every run.

const LINK = 'https://example.com';
const START = Date.parse('2026-01-01T00:00:00Z');
const dateAt = (hour: number) =>
  `${new Date(START + hour * 3_600_000).toISOString().slice(0, 19)}Z`;

const eventAt = (
  hour: number,
  id: string,
  kind: EventKind = 'issue',
  more: Partial<GardenEvent> = {},
): GardenEvent => ({ id, kind, title: id, date: dateAt(hour), link: LINK, ...more });

const islandWith = (id: string, events: readonly GardenEvent[], hour = 0): Island => ({
  id,
  name: id,
  date: dateAt(hour),
  link: LINK,
  events,
});

/** An island that grows like a real one: issues, pull requests, parts, some releases. */
function grownIsland(seed: string, size: number): Island {
  const random = randomFrom(seed);
  const events: GardenEvent[] = [];
  const ids: Record<'issue' | 'pull-request', string[]> = { issue: [], 'pull-request': [] };
  const oneOf = (list: string[]) => list[Math.floor(random() * list.length)];
  for (let i = 0; i < size; i++) {
    const id = `${seed}-${i}`;
    const draw = random();
    const issue = oneOf(ids.issue);
    const pull = oneOf(ids['pull-request']);
    if (draw < 0.3) {
      events.push(eventAt(i, id, 'issue'));
      ids.issue.push(id);
    } else if (draw < 0.6) {
      const more = issue !== undefined && random() < 0.8 ? { solves: [issue] } : {};
      events.push(eventAt(i, id, 'pull-request', more));
      ids['pull-request'].push(id);
    } else if (draw < 0.63) {
      events.push(eventAt(i, id, 'release'));
    } else {
      const more = pull !== undefined && random() < 0.7 ? { belongsTo: pull } : {};
      events.push(eventAt(i, id, random() < 0.85 ? 'commit' : 'review', more));
    }
  }
  return islandWith(seed, events);
}

const seeds = Array.from({ length: 12 }, (_, i) => `island-${i}`);
const distance = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (places: ReadonlyMap<string, Place>, id: string): Place => {
  const place = places.get(id);
  if (!place) throw new Error(`${id} has no place`);
  return place;
};

describe('the ground', () => {
  it('only adds cells at the coast when it grows', () => {
    const large = cellsOf('tea', 3000);
    for (const count of [1, 10, 100, 1000]) {
      const small = cellsOf('tea', count);
      expect(small.length).toBeGreaterThanOrEqual(count);
      expect(large.slice(0, small.length)).toEqual(small);
    }
  });

  it('has another coast on every island', () => {
    expect(cellsOf('tea', 200)).not.toEqual(cellsOf('cup', 200));
  });

  it('is divided into beds that follow each other', () => {
    expect(bedAt(0)).toBe(0);
    for (let taken = 1; taken < 3000; taken++) {
      expect(bedAt(taken) - bedAt(taken - 1)).toBeLessThanOrEqual(1);
      expect(cellsUntil(bedAt(taken))).toBeGreaterThan(taken);
    }
  });
});

describe('mushrooms', () => {
  it.each(seeds)('never move when something new happens on %s', (seed) => {
    const island = grownIsland(seed, 160);
    const all = placeEvents(island).places;
    for (let size = 0; size < 160; size += 3) {
      const before = placeEvents({ ...island, events: island.events.slice(0, size) }).places;
      expect(before.size).toBe(size);
      const moved = [...before].filter(([id, place]) => distance(place, at(all, id)) > 0);
      expect(moved).toEqual([]);
    }
  });

  it('mostly stay when a commit from the past arrives late', () => {
    let moved = 0;
    let total = 0;
    for (const seed of seeds) {
      const island = grownIsland(seed, 300);
      const before = placeEvents(island).places;
      for (const hour of [5.5, 50.5, 150.5, 250.5]) {
        const late = eventAt(hour, `late-${hour}`, 'commit');
        const after = placeEvents({ ...island, events: [...island.events, late] }).places;
        for (const [id, place] of before) {
          total++;
          if (distance(place, at(after, id)) > 0) moved++;
        }
      }
    }
    // Measured on 120 islands: 6.5 % on average, between 5 and 7.5 for a dozen.
    // Filling the next free cell instead would move about a third.
    expect(moved / total).toBeLessThan(0.08);
  });

  it('do not depend on the order in the file', () => {
    const island = grownIsland('tea', 200);
    const random = randomFrom('shuffle');
    const shuffled = island.events
      .map((event) => ({ event, key: random() }))
      .sort((a, b) => a.key - b.key)
      .map(({ event }) => event);
    expect(shuffled).not.toEqual(island.events);
    const { places } = placeEvents({ ...island, events: shuffled });
    for (const [id, place] of placeEvents(island).places) expect(at(places, id)).toEqual(place);
  });

  it.each(seeds)('have room of their own on %s', (seed) => {
    const island = grownIsland(seed, 250);
    const { places } = placeEvents(island);
    const whole = island.events.filter(({ belongsTo }) => belongsTo === undefined);
    for (const [i, a] of whole.entries()) {
      for (const b of whole.slice(i + 1)) {
        // One cell apart, less what both can sway. A stump keeps one cell more.
        const stump = a.kind === 'release' || b.kind === 'release' ? 1 : 0;
        expect(distance(at(places, a.id), at(places, b.id))).toBeGreaterThan(0.65 + stump);
      }
    }
  });

  it('find room even when there is nothing but releases', () => {
    const releases = Array.from({ length: 300 }, (_, i) => eventAt(i, `v${i}`, 'release'));
    expect(placeEvents(islandWith('tea', releases)).places.size).toBe(300);
  });

  it('grow close to the issue they solve', () => {
    const near: number[] = [];
    for (const seed of seeds) {
      const island = grownIsland(seed, 300);
      const { places } = placeEvents(island);
      for (const { id, solves } of island.events) {
        if (solves?.[0]) near.push(distance(at(places, id), at(places, solves[0])));
      }
    }
    near.sort((a, b) => a - b);
    expect(near[Math.floor(near.length / 2)]).toBeLessThan(2);
  });
});

describe('the land', () => {
  const landAfter = (size: number) => {
    const island = grownIsland('tea', 600);
    return placeEvents({ ...island, events: island.events.slice(0, size) }).land;
  };

  it('grows with the number of mushrooms', () => {
    const sizes = [0, 25, 50, 100, 200, 400, 600];
    const areas = sizes.map((size) => landAfter(size).length);
    for (const [i, area] of areas.entries()) {
      if (i > 0) expect(area).toBeGreaterThan(areas[i - 1] ?? 0);
    }
    expect((areas.at(-1) ?? 0) / (areas.at(-3) ?? 1)).toBeGreaterThan(2);
  });

  it('only ever grows, in small steps', () => {
    let before = landAfter(60);
    for (let size = 61; size <= 200; size++) {
      const land = landAfter(size);
      expect(land.slice(0, before.length)).toEqual(before);
      // A stump can reach into the next bed, so a step is two beds at most.
      expect(land.length / before.length).toBeLessThan(1.75);
      before = land;
    }
  });

  it.each(seeds)('carries everything on %s', (seed) => {
    const { land, places } = placeEvents(grownIsland(seed, 250));
    const cells = new Set(land.map(({ x, z }) => `${x},${z}`));
    for (const { x, z } of places.values()) {
      expect(cells).toContain(`${Math.round(x) + 0},${Math.round(z) + 0}`);
    }
  });

  it.each(seeds)('is in one piece on %s', (seed) => {
    const { land } = placeEvents(grownIsland(seed, 250));
    const left = new Set(land.map(({ x, z }) => `${x},${z}`));
    const reached = [{ x: 0, z: 0 }];
    for (const { x, z } of reached) {
      for (const [dx, dz] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (left.delete(`${x + dx},${z + dz}`)) reached.push({ x: x + dx, z: z + dz });
      }
    }
    expect([...left]).toEqual([]);
  });
});

describe('parts of a pull request', () => {
  const pull = eventAt(10, 'pull', 'pull-request');
  const review = eventAt(12, 'review', 'review', { belongsTo: 'pull' });
  const commits = Array.from({ length: 5 }, (_, i) =>
    eventAt(i, `commit-${i}`, 'commit', { belongsTo: 'pull' }),
  );
  const place = (events: GardenEvent[]) => placeEvents(islandWith('tea', events)).places;

  it('stand at its foot, apart from each other', () => {
    const places = place([pull, review, ...commits]);
    const parts = [review, ...commits].map(({ id }) => at(places, id));
    for (const [i, part] of parts.entries()) {
      expect(distance(part, at(places, 'pull'))).toBeLessThan(0.7);
      for (const other of parts.slice(i + 1)) expect(distance(part, other)).toBeGreaterThan(0.15);
    }
  });

  it('leave the review in its place when the commits arrive with the merge', () => {
    expect(at(place([pull, review, ...commits]), 'review')).toEqual(
      at(place([pull, review]), 'review'),
    );
  });

  it('do not take ground away from others', () => {
    const issue = eventAt(20, 'issue');
    expect(at(place([pull, ...commits, issue]), 'issue')).toEqual(
      at(place([pull, issue]), 'issue'),
    );
  });
});

describe('islands', () => {
  const random = randomFrom('sea');
  const islands = Array.from({ length: 14 }, (_, i) => ({
    ...grownIsland(`sea-${i}`, Math.ceil(random() ** 3 * 500)),
    date: dateAt(i * 100),
  }));
  const garden = (list: readonly Island[]): GardenData => ({
    version: 1,
    collectedAt: dateAt(9999),
    owner: { name: 'Octo', link: LINK },
    islands: list,
  });
  const sitesOf = (list: readonly Island[]) =>
    new Map(placeGarden(garden(list)).map(({ island, x, z }) => [island.id, { x, z }]));

  it('have the same stretch of water between neighbours', () => {
    const placed = placeGarden(garden(islands));
    expect(placed).toHaveLength(islands.length);
    for (const a of placed) {
      const gaps = placed
        .filter((b) => b !== a)
        .map((b) => distance(a, b) - a.radius - b.radius)
        .sort((one, other) => one - other);
      // Two neighbours each, and nobody closer.
      expect(gaps[0]).toBeGreaterThan(WATER - 0.01);
      expect(gaps[1]).toBeLessThan(WATER + 0.5);
    }
  });

  it('never move when a new one appears', () => {
    const before = sitesOf(islands);
    const newest = islandWith('newest', [], 9000);
    const after = sitesOf([newest, ...islands]);
    expect(after.size).toBe(before.size + 1);
    for (const [id, site] of before) expect(after.get(id)).toEqual(site);
  });

  it('do not depend on the order in the file', () => {
    const sites = sitesOf(islands.toReversed());
    for (const [id, site] of sitesOf(islands)) expect(at(sites, id)).toEqual(site);
  });

  it('make room when a neighbour grows', () => {
    const growth = (id: string, hour: number, radius: number) => ({
      id,
      date: dateAt(hour),
      radius,
    });
    const start = [growth('large', 0, 10), growth('small', 1, 2)];
    const before = placeIslands(start);
    const after = placeIslands([...start, growth('large', 2, 15)]);
    const gap = (sites: typeof before) => {
      const [large, small] = [sites.get('large'), sites.get('small')];
      if (!large || !small) throw new Error('An island is missing.');
      return distance(large, small) - large.radius - small.radius;
    };
    expect(gap(before)).toBeCloseTo(WATER, 2);
    expect(gap(after)).toBeCloseTo(WATER, 2);
    const moved = (id: string) => {
      const [from, to] = [before.get(id), after.get(id)];
      return from && to ? distance(from, to) : Number.NaN;
    };
    expect(moved('small')).toBeGreaterThan(moved('large') * 10);
  });

  it('drift instead of jumping', () => {
    const last = Math.max(
      ...islands.flatMap(({ events }) => events.map((e) => Date.parse(e.date))),
    );
    let before = new Map<string, Place>();
    const moves: number[] = [];
    for (let hour = 0; START + hour * 3_600_000 <= last; hour += 20) {
      const now = sitesOf(
        islands
          .filter(({ date }) => date <= dateAt(hour))
          .map((island) => ({
            ...island,
            events: island.events.filter(({ date }) => date <= dateAt(hour)),
          })),
      );
      for (const [id, site] of before) moves.push(distance(site, at(now, id)));
      before = now;
    }
    moves.sort((a, b) => a - b);
    expect(moves[Math.floor(moves.length / 2)]).toBeLessThan(0.5);
    expect(moves[Math.floor(moves.length * 0.95)]).toBeLessThan(3);
  });

  it('bring along the work from before they began', () => {
    const early = grownIsland('early', 200);
    const { history } = placeEvents({ ...early, date: dateAt(500) });
    expect(new Set(history.map(({ date }) => date))).toEqual(new Set([dateAt(500)]));
  });
});

describe('placeGarden', () => {
  it('never changes, because people know their garden', () => {
    const island = islandWith('tea', [
      eventAt(1, 'issue'),
      eventAt(2, 'pull', 'pull-request', { solves: ['issue'] }),
      eventAt(3, 'commit', 'commit', { belongsTo: 'pull' }),
      eventAt(4, 'release', 'release'),
    ]);
    const [placed] = placeGarden({
      version: 1,
      collectedAt: dateAt(5),
      owner: { name: 'Octo', link: LINK },
      islands: [island],
    });
    const short = (n: number) => Number(n.toFixed(6));
    expect(short(placed?.radius ?? 0)).toMatchInlineSnapshot(`5.147815`);
    expect(
      [...(placed?.places ?? [])].map(([id, { x, z }]) => [id, short(x), short(z)]),
    ).toMatchInlineSnapshot(`
      [
        [
          "issue",
          -0.039971,
          1.011591,
        ],
        [
          "pull",
          -1.080074,
          1.107519,
        ],
        [
          "release",
          1,
          -1,
        ],
        [
          "commit",
          -1.120073,
          1.545697,
        ],
      ]
    `);
  });
});
