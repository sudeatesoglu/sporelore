import { type GardenEvent, speciesOf } from '@sporelore/core';
import type { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { growMushroom } from './grow.ts';

const PLACE = { x: 3, y: 0.5, z: -2 };
const event = (change: Partial<GardenEvent> = {}): GardenEvent => ({
  id: 'event-1',
  kind: 'issue',
  title: 'fix: ring once',
  date: '2026-05-01T00:00:00Z',
  link: 'https://github.com/octocat/hello',
  ...change,
});
const on = '2026-05-02T00:00:00Z';
const saturation = (colour: Color) => colour.getHSL({ h: 0, s: 0, l: 0 }).s;

describe('growMushroom', () => {
  it('grows the same mushroom every time', () => {
    expect(growMushroom(event(), PLACE)).toEqual(growMushroom(event(), PLACE));
  });

  it('opens a button into its species when the work is done', () => {
    const open = event({ progress: { state: 'open' } });
    const done = event({ progress: { state: 'done', on } });
    const before = growMushroom(open, PLACE);
    const after = growMushroom(done, PLACE);
    expect(before.look).toBe('button');
    expect(after.look).toBe(speciesOf(done).id);
    // It is the same mushroom: nothing else about it changes.
    expect(before.colour).toEqual(after.colour);
    expect([before.x, before.z, before.turn]).toEqual([after.x, after.z, after.turn]);
  });

  it('dries out work that was given up', () => {
    const done = growMushroom(event({ progress: { state: 'done', on } }), PLACE);
    const dropped = growMushroom(event({ progress: { state: 'dropped', on } }), PLACE);
    expect(dropped.look).toBe(done.look);
    expect(saturation(dropped.colour)).toBeLessThan(saturation(done.colour) / 2);
  });

  it('gives a larger change a larger mushroom, but never one that covers the island', () => {
    const sizes = [0, 10, 1000, 1_000_000].map(
      (size) => growMushroom(event({ kind: 'pull-request', size }), PLACE).size ?? 1,
    );
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(new Set(sizes).size).toBe(sizes.length);
    expect(Math.max(...sizes)).toBeLessThan(2);
  });

  it('keeps commits small at the foot of their pull request', () => {
    const alone = growMushroom(event({ kind: 'commit' }), PLACE);
    const part = growMushroom(event({ kind: 'commit', belongsTo: 'event-0' }), PLACE);
    expect(part.size).toBeLessThan(alone.size ?? 0);
  });

  it('lets an old stump stand upright', () => {
    expect(growMushroom(event({ kind: 'release' }), PLACE).tilt).toBeUndefined();
  });
});
