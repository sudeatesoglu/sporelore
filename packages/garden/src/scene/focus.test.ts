import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { ASIDE, Change, shareOf } from './focus.ts';
import type { Mushroom } from './mushrooms/grow.ts';

const mushroom = (eventId: string): Mushroom => ({
  eventId,
  look: 'fly-agaric',
  x: 0,
  y: 0,
  z: 0,
  colour: new Color(),
});
const ISLANDS = new Map([
  ['pull', 'hello'],
  ['commit', 'hello'],
  ['elsewhere', 'world'],
]);
const islandOf = (id: string) => ISLANDS.get(id);

describe('shareOf', () => {
  const family = new Set(['pull']);
  const islands = new Set(['hello']);

  it('shows everything in full when nothing is chosen', () => {
    expect(shareOf(mushroom('commit'), undefined, new Set(), islandOf)).toBe(1);
  });

  it('shows the family in full and other work on its island smaller', () => {
    expect(shareOf(mushroom('pull'), family, islands, islandOf)).toBe(1);
    expect(shareOf(mushroom('commit'), family, islands, islandOf)).toBe(ASIDE);
  });

  it('leaves other islands as they are', () => {
    expect(shareOf(mushroom('elsewhere'), family, islands, islandOf)).toBe(1);
  });
});

describe('Change', () => {
  it('goes smoothly from 0 to 1', () => {
    const change = new Change(false);
    change.begin(1000);
    const steps = [1000, 1100, 1175, 1250, 1350, 2000].map((now) => change.progress(now));
    expect(steps[0]).toBe(0);
    expect(steps.at(-1)).toBe(1);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(change.running(1100)).toBe(true);
    expect(change.running(2000)).toBe(false);
  });

  it('jumps to the end for people who asked for less motion', () => {
    const change = new Change(true);
    change.begin(1000);
    expect(change.progress(1000)).toBe(1);
    expect(change.running(1000)).toBe(false);
  });
});
