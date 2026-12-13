import type { Island } from '@sporelore/core';
import { describe, expect, it } from 'vitest';
import { grownBetween } from './grown.ts';

const ISLANDS = [
  {
    id: 'hello',
    name: 'hello',
    date: '2026-01-01T00:00:00Z',
    link: 'https://github.com/octocat/hello',
    events: ['2026-03-03', '2026-03-01', '2026-03-02'].map((day, i) => ({
      id: `e${i}`,
      kind: 'commit' as const,
      title: 'x',
      date: `${day}T00:00:00Z`,
      link: 'https://github.com/octocat/hello',
    })),
  },
] satisfies Island[];
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);

describe('grownBetween', () => {
  const between = grownBetween(ISLANDS);

  it('finds what grew after one moment and by the next, oldest first', () => {
    expect(between(at('2026-02-01'), at('2026-03-02')).map(({ id }) => id)).toEqual(['e1', 'e2']);
    expect(between(at('2026-03-02'), at('2026-04-01')).map(({ id }) => id)).toEqual(['e0']);
  });

  it('finds nothing when time stands still or goes back', () => {
    expect(between(at('2026-03-03'), at('2026-03-03'))).toEqual([]);
    expect(between(at('2026-04-01'), at('2026-01-01'))).toEqual([]);
  });
});
