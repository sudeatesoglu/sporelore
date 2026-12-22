import type { GardenEvent, Island } from '@sporelore/core';
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { ASIDE, OTHER_KIND } from './focus.ts';
import { GardenState } from './garden-state.ts';
import type { Mushroom } from './mushrooms/grow.ts';

const event = (id: string, date: string, change: Partial<GardenEvent> = {}): GardenEvent => ({
  id,
  kind: 'commit',
  title: id,
  date,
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
const WORK = [
  island('first', [
    event('issue', '2026-03-01T00:00:00Z', { kind: 'issue' }),
    event('pull', '2026-03-05T00:00:00Z', { kind: 'pull-request', solves: ['issue'] }),
    event('alone', '2026-03-02T00:00:00Z'),
  ]),
  island('second', [event('late', '2026-06-01T00:00:00Z')]),
];
const BIRTHS = [Date.parse('2026-03-01T00:00:00Z'), Date.parse('2026-05-01T00:00:00Z')];
const mushroom = (eventId: string): Mushroom => ({
  eventId,
  look: 'fly-agaric',
  x: 0,
  y: 0,
  z: 0,
  colour: new Color(),
});

describe('GardenState', () => {
  it('chooses a piece of work with its family, and lets go', () => {
    const state = new GardenState(WORK, BIRTHS);
    expect(state.choose('pull')).toEqual({ chosen: true, family: true });
    expect([...(state.family ?? [])].sort()).toEqual(['issue', 'pull']);
    expect(state.choose('pull')).toEqual({ chosen: false, family: false });
    expect(state.choose('issue')).toEqual({ chosen: true, family: false });
    expect(state.choose(undefined)).toEqual({ chosen: true, family: true });
    expect(state.family).toBeUndefined();
    expect(state.choose('missing')).toEqual({ chosen: false, family: false });
  });

  it('lets other work on the family islands step back', () => {
    const state = new GardenState(WORK, BIRTHS);
    state.choose('pull');
    expect(state.goalOf(mushroom('pull'))).toBe(1);
    expect(state.goalOf(mushroom('alone'))).toBe(ASIDE);
    expect(state.goalOf(mushroom('late'))).toBe(1);
  });

  it('lets one kind stand out everywhere', () => {
    const state = new GardenState(WORK, BIRTHS);
    expect(state.highlight('commit')).toBe(true);
    expect(state.highlight('commit')).toBe(false);
    expect(state.goalOf(mushroom('late'))).toBe(1);
    expect(state.goalOf(mushroom('pull'))).toBe(OTHER_KIND);
  });

  it('lets the work a search found stand out, together with a kind', () => {
    const state = new GardenState(WORK, BIRTHS);
    const found = new Set(['late', 'pull']);
    expect(state.light(found)).toBe(true);
    expect(state.light(found)).toBe(false);
    expect(state.goalOf(mushroom('late'))).toBe(1);
    expect(state.goalOf(mushroom('alone'))).toBe(OTHER_KIND);
    state.highlight('commit');
    expect(state.goalOf(mushroom('late'))).toBe(1);
    expect(state.goalOf(mushroom('pull'))).toBe(OTHER_KIND);
    expect(state.light(undefined)).toBe(true);
    state.highlight(undefined);
    expect(state.goalOf(mushroom('alone'))).toBe(1);
  });

  it('shows only what was done by a moment, ground included', () => {
    const state = new GardenState(WORK, BIRTHS);
    expect(state.growthOf('late')).toBe(1);
    expect(state.showUntil(Date.parse('2026-04-01T00:00:00Z'))).toBe(true);
    expect(state.showUntil(Date.parse('2026-04-01T00:00:00Z'))).toBe(false);
    expect(state.growthOf('pull')).toBe(1);
    expect(state.growthOf('late')).toBe(0);
    expect(state.islandGrowth(0)).toBe(1);
    expect(state.islandGrowth(1)).toBe(0);
    expect(state.canChoose('late')).toBe(false);
    expect(state.choose('late')).toEqual({ chosen: false, family: false });
    expect(state.cellGrowth(0)).toBe(1);
    expect(state.cellGrowth(1)).toBe(0);
    state.showUntil(undefined);
    expect(state.islandGrowth(1)).toBe(1);
    expect(state.cellGrowth(1)).toBe(1);
    expect(state.until).toBeUndefined();
  });

  it('knows who was chosen', () => {
    const state = new GardenState(WORK, BIRTHS);
    state.choose('alone');
    expect(state.chosen).toBe('alone');
  });
});
