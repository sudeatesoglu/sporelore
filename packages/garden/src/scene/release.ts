import type { InstancedMesh, Material, Mesh, Object3D } from 'three';

/** The graphics card's memory is not cleaned up by itself. */
export function release(scene: Object3D): void {
  scene.traverse(releaseOne);
}

function releaseOne(object: Object3D): void {
  const { geometry, material } = object as Partial<Mesh>;
  geometry?.dispose();
  for (const one of [material].flat()) (one as Material | undefined)?.dispose();
  (object as Partial<InstancedMesh>).dispose?.();
}
