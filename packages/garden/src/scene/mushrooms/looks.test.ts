import { Box3, Color } from 'three';
import { describe, expect, it } from 'vitest';
import type { Surface } from '../skin.ts';
import type { Look } from './look.ts';
import { LOOKS, type LookId } from './looks.ts';
import { createMushrooms } from './mushrooms.ts';

const looks = Object.entries(LOOKS) as [LookId, Look][];

describe.each(looks)('%s', (id, look) => {
  const parts = look.build();

  it('has usable numbers for every corner', () => {
    for (const { shape } of parts) {
      const corners = shape.getAttribute('position').count;
      for (const name of ['position', 'normal', 'aPart']) {
        const values = shape.getAttribute(name);
        expect(values.count).toBe(corners);
        expect([...values.array].every(Number.isFinite)).toBe(true);
      }
    }
  });

  it('stands on the ground and stays in its place', () => {
    const box = new Box3();
    for (const { shape } of parts) {
      shape.computeBoundingBox();
      if (shape.boundingBox) box.union(shape.boundingBox);
    }
    expect(box.min.y).toBeGreaterThan(-0.15);
    expect(box.min.y).toBeLessThan(0.1);
    expect(box.max.y).toBeLessThan(1.6);
    // A release has three by three cells, everything else has one.
    const room = id === 'turkey-tail' ? 1.5 : 0.65;
    for (const side of [box.min.x, box.max.x, box.min.z, box.max.z]) {
      expect(Math.abs(side)).toBeLessThan(room);
    }
  });

  it('shows the colour of the single mushroom somewhere', () => {
    expect(parts.some(({ colour }) => colour === undefined)).toBe(true);
  });
});

describe('the looks together', () => {
  it('use each name for one surface only', () => {
    const known = new Map<string, Surface>();
    for (const { surface } of looks.flatMap(([, look]) => look.build())) {
      expect(surface).toEqual(known.get(surface.name) ?? surface);
      known.set(surface.name, surface);
    }
  });

  it('need no more draw calls for a hundred mushrooms than for one', () => {
    const grow = (count: number) =>
      createMushrooms(
        Array.from({ length: count }, (_, x) => ({
          eventId: `event-${x}`,
          look: 'fly-agaric' as const,
          x,
          y: 0,
          z: 0,
          colour: new Color('red'),
        })),
        { uPixel: { value: 0.02 } },
      ).children.length;
    expect(grow(100)).toBe(grow(1));
  });
});
