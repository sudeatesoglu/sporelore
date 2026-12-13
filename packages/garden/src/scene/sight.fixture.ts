import { Frustum, type Group, InstancedMesh, Layers, Matrix4, OrthographicCamera } from 'three';

/** What a camera straight above sees: a square of the garden, `half` units each way. */
export function sightOver(x: number, z: number, half: number): Frustum {
  const camera = new OrthographicCamera(-half, half, half, -half, 0.1, 200);
  camera.up.set(0, 0, -1);
  camera.position.set(x, 100, z);
  camera.lookAt(x, 0, z);
  camera.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
}

export const everywhere = (): Frustum => sightOver(0, 0, 1000);

/** The copies a camera draws, without the shapes kept for shadows. */
export function drawn(group: Group): InstancedMesh[] {
  const found: InstancedMesh[] = [];
  const camera = new Layers();
  group.traverseVisible((object) => {
    if (object instanceof InstancedMesh && object.layers.test(camera)) found.push(object);
  });
  return found;
}
