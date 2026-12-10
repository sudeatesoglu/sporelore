import { BufferAttribute, type BufferGeometry, Vector3 } from 'three';

type Triple = [number, number, number];

/**
 * Writes down for every corner where it lies on its own shape, for example how
 * far from the middle of a leaf. The skins paint by these numbers, so a surface
 * looks the same however the shape is turned, bent or scaled.
 */
export function markParts<Shape extends BufferGeometry>(
  shape: Shape,
  partOf: (x: number, y: number, z: number) => Triple = (x, y, z) => [x, y, z],
): Shape {
  const corners = shape.getAttribute('position');
  const parts = new Float32Array(corners.count * 3);
  for (let i = 0; i < corners.count; i++) {
    parts.set(partOf(corners.getX(i), corners.getY(i), corners.getZ(i)), i * 3);
  }
  shape.setAttribute('aPart', new BufferAttribute(parts, 3));
  // Nothing is drawn with pictures, so their coordinates would only use memory.
  shape.deleteAttribute('uv');
  return shape;
}

/** Moves every corner and works out the light on the new surface. */
export function bend<Shape extends BufferGeometry>(
  shape: Shape,
  move: (corner: Vector3) => void,
): Shape {
  const corners = shape.getAttribute('position');
  const corner = new Vector3();
  for (let i = 0; i < corners.count; i++) {
    corner.fromBufferAttribute(corners, i);
    move(corner);
    corners.setXYZ(i, corner.x, corner.y, corner.z);
  }
  shape.computeVertexNormals();
  return shape;
}
