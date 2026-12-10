import type { PlacedIsland } from '@sporelore/core';
import {
  type BufferGeometry,
  type Color,
  Group,
  InstancedMesh,
  type Material,
  Object3D,
} from 'three';
import type { SkinUniforms } from '../skin.ts';
import { PLANT_KINDS, type PlantKind, plantIsland } from './planting.ts';
import { fernShape, grassShape, leafShape, mossShape, soilShape, stoneShape } from './shapes.ts';
import { floorSkins } from './skins.ts';

const PLANT_SHAPES: Readonly<Record<PlantKind, () => BufferGeometry>> = {
  grass: grassShape,
  fern: fernShape,
  leaf: leafShape,
  stone: stoneShape,
};

/** Where one copy of a shape stands. */
type Copy = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn?: number;
  readonly size?: number;
  /** Stretches the copy upwards or downwards only. */
  readonly tall?: number;
  readonly colour: Color;
};

/**
 * The land of all islands. Thousands of blades and cells are copies of six
 * shapes, and the graphics card draws all copies of a shape in one go
 * ("instancing"). One mesh for each would mean thousands of separate orders.
 */
export function createFloor(
  islands: readonly PlacedIsland[],
  collectedAt: string,
  uniforms: SkinUniforms,
): Group {
  const planted = islands.map((island) => plantIsland(island, collectedAt));
  const tiles = planted.flatMap((island) => island.tiles);
  const plants = planted.flatMap((island) => island.plants);
  const skins = floorSkins(uniforms);

  const floor = new Group();
  floor.add(
    copies(
      mossShape(),
      skins.moss,
      tiles.map((tile) => ({ ...tile, colour: tile.moss })),
    ),
    copies(
      soilShape(),
      skins.soil,
      tiles.map((tile) => ({ ...tile, y: tile.y - 0.28, tall: tile.depth, colour: tile.soil })),
    ),
  );
  for (const kind of PLANT_KINDS) {
    const mesh = copies(
      PLANT_SHAPES[kind](),
      skins[kind],
      plants.filter((plant) => plant.kind === kind),
    );
    // The shadows of grass and leaves are too small to see, but cost as much.
    mesh.castShadow = kind === 'fern' || kind === 'stone';
    floor.add(mesh);
  }
  return floor;
}

function copies(shape: BufferGeometry, material: Material, list: readonly Copy[]): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, list.length);
  const pose = new Object3D();
  for (const [i, { x, y, z, turn = 0, size = 1, tall = 1, colour }] of list.entries()) {
    pose.position.set(x, y, z);
    pose.rotation.set(0, turn, 0);
    pose.scale.set(size, size * tall, size);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, colour);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
