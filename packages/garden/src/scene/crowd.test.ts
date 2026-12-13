import {
  BoxGeometry,
  Color,
  type InstancedMesh,
  Layers,
  Matrix4,
  MeshBasicMaterial,
  Vector3,
} from 'three';
import { describe, expect, it } from 'vitest';
import type { Copy } from './copies.ts';
import { createCrowd, type Piece } from './crowd.ts';
import { SHADOW_LAYER } from './detail.ts';
import { drawn, everywhere, sightOver } from './sight.fixture.ts';

const material = new MeshBasicMaterial();
const piece = (size: number): Piece => ({ shape: new BoxGeometry(size, 1, size), material });
/** A row of copies, one every two units from x = 0 to the east, each a little redder. */
const row = (count: number): Copy[] =>
  Array.from({ length: count }, (_, i) => ({
    x: i * 2,
    y: 0,
    z: 0,
    colour: new Color(i / count, 0, 0),
  }));
const placeOf = (mesh: InstancedMesh, i: number) => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};
const placesOf = (mesh: InstancedMesh) =>
  Array.from({ length: mesh.count }, (_, i) => placeOf(mesh, i).x).sort((a, b) => a - b);
const shadowsOf = (crowd: { group: { children: unknown[] } }) =>
  (crowd.group.children as InstancedMesh[]).filter((mesh) => mesh.castShadow);

describe('createCrowd', () => {
  it('draws every copy that is in sight', () => {
    const crowd = createCrowd([[piece(1)]], row(5));
    crowd.show(everywhere(), 0);
    const [mesh] = drawn(crowd.group);
    expect(mesh && placesOf(mesh)).toEqual([0, 2, 4, 6, 8]);
  });

  it('leaves out copies far out of sight', () => {
    const crowd = createCrowd([[piece(1)]], row(40));
    crowd.show(sightOver(0, 0, 3), 0);
    const [mesh] = drawn(crowd.group);
    expect(mesh?.count).toBeGreaterThan(0);
    expect(mesh?.count).toBeLessThan(10);
    expect(Math.max(...(mesh ? placesOf(mesh) : []))).toBeLessThan(16);
  });

  it('draws nothing when nothing is in sight', () => {
    const crowd = createCrowd([[piece(1)]], row(5));
    crowd.show(sightOver(500, 500, 3), 0);
    expect(drawn(crowd.group)).toEqual([]);
  });

  it('keeps the colour of each copy with it', () => {
    const list = row(30);
    const crowd = createCrowd([[piece(1)]], list);
    crowd.show(sightOver(40, 0, 3), 0);
    const [mesh] = drawn(crowd.group);
    if (!mesh) throw new Error('nothing drawn');
    for (let i = 0; i < mesh.count; i++) {
      const colour = new Color();
      mesh.getColorAt(i, colour);
      expect(colour.r).toBeCloseTo(placeOf(mesh, i).x / 2 / list.length);
    }
  });

  it('gives every copy the colour of a piece that has its own', () => {
    const crowd = createCrowd([[{ ...piece(1), colour: new Color('white') }]], row(3));
    crowd.show(everywhere(), 0);
    const colour = new Color();
    drawn(crowd.group)[0]?.getColorAt(2, colour);
    expect(colour.getHexString()).toBe('ffffff');
  });

  it('draws one level of detail at a time, and pieces left out of a level not at all', () => {
    const crowd = createCrowd([[piece(1), piece(0.2)], [piece(1)], []], row(3));
    crowd.show(everywhere(), 0);
    expect(drawn(crowd.group)).toHaveLength(2);
    crowd.show(everywhere(), 1);
    expect(drawn(crowd.group)).toHaveLength(1);
    crowd.show(everywhere(), 2);
    expect(drawn(crowd.group)).toHaveLength(0);
  });

  it('casts the shadows of all copies, also of those out of sight', () => {
    const crowd = createCrowd([[piece(1)], [piece(0.5)]], row(40));
    crowd.show(sightOver(0, 0, 3), 0);
    const [shadow] = shadowsOf(crowd);
    expect(shadow?.count).toBe(40);
    expect(shadow?.geometry.getAttribute('position')).toBeDefined();
    // Only the sun sees them, not the camera.
    expect(shadow?.layers.test(new Layers())).toBe(false);
    const sun = new Layers();
    sun.set(SHADOW_LAYER);
    expect(shadow?.layers.test(sun)).toBe(true);
  });

  it('casts shadows from the level it is asked for, or none', () => {
    const near = piece(1);
    const far = piece(0.5);
    expect(shadowsOf(createCrowd([[near], [far]], row(2), { shadowLevel: 0 }))[0]?.geometry).toBe(
      near.shape,
    );
    expect(shadowsOf(createCrowd([[near], [far]], row(2), { shadowLevel: 5 }))[0]?.geometry).toBe(
      far.shape,
    );
    expect(shadowsOf(createCrowd([[near]], row(2), { shadowLevel: false }))).toEqual([]);
  });

  it('sizes copies again, in sight and in the shadows', () => {
    const crowd = createCrowd([[piece(1)]], row(4));
    crowd.resize((i) => (i === 1 ? 0.5 : 1));
    crowd.show(everywhere(), 0);
    const [mesh] = drawn(crowd.group);
    const [shadow] = shadowsOf(crowd);
    for (const one of [mesh, shadow]) {
      if (!one) throw new Error('missing');
      const sizes = Array.from({ length: 4 }, (_, i) => {
        const matrix = new Matrix4();
        one.getMatrixAt(i, matrix);
        return [new Vector3().setFromMatrixPosition(matrix).x, matrix.getMaxScaleOnAxis()];
      });
      expect(sizes.find(([x]) => x === 2)?.[1]).toBeCloseTo(0.5);
      expect(sizes.find(([x]) => x === 4)?.[1]).toBeCloseTo(1);
    }
  });

  it('hands nothing new to the graphics card when the same tiles stay in sight', () => {
    const crowd = createCrowd([[piece(1)]], row(4));
    crowd.show(everywhere(), 0);
    const [mesh] = drawn(crowd.group);
    const version = mesh?.instanceMatrix.version;
    crowd.show(everywhere(), 0);
    expect(mesh?.instanceMatrix.version).toBe(version);
    crowd.resize(() => 0.5);
    crowd.show(everywhere(), 0);
    expect(mesh?.instanceMatrix.version).not.toBe(version);
  });
});
