import type { PlacedIsland } from '@sporelore/core';
import { type BufferGeometry, Group, type InstancedMesh } from 'three';
import { type Copy, copies, regrow } from '../copies.ts';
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
export type Floor = {
  readonly group: Group;
  /** Sizes each island's ground; `shareOf` gets the island's number. */
  grow(shareOf: (island: number) => number): void;
};

export function createFloor(
  islands: readonly PlacedIsland[],
  collectedAt: string,
  uniforms: SkinUniforms,
): Floor {
  const planted = islands.map((island) => plantIsland(island, collectedAt));
  // Which island each tile and plant belongs to, by its number in the list.
  const tiles = planted.flatMap((island, at) => island.tiles.map((tile) => ({ ...tile, at })));
  const plants = planted.flatMap((island, at) => island.plants.map((plant) => ({ ...plant, at })));
  const layers: { mesh: InstancedMesh; list: readonly (Copy & { at: number })[] }[] = [];
  const add = (mesh: InstancedMesh, list: readonly (Copy & { at: number })[]) => {
    layers.push({ mesh, list });
    return mesh;
  };

  const floor = new Group();
  const moss = tiles.map((tile) => ({ ...tile, colour: tile.moss }));
  const soil = tiles.map((tile) => ({
    ...tile,
    y: tile.y - 0.28,
    tall: tile.depth,
    colour: tile.soil,
  }));
  floor.add(
    add(copies(mossShape(), skin(FLOOR.moss, uniforms), moss), moss),
    add(copies(soilShape(), skin(FLOOR.soil, uniforms), soil), soil),
  );
  for (const kind of PLANT_KINDS) {
    const ofKind = plants.filter((plant) => plant.kind === kind);
    const mesh = add(copies(PLANT_SHAPES[kind](), skin(FLOOR[kind], uniforms), ofKind), ofKind);
    // The shadows of grass and leaves are too small to see, but cost as much.
    mesh.castShadow = kind === 'fern' || kind === 'stone';
    floor.add(mesh);
  }
  return {
    group: floor,
    grow(shareOf) {
      for (const { mesh, list } of layers) regrow(mesh, list, (i) => shareOf(list[i]?.at ?? 0));
    },
  };
}
