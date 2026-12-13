import {
  type Camera,
  Frustum,
  InstancedMesh,
  type Layers,
  Matrix4,
  Mesh,
  type Object3D,
} from 'three';

/** What one picture costs the graphics card. */
export type Cost = {
  /** Triangles it works through, copies included. */
  readonly triangles: number;
  /** Separate orders ("draw calls"), each with its own set-up. */
  readonly calls: number;
};

const trianglesOf = (mesh: Mesh): number => {
  const { index } = mesh.geometry;
  const corners = index ? index.count : mesh.geometry.getAttribute('position').count;
  return (corners / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1);
};

/**
 * Counts what the renderer would draw, without a graphics card: the picture
 * for this camera, and the shadows for a sun that sees `sunLayers`. It
 * follows the renderer's own rules for what is left out.
 */
export function costOf(
  scene: Object3D,
  camera: Camera,
  sunLayers: Layers,
): { picture: Cost; shadows: Cost } {
  scene.updateMatrixWorld();
  camera.updateMatrixWorld();
  const sight = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const picture = { triangles: 0, calls: 0 };
  const shadows = { triangles: 0, calls: 0 };
  scene.traverseVisible((object) => {
    if (!('isMesh' in object || 'isPoints' in object || 'isLine' in object)) return;
    const triangles = object instanceof Mesh ? trianglesOf(object) : 0;
    if (
      object.layers.test(camera.layers) &&
      (!object.frustumCulled || sight.intersectsObject(object))
    ) {
      picture.triangles += triangles;
      picture.calls += 1;
    }
    if (object.castShadow && object.layers.test(sunLayers)) {
      shadows.triangles += triangles;
      shadows.calls += 1;
    }
  });
  return { picture, shadows };
}
