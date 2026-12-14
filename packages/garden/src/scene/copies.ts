import {
  type BufferGeometry,
  type Color,
  InstancedMesh,
  type Material,
  Matrix4,
  Object3D,
} from 'three';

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

/** Works out where a copy stands. `share` shrinks it towards its foot. */
export function poseOf(copy: Copy, share = 1, into = new Matrix4()): Matrix4 {
  const { x, y, z, turn = 0, tilt = 0, size = 1, wide = 1, tall = 1 } = copy;
  const scale = Math.max(1e-4, size * share);
  pose.position.set(x, y, z);
  pose.rotation.set(tilt, turn, tilt * 0.7);
  pose.scale.set(scale * wide, scale * tall, scale * wide);
  pose.updateMatrix();
  return into.copy(pose.matrix);
}
const pose = new Object3D();

/**
 * Sizes every copy again: `shareOf` gets the number of a copy in the list.
 */
export function regrow(
  mesh: InstancedMesh,
  list: readonly Copy[],
  shareOf: (index: number) => number,
): void {
  const matrix = new Matrix4();
  for (const [i, copy] of list.entries()) mesh.setMatrixAt(i, poseOf(copy, shareOf(i), matrix));
  mesh.instanceMatrix.needsUpdate = true;
}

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
  const matrix = new Matrix4();
  for (const [i, copy] of list.entries()) {
    mesh.setMatrixAt(i, poseOf(copy, 1, matrix));
    mesh.setColorAt(i, copy.colour);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
