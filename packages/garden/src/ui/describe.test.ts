import type { GardenEvent, Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { day, describeEvent, describeIsland, OPEN_NAMED } from './describe.ts';

const event = (id: string, change: Partial<GardenEvent> = {}): GardenEvent => ({
  id,
  kind: 'commit',
  title: `Title of ${id}`,
  date: '2026-05-01T09:30:00Z',
  link: `https://github.com/octocat/hello/${id}`,
  ...change,
});
const ISLANDS: Island[] = [
  {
    id: 'hello',
    name: 'hello',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/hello',
    events: [
      event('issue', {
        kind: 'issue',
        title: 'fix: the bell rings twice',
        progress: { state: 'done', on: '2026-05-03T00:00:00Z' },
      }),
      event('pull', {
        kind: 'pull-request',
        title: 'fix: ring once',
        size: 1234,
        solves: ['issue'],
        progress: { state: 'done', on: '2026-05-03T00:00:00Z' },
      }),
      event('commit 1', { belongsTo: 'pull' }),
      event('commit 2', { belongsTo: 'pull' }),
      event('review', { kind: 'review', belongsTo: 'pull' }),
      event('open', { kind: 'issue', progress: { state: 'open' } }),
      event('dropped', {
        kind: 'pull-request',
        progress: { state: 'dropped', on: '2026-06-01T00:00:00Z' },
      }),
      event('odd link', { link: 'javascript:alert(1)' }),
      event('one line', { size: 1 }),
    ],
  },
];

describe('describeEvent', () => {
  it('says what a pull request is and what it did', () => {
    const details = describeEvent('pull', ISLANDS);
    expect(details?.title).toBe('fix: ring once');
    expect(details?.species.name).toBe('Penny bun');
    expect(details?.kind).toBe('Pull request');
    expect(details?.facts).toEqual([
      { label: 'Island', value: 'hello' },
      { label: 'Date', value: '1 May 2026' },
      { label: 'Changed', value: '1,234 lines' },
      { label: 'State', value: 'Done on 3 May 2026' },
      { label: 'Includes', value: '2 commits, 1 review' },
    ]);
    expect(details?.related).toEqual([
      { label: 'Solves', events: [{ id: 'issue', title: 'fix: the bell rings twice' }] },
    ]);
    expect(details?.link).toEqual({
      text: 'Open on github.com',
      href: 'https://github.com/octocat/hello/pull',
    });
  });

  it('leads from an issue to what solved it, and from a commit to its whole', () => {
    expect(describeEvent('issue', ISLANDS)?.related).toEqual([
      { label: 'Solved by', events: [{ id: 'pull', title: 'fix: ring once' }] },
    ]);
    expect(describeEvent('commit 1', ISLANDS)?.related).toEqual([
      { label: 'Part of', events: [{ id: 'pull', title: 'fix: ring once' }] },
    ]);
  });

  it('tells open work from work that was given up', () => {
    expect(describeEvent('open', ISLANDS)?.facts).toContainEqual({
      label: 'State',
      value: 'Still open',
    });
    expect(describeEvent('dropped', ISLANDS)?.facts).toContainEqual({
      label: 'State',
      value: 'Given up on 1 June 2026',
    });
  });

  it('counts one line as one line', () => {
    expect(describeEvent('one line', ISLANDS)?.facts).toContainEqual({
      label: 'Changed',
      value: '1 line',
    });
  });

  it('offers no link that is not a web address', () => {
    expect(describeEvent('odd link', ISLANDS)?.link).toBeUndefined();
  });

  it('knows nothing about an event that is not in the garden', () => {
    expect(describeEvent('missing', ISLANDS)).toBeUndefined();
  });
});

describe('day', () => {
  it('gives the same day everywhere on Earth', () => {
    expect(day('2026-05-01T23:30:00Z')).toBe('1 May 2026');
  });
});

describe('describeIsland', () => {
  const hello = ISLANDS[0] as Island;

  it('tells what the island is and what grew on it', () => {
    const details = describeIsland({
      ...hello,
      about: 'Rings when the tea is ready',
      website: 'https://tea.example',
      language: 'TypeScript',
      events: [...hello.events, event('latest', { date: '2026-07-04T00:00:00Z' })],
    });
    expect(details.name).toBe('hello');
    expect(details.about).toBe('Rings when the tea is ready');
    expect(details.facts).toEqual([
      { label: 'Language', value: 'TypeScript' },
      { label: 'Began', value: '1 January 2026' },
      { label: 'Last work', value: '4 July 2026' },
      { label: 'Commits', value: '5' },
      { label: 'Pull requests', value: '2' },
      { label: 'Reviews', value: '1' },
      { label: 'Issues', value: '2' },
    ]);
    expect(details.open).toEqual([{ id: 'open', title: 'Title of open' }]);
    expect(details.openTotal).toBe(1);
    expect(details.links).toEqual([
      { text: 'Open on github.com', href: 'https://github.com/octocat/hello' },
      { text: 'Website', href: 'https://tea.example' },
    ]);
  });

  it('names the newest open work and counts the rest', () => {
    const many = Array.from({ length: OPEN_NAMED + 3 }, (_, i) =>
      event(`open ${i}`, {
        kind: 'issue',
        date: `2026-05-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
        progress: { state: 'open' },
      }),
    );
    const details = describeIsland({ ...hello, events: many });
    expect(details.open).toHaveLength(OPEN_NAMED);
    expect(details.open[0]?.id).toBe(`open ${OPEN_NAMED + 2}`);
    expect(details.openTotal).toBe(OPEN_NAMED + 3);
  });

  it('leaves out what it does not know, and unsafe links', () => {
    const details = describeIsland({
      ...hello,
      link: 'javascript:alert(1)',
      website: 'javascript:alert(2)',
      events: [],
    });
    expect(details).not.toHaveProperty('about');
    expect(details.facts).toEqual([{ label: 'Began', value: '1 January 2026' }]);
    expect(details.open).toEqual([]);
    expect(details.links).toEqual([]);
  });

  it('says when only the newest work is shown', () => {
    expect(describeIsland({ ...hello, partial: true }).facts).toContainEqual({
      label: 'Shown',
      value: 'The newest work only',
    });
  });
});
