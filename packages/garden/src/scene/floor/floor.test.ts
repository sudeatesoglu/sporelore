import { placeGarden } from '@sporelore/core';
import { Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import { drawn, everywhere } from '../sight.fixture.ts';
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
    const calls = (count: number) => {
      const floor = createFloor(islands(count), '2026-06-01T00:00:00Z', skinUniforms());
      floor.show(everywhere(), 0);
      return drawn(floor.group).length;
    };
    expect(calls(5)).toBe(calls(1));
    expect(calls(5)).toBeLessThanOrEqual(6);
  });

  it('draws a tile for every cell', () => {
    const placed = islands(3);
    const floor = createFloor(placed, '2026-06-01T00:00:00Z', skinUniforms());
    floor.show(everywhere(), 0);
    const [moss] = drawn(floor.group);
    expect(moss?.count).toBe(placed.reduce((sum, { land }) => sum + land.length, 0));
  });

  it('leaves out grass and leaves when seen from far away', () => {
    const floor = createFloor(islands(3), '2026-06-01T00:00:00Z', skinUniforms());
    floor.show(everywhere(), 0);
    const close = drawn(floor.group).length;
    floor.show(everywhere(), 2);
    expect(drawn(floor.group).length).toBeLessThan(close);
  });

  it('grows each cell of ground on its own', () => {
    const floor = createFloor(islands(2), '2026-06-01T00:00:00Z', skinUniforms());
    floor.grow((cell) => (cell === 0 ? 1 : 0));
    floor.show(everywhere(), 0);
    const [moss] = drawn(floor.group);
    if (!moss) throw new Error('no moss');
    const sizes = Array.from({ length: moss.count }, (_, i) => {
      const matrix = new Matrix4();
      moss.getMatrixAt(i, matrix);
      return matrix.getMaxScaleOnAxis();
    });
    expect(sizes.filter((size) => size > 0.5)).toHaveLength(1);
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
    const shape = build(1);
    const corners = shape.getAttribute('position').count;
    for (const name of ['position', 'normal', 'aPart']) {
      const values = shape.getAttribute(name);
      expect(values.count).toBe(corners);
      expect([...values.array].every(Number.isFinite)).toBe(true);
    }
  });
});
