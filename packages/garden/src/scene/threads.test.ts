import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createThreads } from './threads.ts';

const PLACES = new Map([
  ['pull', { x: 0, y: 0, z: 0 }],
  ['issue', { x: 2, y: 0, z: 1 }],
  ['other pull', { x: 4, y: 0, z: 4 }],
  ['other issue', { x: 5, y: 0, z: 4 }],
  ['far', { x: 30, y: 0.7, z: -10 }],
]);
const thread = (from: string, to: string) => ({ from, to, since: '2026-05-01T00:00:00Z' });

describe('createThreads', () => {
  it('draws all threads as one mesh', () => {
    const { mesh } = createThreads(
      [thread('pull', 'issue'), thread('other pull', 'other issue')],
      PLACES,
    );
    expect(mesh?.geometry.getAttribute('aLit')).toBeDefined();
  });

  it('draws nothing when nothing is joined', () => {
    expect(createThreads([], PLACES).mesh).toBeUndefined();
  });

  it('leaves out a thread to a place it does not know', () => {
    expect(createThreads([thread('pull', 'nowhere')], PLACES).mesh).toBeUndefined();
  });

  it('lights only the threads of the chosen family', () => {
    const threads = createThreads(
      [thread('pull', 'issue'), thread('other pull', 'other issue')],
      PLACES,
    );
    threads.light(new Set(['issue', 'pull']));
    const lit = [...(threads.mesh?.geometry.getAttribute('aLit').array ?? [])];
    // Longer threads have more corners, so the share is counted from one alone.
    const alone = createThreads([thread('pull', 'issue')], PLACES).mesh?.geometry;
    const corners = alone?.getAttribute('position').count ?? 0;
    expect(lit.slice(0, corners).every((value) => value === 1)).toBe(true);
    expect(lit.slice(corners).every((value) => value === 0)).toBe(true);
    expect(lit.length).toBeGreaterThan(corners);

    threads.light(undefined);
    expect([...(threads.mesh?.geometry.getAttribute('aLit').array ?? [])]).not.toContain(1);
  });

  it('stays on the ground on an island and arches over the water between islands', () => {
    const highest = (to: string) => {
      const { mesh } = createThreads([thread('pull', to)], PLACES);
      return new Box3().setFromBufferAttribute(mesh?.geometry.getAttribute('position') as never).max
        .y;
    };
    expect(highest('issue')).toBeLessThan(0.15);
    expect(highest('far')).toBeGreaterThan(5);
  });
});
