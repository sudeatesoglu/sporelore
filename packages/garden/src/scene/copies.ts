import { type BufferGeometry, type Color, InstancedMesh, type Material, Object3D } from 'three';

/** Where one copy of a shape stands, and how it differs from the others. */
export type Copy = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn?: number;
  readonly tilt?: number;
  readonly size?: number;
  /** Stretches the copy sideways or upwards only. */
  readonly wide?: number;
  readonly tall?: number;
  readonly colour: Color;
};

/**
 * Draws many copies of one shape. The graphics card gets a single order for all
 * of them, so a thousand copies are hardly more work than one.
 */
export function copies(
  shape: BufferGeometry,
  material: Material,
  list: readonly Copy[],
): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, list.length);
  const pose = new Object3D();
  for (const [i, copy] of list.entries()) {
    const { x, y, z, turn = 0, tilt = 0, size = 1, wide = 1, tall = 1, colour } = copy;
    pose.position.set(x, y, z);
    pose.rotation.set(tilt, turn, tilt * 0.7);
    pose.scale.set(size * wide, size * tall, size * wide);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, colour);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
