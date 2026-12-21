import { Vector3 } from 'three';

/** An island as the camera sees it: a disc with something above and below. */
export type Disc = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
};

export type Frame = {
  /** The point on the ground in the middle of the picture. */
  readonly target: Vector3;
  /** Half of the picture's height, in units of the garden. */
  readonly halfHeight: number;
};

/** Space for the tallest mushrooms, and for the soil that hangs below an island. */
const ABOVE = 1.8;
export const BELOW = 2.4;
/** Share of the picture that stays empty around the garden. */
const MARGIN = 0.06;
/** A garden with a single small island is not shown larger than this. */
const SMALLEST = 5;

/**
 * Finds the picture that holds all islands, whatever the shape of the window.
 * `towards` points from the garden to the camera.
 */
export function frameOf(islands: readonly Disc[], towards: Vector3, aspect: number): Frame {
  if (islands.length === 0) return { target: new Vector3(), halfHeight: SMALLEST };

  const right = new Vector3(towards.z, 0, -towards.x).normalize();
  const up = new Vector3().crossVectors(towards, right).normalize();
  const flat = Math.abs(towards.y) / towards.length();
  let [left, rightmost, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const { x, y, z, radius } of islands) {
    const middle = new Vector3(x, y, z);
    const [across, upwards] = [middle.dot(right), middle.dot(up)];
    left = Math.min(left, across - radius);
    rightmost = Math.max(rightmost, across + radius);
    // Seen at an angle, a disc is as wide as before but less high.
    bottom = Math.min(bottom, upwards - radius * flat - BELOW * up.y);
    top = Math.max(top, upwards + radius * flat + ABOVE * up.y);
  }

  const halfHeight = Math.max((top - bottom) / 2, (rightmost - left) / 2 / aspect);
  const target = right
    .multiplyScalar((left + rightmost) / 2)
    .addScaledVector(up, (bottom + top) / 2);
  // This point may float above the garden, which would swing around it when
  // turned. Going straight away from the camera down to the ground keeps the
  // picture the same.
  target.addScaledVector(towards, -target.y / towards.y);
  return { target, halfHeight: Math.max(SMALLEST, halfHeight * (1 + MARGIN)) };
}
