import type { GardenEvent, Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { day, describeEvent } from './describe.ts';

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
