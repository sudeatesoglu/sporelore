import { placeGarden } from '@sporelore/core';
import { InstancedMesh, Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { skinUniforms } from '../skin.ts';
import { createFloor } from './floor.ts';
import { fernShape, grassShape, leafShape, mossShape, soilShape, stoneShape } from './shapes.ts';

const islands = (count: number) =>
  placeGarden({
    version: 1,
    collectedAt: '2026-06-01T00:00:00Z',
    owner: { name: 'Octo', link: 'https://github.com/octocat' },
    islands: Array.from({ length: count }, (_, i) => ({
      id: `island-${i}`,
      name: `island ${i}`,
      date: `2026-01-0${i + 1}T00:00:00Z`,
      link: 'https://github.com/octocat/hello',
      events: [],
    })),
  });

describe('createFloor', () => {
  it('needs as many draw calls for five islands as for one', () => {
    const floor = (count: number) =>
      createFloor(islands(count), '2026-06-01T00:00:00Z', skinUniforms()).group;
    expect(floor(5).children).toHaveLength(floor(1).children.length);
    expect(floor(5).children.length).toBeLessThanOrEqual(6);
  });

  it('draws a tile for every cell', () => {
    const placed = islands(3);
    const [moss] = createFloor(placed, '2026-06-01T00:00:00Z', skinUniforms()).group.children;
    expect((moss as InstancedMesh).count).toBe(
      placed.reduce((sum, { land }) => sum + land.length, 0),
    );
    expect(moss).toBeInstanceOf(InstancedMesh);
  });

  it('grows the ground of each island on its own', () => {
    const floor = createFloor(islands(2), '2026-06-01T00:00:00Z', skinUniforms());
    floor.grow((island) => (island === 0 ? 1 : 0));
    const moss = floor.group.children[0] as InstancedMesh;
    const sizes = Array.from({ length: moss.count }, (_, i) => {
      const matrix = new Matrix4();
      moss.getMatrixAt(i, matrix);
      return matrix.getMaxScaleOnAxis();
    });
    expect(sizes.some((size) => size > 0.5)).toBe(true);
    expect(sizes.some((size) => size < 0.01)).toBe(true);
  });
});

describe('the shapes of the floor', () => {
  it.each([
    ['moss', mossShape],
    ['soil', soilShape],
    ['grass', grassShape],
    ['fern', fernShape],
    ['leaf', leafShape],
    ['stone', stoneShape],
  ])('%s has usable numbers for every corner', (_, build) => {
    const shape = build();
    const corners = shape.getAttribute('position').count;
    for (const name of ['position', 'normal', 'aPart']) {
      const values = shape.getAttribute(name);
      expect(values.count).toBe(corners);
      expect([...values.array].every(Number.isFinite)).toBe(true);
    }
  });
});
