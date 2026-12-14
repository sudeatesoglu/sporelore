import {
  Box3,
  type BufferGeometry,
  type Color,
  type Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Vector3,
} from 'three';
import { type Copy, poseOf } from './copies.ts';
import { SHADOW_LAYER } from './detail.ts';

/** A shape with its surface. */
export type Piece = {
  readonly shape: BufferGeometry;
  readonly material: Material;
  /** The same colour for every copy, instead of each copy's own. */
  readonly colour?: Color;
};

export type Crowd = {
  readonly group: Group;
  /** Sizes every copy again: `shareOf` gets the number of a copy in the list. */
  resize(shareOf: (index: number) => number): void;
  /** Draws the copies that can be in sight, at one level of detail. */
  show(sight: Frustum, level: number): void;
};

/** Copies are sorted into square tiles of this many units, so that whole tiles can be left out. */
const TILE = 4;
/** A copy on a spring can grow a little past its full size before it settles. */
const OVERSHOOT = 1.25;

type Tile = { readonly from: number; readonly to: number; readonly box: Box3 };

/**
 * Many copies of the same pieces, as for all mushrooms of one species. Each
 * level of detail has its own pieces: `levels[0]` for a close look, then
 * further away. Pieces can be left out at a level where they are too small
 * to see.
 *
 * The graphics card would work through every copy, also those out of the
 * picture. So only the tiles in sight are handed to it, and only at the level
 * that is asked for.
 */
export function createCrowd(
  levels: readonly (readonly Piece[])[],
  list: readonly Copy[],
  /** The level of detail shadows come from, or false for no shadows. */
  { shadowLevel = 1 as number | false } = {},
): Crowd {
  const group = new Group();
  const count = list.length;

  // Copies of one tile follow each other, so a tile is one stretch of numbers.
  const keyOf = ({ x, z }: Copy) => `${Math.floor(x / TILE)} ${Math.floor(z / TILE)}`;
  const keys = list.map(keyOf);
  const order = [...list.keys()].sort((a, b) => {
    const [first, second] = [keys[a] ?? '', keys[b] ?? ''];
    return first < second ? -1 : first > second ? 1 : a - b;
  });
  const sorted = order.map((i) => list[i] as Copy);
  const sortedKeys = order.map((i) => keys[i]);

  // How far a piece reaches from the foot of a copy of size 1.
  let reach = 0;
  for (const { shape } of levels.flat()) {
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox ?? new Box3();
    reach = Math.max(reach, min.length(), max.length());
  }
  const tiles: Tile[] = [];
  const corner = new Vector3();
  for (let from = 0; from < count; ) {
    const box = new Box3();
    let to = from;
    for (; to < count && sortedKeys[to] === sortedKeys[from]; to++) {
      const { x, y, z, size = 1, wide = 1, tall = 1 } = sorted[to] as Copy;
      const far = reach * size * Math.max(wide, tall) * OVERSHOOT;
      box.expandByPoint(corner.set(x - far, y - far, z - far));
      box.expandByPoint(corner.set(x + far, y + far, z + far));
    }
    tiles.push({ from, to, box });
    from = to;
  }

  // Where each copy stands, in the order of the tiles, for all levels.
  const poses = new Float32Array(count * 16);
  const colourOf = (piece: Piece) => {
    const colours = new Float32Array(count * 3);
    for (const [at, copy] of sorted.entries()) {
      (piece.colour ?? copy.colour).toArray(colours, at * 3);
    }
    return colours;
  };

  const drawn = levels.map((pieces) =>
    pieces.map((piece) => {
      const mesh = new InstancedMesh(piece.shape, piece.material, count);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
      mesh.receiveShadow = true;
      // The tiles are left out here; three.js would only look at all copies together.
      mesh.frustumCulled = false;
      mesh.visible = false;
      group.add(mesh);
      return { mesh, colours: colourOf(piece) };
    }),
  );

  // Shadows of all copies, even of those out of sight: they can fall into it.
  const casters = shadowLevel === false ? [] : (levels[shadowLevel] ?? levels.at(-1) ?? []);
  const shadowMeshes = casters.map(({ shape, material }) => {
    const mesh = new InstancedMesh(shape, material, count);
    mesh.instanceMatrix = new InstancedBufferAttribute(poses, 16);
    mesh.castShadow = true;
    mesh.layers.set(SHADOW_LAYER);
    mesh.frustumCulled = false;
    mesh.visible = count > 0;
    group.add(mesh);
    return mesh;
  });

  let shownLevel = -1;
  let shownTiles: number[] = [];
  let moved = true;
  const pose = new Matrix4();
  const crowd: Crowd = {
    group,
    resize(shareOf) {
      for (const [at, copy] of sorted.entries()) {
        poseOf(copy, shareOf(order[at] ?? at), pose).toArray(poses, at * 16);
      }
      for (const mesh of shadowMeshes) mesh.instanceMatrix.needsUpdate = true;
      moved = true;
    },
    show(sight, level) {
      const inSight = tiles.flatMap((tile, i) => (sight.intersectsBox(tile.box) ? [i] : []));
      const same =
        level === shownLevel &&
        inSight.length === shownTiles.length &&
        inSight.every((tile, i) => tile === shownTiles[i]);
      if (same && !moved) return;
      [shownLevel, shownTiles, moved] = [level, inSight, false];

      for (const [at, pieces] of drawn.entries()) {
        for (const { mesh, colours } of pieces) {
          mesh.visible = at === level && inSight.length > 0;
          if (!mesh.visible) continue;
          let shown = 0;
          for (const i of inSight) {
            const { from, to } = tiles[i] as Tile;
            mesh.instanceMatrix.array.set(poses.subarray(from * 16, to * 16), shown * 16);
            mesh.instanceColor?.array.set(colours.subarray(from * 3, to * 3), shown * 3);
            shown += to - from;
          }
          mesh.count = shown;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
    },
  };
  crowd.resize(() => 1);
  return crowd;
}
