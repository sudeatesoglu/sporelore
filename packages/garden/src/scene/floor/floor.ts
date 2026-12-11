import type { PlacedIsland } from '@sporelore/core';
import { type BufferGeometry, Group } from 'three';
import { copies } from '../copies.ts';
import { type SkinUniforms, skin } from '../skin.ts';
import { PLANT_KINDS, type PlantKind, plantIsland } from './planting.ts';
import { fernShape, grassShape, leafShape, mossShape, soilShape, stoneShape } from './shapes.ts';
import { FLOOR } from './skins.ts';

const PLANT_SHAPES: Readonly<Record<PlantKind, () => BufferGeometry>> = {
  grass: grassShape,
  fern: fernShape,
  leaf: leafShape,
  stone: stoneShape,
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

  const floor = new Group();
  floor.add(
    copies(
      mossShape(),
      skin(FLOOR.moss, uniforms),
      tiles.map((tile) => ({ ...tile, colour: tile.moss })),
    ),
    copies(
      soilShape(),
      skin(FLOOR.soil, uniforms),
      tiles.map((tile) => ({ ...tile, y: tile.y - 0.28, tall: tile.depth, colour: tile.soil })),
    ),
  );
  for (const kind of PLANT_KINDS) {
    const mesh = copies(
      PLANT_SHAPES[kind](),
      skin(FLOOR[kind], uniforms),
      plants.filter((plant) => plant.kind === kind),
    );
    // The shadows of grass and leaves are too small to see, but cost as much.
    mesh.castShadow = kind === 'fern' || kind === 'stone';
    floor.add(mesh);
  }
  return floor;
}
