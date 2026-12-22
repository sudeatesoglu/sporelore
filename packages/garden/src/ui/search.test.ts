import type { GardenEvent, Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { sampleGarden } from '../budget/sample-garden.ts';
import { indexOf, plain, search } from './search.ts';

const COLLECTED = '2026-06-01T03:00:00Z';
const event = (id: string, change: Partial<GardenEvent> = {}): GardenEvent => ({
  id,
  kind: 'commit',
  title: id,
  date: '2026-05-01T00:00:00Z',
  link: 'https://github.com/octocat/tea',
  ...change,
});
const ISLANDS: Island[] = [
  {
    id: 'tea',
    name: 'çay-bell',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/tea',
    events: [
      event('issue', {
        kind: 'issue',
        title: 'The bell rings twice',
        link: 'https://github.com/octocat/tea/issues/12',
        labels: ['bug'],
        progress: { state: 'open' },
        date: '2026-05-30T00:00:00Z',
      }),
      event('pull', {
        kind: 'pull-request',
        title: 'Ring once, fixes 120 rings',
        link: 'https://github.com/octocat/tea/pull/13',
        progress: { state: 'done', on: '2026-05-02T00:00:00Z' },
      }),
      event('commit', { title: 'Polish the bell' }),
    ],
  },
  {
    id: 'kettle',
    name: 'Kettle',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/kettle',
    events: [event('release', { kind: 'release', title: 'v1', date: '2026-04-01T00:00:00Z' })],
  },
];
const entries = indexOf(ISLANDS);
const find = (typed: string, filters = {}) => search(entries, ISLANDS, typed, filters, COLLECTED);
const ids = (typed: string, filters = {}) =>
  find(typed, filters)?.work.map(({ event }) => event.id);

describe('plain', () => {
  it('takes away capitals and accents, the Turkish dotless i too', () => {
    expect(plain('Çay IŞIK Morel')).toBe('cay isik morel');
    expect(plain('ılık')).toBe('ilik');
  });
});

describe('search', () => {
  it('searches nothing without words or filters', () => {
    expect(find('')).toBeUndefined();
    expect(find('   ')).toBeUndefined();
  });

  it('finds work by words in its title, newest first, every word counting', () => {
    expect(ids('rings')).toEqual(['issue', 'pull']);
    expect(ids('RINGS twice')).toEqual(['issue']);
    expect(ids('rings nowhere')).toEqual([]);
  });

  it('finds work by its repository, kind, label and species', () => {
    expect(ids('cay')).toEqual(['issue', 'pull', 'commit']);
    expect(ids('release')).toEqual(['release']);
    expect(ids('bug')).toEqual(['issue']);
    const [first] = entries;
    const species = first?.text.split('\n')[2] ?? '';
    expect(species).not.toBe('');
    expect(ids(species)).toContain('issue');
  });

  it('finds a number with or without #, and only a number with #', () => {
    expect(ids('#12')).toEqual(['issue']);
    expect(ids('12')).toEqual(['issue', 'pull']);
    expect(ids('#120')).toEqual([]);
    expect(ids('#')).toEqual([]);
  });

  it('names the islands that fit, only when asked by words', () => {
    expect(find('kettle')?.islands.map(({ id }) => id)).toEqual(['kettle']);
    expect(find('cay')?.islands.map(({ id }) => id)).toEqual(['tea']);
    expect(find('kettle', { recent: true })?.islands).toEqual([]);
  });

  it('keeps what is still open', () => {
    expect(ids('', { open: true })).toEqual(['issue']);
    expect(ids('ring', { open: true })).toEqual(['issue']);
  });

  it('keeps the last seven days before the garden was collected', () => {
    expect(ids('', { recent: true })).toEqual(['issue']);
    expect(ids('', { recent: true, open: true })).toEqual(['issue']);
  });

  it('answers while typing in a garden of 5,000 pieces of work', () => {
    const garden = sampleGarden(5000);
    const many = indexOf(garden.islands);
    expect(many).toHaveLength(5000);
    const typed = 'fix the bell'.split('').map((_, i, all) => all.slice(0, i + 1).join(''));
    const start = performance.now();
    for (const word of typed) search(many, garden.islands, word, {}, garden.collectedAt);
    const each = (performance.now() - start) / typed.length;
    // A key pressed should feel answered at once: well within one picture.
    expect(each).toBeLessThan(16);
  });
});
