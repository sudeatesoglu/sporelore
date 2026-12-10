import { randomFrom } from '@sporelore/core';
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
} from 'three';
import { bend, markParts } from '../geometry.ts';

/** The moss on top of a cell. Its upper side lies at height 0. */
export const mossShape = (): BufferGeometry =>
  markParts(new BoxGeometry(1, 0.28, 1).translate(0, -0.14, 0));

/** The soil below it, one unit deep. Each cell stretches it to its own depth. */
export const soilShape = (): BufferGeometry =>
  markParts(new BoxGeometry(1, 1, 1).translate(0, -0.5, 0));

/** Collects triangles, with the height of each corner for the skin. */
class Leaves {
  private readonly corners: number[] = [];
  private readonly parts: number[] = [];

  corner(x: number, y: number, z: number, height: number): void {
    this.corners.push(x, y, z);
    this.parts.push(0, height, 0);
  }

  /**
   * Thin leaves look black when the light falls on their edge. Lighting them
   * mostly from above, like the ground they grow from, keeps them soft.
   */
  build(): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.corners, 3));
    shape.setAttribute('aPart', new Float32BufferAttribute(this.parts, 3));
    shape.computeVertexNormals();
    const normals = shape.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) {
      normals.setXYZ(i, normals.getX(i) * 0.3, 1, normals.getZ(i) * 0.3);
    }
    return shape;
  }
}

/** A tuft of nine bent blades. */
export function grassShape(): BufferGeometry {
  const random = randomFrom('grass');
  const leaves = new Leaves();
  for (let blade = 0; blade < 9; blade++) {
    const angle = random() * 2 * Math.PI;
    const width = 0.014 + random() * 0.01;
    const height = 0.16 + random() * 0.24;
    const lean = 0.06 + random() * 0.13;
    const [x, z] = [(random() - 0.5) * 0.2, (random() - 0.5) * 0.2];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const put = (along: number, aside: number) =>
      leaves.corner(
        x + cos * lean * along ** 2 - sin * aside,
        height * along,
        z + sin * lean * along ** 2 + cos * aside,
        (height * along) / 0.4,
      );
    const [low, high, tip] = [0, 0.55, 1];
    for (const [along, aside] of [
      [low, width],
      [low, -width],
      [high, width * 0.8],
      [high, width * 0.8],
      [low, -width],
      [high, -width * 0.8],
      [high, width * 0.8],
      [high, -width * 0.8],
      [tip, 0],
    ] as const) {
      put(along, aside);
    }
  }
  return leaves.build();
}

/** Seven fronds around a middle, each with leaflets on both sides. */
export function fernShape(): BufferGeometry {
  const random = randomFrom('fern');
  const leaves = new Leaves();
  for (let frond = 0; frond < 7; frond++) {
    const angle = frond * 0.9 + random() * 0.3;
    const length = 0.5 + random() * 0.2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const put = (out: number, up: number, aside: number) =>
      leaves.corner(cos * out - sin * aside, up, sin * out + cos * aside, up * 2);
    for (let i = 1; i < 12; i++) {
      const along = i / 12;
      const out = along * length * 0.8;
      const up = Math.sin(along * 2.2) * 0.33 * length;
      const width =
        0.3 * length * Math.sin(Math.min(1, along * 1.15 + 0.12) * Math.PI * 0.93) + 0.01;
      for (const side of [1, -1]) {
        put(out, up, 0);
        put(out + 0.045, up, 0);
        put(out + 0.06, up - 0.025, side * width);
      }
    }
  }
  return leaves.build();
}

/** A fallen leaf, curled a little. */
export function leafShape(): BufferGeometry {
  const leaf = bend(new CircleGeometry(0.11, 10).rotateX(-Math.PI / 2), (corner) => {
    corner.x *= 1.15;
    corner.z *= 0.55;
    corner.y += corner.x ** 2 * 1.6 + corner.z ** 2 * 4 + 0.015;
  });
  return markParts(leaf, (x, _, z) => [x / 0.12, 0, z / 0.06]);
}

export function stoneShape(): BufferGeometry {
  const stone = bend(new IcosahedronGeometry(0.2, 2), (corner) => {
    const { x, y, z } = corner;
    corner.multiplyScalar(
      0.85 + 0.25 * Math.sin(x * 17 + 1) * Math.sin(z * 13) + 0.1 * Math.sin(y * 23),
    );
    corner.y *= 0.6;
  });
  return markParts(stone);
}
