import { describe, expect, it } from 'vitest';
import type { EventKind, GardenData, GardenEvent, Island } from '../garden-data.ts';
import { randomFrom } from '../random.ts';
import { bedAt, cellsUntil } from './beds.ts';
import { cellsOf } from './cells.ts';
import { type Place, placeEvents } from './place-events.ts';
import { type PlacedIsland, placeGarden } from './place-garden.ts';
import { placeIslands } from './place-islands.ts';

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
    for (let size = 0; size < 160; size += 1) {
      const before = placeEvents({ ...island, events: island.events.slice(0, size) }).places;
      expect(before.size).toBe(size);
      for (const [id, place] of before) expect(place).toEqual(at(all, id));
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
    expect(moved / total).toBeLessThan(0.06);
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

  it('never touch, with everything on them', () => {
    const placed = placeGarden(garden(islands));
    expect(placed).toHaveLength(islands.length);
    for (const [i, a] of placed.entries()) {
      for (const place of a.places.values()) {
        expect(Math.hypot(place.x, place.z)).toBeLessThan(a.room);
      }
      for (const b of placed.slice(i + 1)) {
        expect(distance(a, b)).toBeGreaterThan(a.room + b.room);
      }
    }
  });

  it('never move when a new one appears', () => {
    const before = sitesOf(islands);
    const newest = { ...grownIsland('newest', 200), date: dateAt(9000) };
    const after = sitesOf([newest, ...islands]);
    expect(after.size).toBe(before.size + 1);
    for (const [id, site] of before) expect(after.get(id)).toEqual(site);
  });

  it('do not depend on the order in the file', () => {
    expect([...sitesOf(islands.toReversed())].sort()).toEqual([...sitesOf(islands)].sort());
  });

  it('only ever move because they have outgrown their own room', () => {
    const last = Math.max(
      ...islands.flatMap(({ events }) => events.map((e) => Date.parse(e.date))),
    );
    let before = new Map<string, PlacedIsland>();
    let grown = 0;
    for (let hour = 0; START + hour * 3_600_000 <= last; hour += 5) {
      const now = islands
        .filter(({ date }) => date <= dateAt(hour))
        .map((island) => ({
          ...island,
          events: island.events.filter(({ date }) => date <= dateAt(hour)),
        }));
      const placed = new Map(placeGarden(garden(now)).map((one) => [one.island.id, one]));
      for (const [id, { x, z, room }] of before) {
        const after = placed.get(id);
        if (after?.room === room) expect([id, after.x, after.z]).toEqual([id, x, z]);
        else grown++;
      }
      before = placed;
    }
    expect(grown).toBeGreaterThan(0);
  });

  it('move no further than they have to', () => {
    const crowd = Array.from({ length: 12 }, (_, i) => ({
      id: `i${i}`,
      date: dateAt(i),
      lastBed: 0,
    }));
    const before = placeIslands(crowd);
    const after = placeIslands([...crowd, { id: 'i11', date: dateAt(99), lastBed: 3 }]);
    const [from, to] = [before.get('i11'), after.get('i11')];
    if (!from || !to) throw new Error('The island is missing.');
    expect(to.room).toBeGreaterThan(from.room);
    expect(distance(from, to)).toBeLessThan(from.room + to.room);
  });

  it('spread where they are when the sea around them is free', () => {
    const growth = (id: string, hour: number, lastBed: number) => ({
      id,
      date: dateAt(hour),
      lastBed,
    });
    const alone = placeIslands([growth('tea', 0, 0), growth('tea', 1, 9)]).get('tea');
    expect(alone).toMatchObject({ x: 0, z: 0 });
    expect(alone?.room).toBeGreaterThan(10);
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
    expect(short(placed?.room ?? 0)).toMatchInlineSnapshot(`7.870883`);
    expect(
      [...(placed?.places ?? [])].map(([id, { x, z }]) => [id, short(x), short(z)]),
    ).toMatchInlineSnapshot(`
      [
        [
          "issue",
          -0.039971,
          -1.988409,
        ],
        [
          "pull",
          -1.080074,
          -1.892481,
        ],
        [
          "release",
          0,
          0,
        ],
        [
          "commit",
          -1.120073,
          -1.454303,
        ],
      ]
    `);
  });
});
