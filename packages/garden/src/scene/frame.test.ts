import { OrthographicCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { type Disc, frameOf } from './frame.ts';

const TOWARDS = new Vector3(1, 0.82, 1).normalize();
const ISLANDS: Disc[] = [
  { x: 0, y: 0.4, z: 0, radius: 12 },
  { x: 30, y: -0.7, z: -8, radius: 4 },
  { x: -9, y: 0.1, z: 25, radius: 7 },
];

/** Where points of the garden land in the picture: -1 and 1 are its borders. */
function seen(islands: readonly Disc[], aspect: number): Vector3[] {
  const { target, halfHeight } = frameOf(islands, TOWARDS, aspect);
  const wide = halfHeight * aspect;
  const camera = new OrthographicCamera(-wide, wide, halfHeight, -halfHeight, 0.1, 1000);
  camera.position.copy(target).addScaledVector(TOWARDS, 300);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return islands.flatMap(({ x, y, z, radius }) =>
    Array.from({ length: 36 }, (_, i) => (i / 36) * 2 * Math.PI).flatMap((angle) =>
      [-2, 0, 1.5].map((height) =>
        new Vector3(x + Math.cos(angle) * radius, y + height, z + Math.sin(angle) * radius).project(
          camera,
        ),
      ),
    ),
  );
}

describe('frameOf', () => {
  it.each([
    ['a wide window', 21 / 9],
    ['a square', 1],
    ['a phone', 390 / 844],
    ['a very narrow column', 0.2],
  ])('shows the whole garden in %s', (_, aspect) => {
    for (const { x, y } of seen(ISLANDS, aspect)) {
      expect(Math.abs(x)).toBeLessThan(1);
      expect(Math.abs(y)).toBeLessThan(1);
    }
  });

  it('fills the window in one direction', () => {
    for (const aspect of [0.4, 1, 2.5]) {
      const points = seen(ISLANDS, aspect);
      const reach = Math.max(...points.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));
      expect(reach).toBeGreaterThan(0.85);
    }
  });

  it('looks at a point on the ground, so that the garden turns in place', () => {
    const { target } = frameOf(ISLANDS, TOWARDS, 1.6);
    expect(target.y).toBeCloseTo(0);
  });

  it('does not blow up a tiny garden', () => {
    expect(
      frameOf([{ x: 0, y: 0, z: 0, radius: 1 }], TOWARDS, 1).halfHeight,
    ).toBeGreaterThanOrEqual(5);
  });

  it('has a picture for a garden without islands', () => {
    const { target, halfHeight } = frameOf([], TOWARDS, 1);
    expect(target.length()).toBe(0);
    expect(halfHeight).toBeGreaterThan(0);
  });
});
