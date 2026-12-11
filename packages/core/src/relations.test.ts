import { describe, expect, it } from 'vitest';
import type { GardenEvent, Island } from './garden-data.ts';
import { familiesOf, threadsOf } from './relations.ts';

const event = (id: string, change: Partial<GardenEvent> = {}): GardenEvent => ({
  id,
  kind: 'commit',
  title: id,
  date: '2026-05-01T00:00:00Z',
  link: 'https://github.com/octocat/hello',
  ...change,
});
const island = (id: string, events: GardenEvent[]): Island => ({
  id,
  name: id,
  date: '2026-01-01T00:00:00Z',
  link: 'https://github.com/octocat/hello',
  events,
});

const GARDEN = [
  island('hello', [
    event('issue', { kind: 'issue', date: '2026-05-01T00:00:00Z' }),
    event('pull', { kind: 'pull-request', date: '2026-05-03T00:00:00Z', solves: ['issue'] }),
    event('commit', { belongsTo: 'pull' }),
    event('review', { kind: 'review', belongsTo: 'pull' }),
    event('alone'),
    event('second fix', { kind: 'pull-request', solves: ['issue'] }),
  ]),
  island('world', [
    event('far', { kind: 'pull-request', date: '2026-04-01T00:00:00Z', solves: ['late'] }),
    event('late', { kind: 'issue', date: '2026-06-01T00:00:00Z' }),
    event('across', { kind: 'pull-request', solves: ['alone'] }),
  ]),
];

describe('familiesOf', () => {
  const families = familiesOf(GARDEN);
  const family = (id: string) => [...(families.get(id) ?? [])].sort();

  it('shows the same family from an issue, its pull request or a commit', () => {
    const expected = ['commit', 'issue', 'pull', 'review', 'second fix'];
    for (const id of expected) expect(family(id)).toEqual(expected);
  });

  it('keeps unrelated work apart', () => {
    expect(family('far')).toEqual(['far', 'late']);
    expect(family('issue')).not.toContain('far');
  });

  it('joins work across islands', () => {
    expect(family('alone')).toEqual(['across', 'alone']);
  });

  it('knows every event, even one without relations', () => {
    const lonely = familiesOf([island('a', [event('only')])]);
    expect([...(lonely.get('only') ?? [])]).toEqual(['only']);
  });

  it('handles long chains', () => {
    const chain = Array.from({ length: 2000 }, (_, i) =>
      event(`e${i}`, i ? { solves: [`e${i - 1}`] } : {}),
    );
    expect(familiesOf([island('a', chain)]).get('e0')?.size).toBe(2000);
  });
});

describe('threadsOf', () => {
  it('draws one thread for every solved event', () => {
    expect(threadsOf(GARDEN).map(({ from, to }) => `${from} → ${to}`)).toEqual([
      'pull → issue',
      'second fix → issue',
      'far → late',
      'across → alone',
    ]);
  });

  it('lets a thread grow only when both of its ends are there', () => {
    const since = (from: string) => threadsOf(GARDEN).find((thread) => thread.from === from)?.since;
    expect(since('pull')).toBe('2026-05-03T00:00:00Z');
    expect(since('far')).toBe('2026-06-01T00:00:00Z');
  });

  it('compares dates as moments, whatever their time zone', () => {
    const [thread] = threadsOf([
      island('a', [
        event('issue', { date: '2026-05-01T10:00:00+05:00' }),
        event('pull', { date: '2026-05-01T06:00:00Z', solves: ['issue'] }),
      ]),
    ]);
    expect(thread?.since).toBe('2026-05-01T06:00:00Z');
  });
});
