import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EVENT_KINDS, type EventKind, type GardenEvent } from '../garden-data.ts';
import { chooseSpecies, speciesOf } from './choose.ts';
import { SPECIES, type Species } from './table.ts';
import { type Work, workOf } from './work.ts';

const eventWith = (more: Partial<GardenEvent>): GardenEvent => ({
  id: 'event',
  kind: 'pull-request',
  title: 'Something',
  date: '2026-05-01T09:30:00Z',
  link: 'https://example.com',
  ...more,
});

const many = (more: Partial<GardenEvent>, count = 4000): GardenEvent[] =>
  Array.from({ length: count }, (_, i) => eventWith({ ...more, id: `github:1:pull:${i}` }));

const growing = (events: readonly GardenEvent[]): string[] =>
  [...new Set(events.map((event) => speciesOf(event).id))].sort();

describe('workOf', () => {
  it.each<[string, Work | undefined]>([
    ['fix: ring once', 'fix'],
    ['feat(core): add a bell', 'feature'],
    ['feat(core)!: add another bell', 'feature'],
    ['Docs: explain the bell', 'docs'],
    ['perf: ring faster', 'performance'],
    ['Fix the bell', undefined],
    ['Note: the bell is loud', undefined],
    ['fixing: the bell', undefined],
    ['https://example.com is down', undefined],
    ['', undefined],
  ])('reads the title "%s"', (title, work) => {
    expect(workOf(eventWith({ title }))).toBe(work);
  });

  it.each<[string[], Work | undefined]>([
    [['bug'], 'fix'],
    [['Enhancement'], 'feature'],
    [['type: bug'], 'fix'],
    [['kind/feature'], 'feature'],
    [['feature-request'], 'feature'],
    [['ui', 'documentation'], 'docs'],
    [['documentation', 'bug'], 'fix'],
    [['bug', 'documentation'], 'fix'],
    [['good first issue'], undefined],
    [[], undefined],
  ])('reads the labels %j', (labels, work) => {
    expect(workOf(eventWith({ labels }))).toBe(work);
  });

  it('trusts the title more than the labels', () => {
    expect(workOf(eventWith({ title: 'docs: name the bug', labels: ['bug'] }))).toBe('docs');
    expect(workOf(eventWith({ title: 'wip: name the bug', labels: ['bug'] }))).toBe('fix');
  });
});

describe('speciesOf', () => {
  it.each<[EventKind, string, string[]]>([
    ['pull-request', 'feat: a', ['caesars-mushroom', 'fly-agaric', 'panther-cap']],
    ['pull-request', 'fix: a', ['penny-bun']],
    ['pull-request', 'docs: a', ['parasol']],
    ['issue', 'fix: a', ['saffron-milk-cap']],
    ['commit', 'fix: a', ['sulphur-tuft']],
    ['review', 'fix: a', ['glowing-bonnet']],
    ['release', 'v1.0.0', ['turkey-tail']],
  ])('grows for a %s called "%s" only what stands for it', (kind, title, ids) => {
    expect(growing(many({ kind, title }))).toEqual(ids);
  });

  it('is a surprise when nobody said what the work was', () => {
    expect(growing(many({ kind: 'pull-request' }))).toHaveLength(8);
    expect(growing(many({ kind: 'commit' }))).toHaveLength(4);
  });

  it('never calls an issue a bug when nobody else did', () => {
    expect(growing(many({ kind: 'issue' }))).not.toContain('saffron-milk-cap');
  });

  it('does not change with a new title about the same work', () => {
    for (const { id } of many({}, 200)) {
      const before = speciesOf(eventWith({ id, title: 'feat: a bell' }));
      expect(speciesOf(eventWith({ id, title: 'feat: a louder bell' }))).toBe(before);
    }
  });

  it('chooses as often as the shares say', () => {
    const counts = new Map<string, number>();
    for (const event of many({ title: 'feat: a' })) {
      const { id } = speciesOf(event);
      counts.set(id, (counts.get(id) ?? 0) + 1 / 4000);
    }
    expect(counts.get('fly-agaric')).toBeCloseTo(0.5, 1);
    expect(counts.get('caesars-mushroom')).toBeCloseTo(0.25, 1);
    expect(counts.get('panther-cap')).toBeCloseTo(0.25, 1);
  });
});

describe('a new species', () => {
  const newcomer: Species = {
    id: 'deaths-trumpet',
    name: 'Horn of plenty',
    latin: 'Craterellus cornucopioides',
    kind: 'pull-request',
    work: ['feature'],
    wild: true,
    note: 'Dark, hollow and delicious.',
  };

  it('takes some events for itself and leaves every other mushroom as it was', () => {
    for (const title of ['feat: a', 'something']) {
      const events = many({ title });
      const changed = events.filter((event) => {
        const after = chooseSpecies(event, [newcomer, ...SPECIES]);
        if (after !== newcomer) expect(after).toBe(speciesOf(event));
        return after === newcomer;
      });
      expect(changed.length).toBeGreaterThan(100);
      expect(changed.length).toBeLessThan(events.length / 4);
    }
  });
});

describe('the table', () => {
  it('has something for every kind of event', () => {
    for (const kind of EVENT_KINDS) {
      expect(SPECIES.some((species) => species.kind === kind && species.wild)).toBe(true);
    }
  });

  it('uses every id once', () => {
    expect(new Set(SPECIES.map(({ id }) => id)).size).toBe(SPECIES.length);
  });

  it('is the same in the documentation', () => {
    const page = readFileSync(new URL('../../../../docs/species.md', import.meta.url), 'utf8');
    const rows = page.split('\n').filter((line) => /^\| (?!Species)/.test(line));
    expect(rows).toEqual(
      SPECIES.map(
        ({ name, latin, kind, work, wild, note }) =>
          `| ${name} | *${latin}* | ${kind} | ${work.join(', ') || 'any'} | ${wild ? 'yes' : 'no'} | ${note} |`,
      ),
    );
  });
});
