import { Box3, Color, Matrix4, Quaternion, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { drawn, everywhere } from '../sight.fixture.ts';
import type { Surface } from '../skin.ts';
import { skinUniforms } from '../skin.ts';
import type { Look } from './look.ts';
import { LOOKS, type LookId } from './looks.ts';
import { createMushrooms } from './mushrooms.ts';

const looks = Object.entries(LOOKS) as [LookId, Look][];

describe.each(looks)('%s', (id, look) => {
  const parts = look.build(1);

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
    for (const { surface } of looks.flatMap(([, look]) => look.build(1))) {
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
        skinUniforms(),
      ).group.children.length;
    expect(grow(100)).toBe(grow(1));
  });
});

describe('a bed of mushrooms', () => {
  const two = [
    { eventId: 'left', look: 'fly-agaric' as const, x: 0, y: 0, z: 0, colour: new Color() },
    { eventId: 'right', look: 'penny-bun' as const, x: 3, y: 0, z: 0, colour: new Color() },
  ];
  const fromAbove = (x: number) => new Raycaster(new Vector3(x, 10, 0), new Vector3(0, -1, 0));

  it('finds the mushroom under a ray, and nothing on empty ground', () => {
    const bed = createMushrooms(two, skinUniforms());
    expect(bed.pick(fromAbove(0))?.eventId).toBe('left');
    expect(bed.pick(fromAbove(3))?.eventId).toBe('right');
    expect(bed.pick(fromAbove(1.5))).toBeUndefined();
  });

  it('shrinks mushrooms towards their foot', () => {
    const bed = createMushrooms(two, skinUniforms());
    bed.resize(({ eventId }) => (eventId === 'left' ? 0.4 : 1));
    bed.show(everywhere(), 0);
    const scale = new Vector3();
    const [cap] = drawn(bed.group);
    cap?.getMatrixAt(0, new Matrix4()).decompose(new Vector3(), new Quaternion(), scale);
    expect(scale.y).toBeCloseTo(0.4);
    // The column for picking shrinks with it.
    const ray = new Raycaster(new Vector3(-5, 0.6, 0), new Vector3(1, 0, 0));
    expect(bed.pick(ray)?.eventId).toBe('right');
  });
});
