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
  /**
   * Sizes each cell of ground with what grows on it. `shareOf` gets the
   * number of the cell among all islands, in the order of their land.
   */
  grow(shareOf: (cell: number) => number): void;
};

export function createFloor(
  islands: readonly PlacedIsland[],
  collectedAt: string,
  uniforms: SkinUniforms,
): Floor {
  const planted = islands.map((island) => plantIsland(island, collectedAt));
  // Which cell each tile and plant belongs to, counted over all islands.
  const firsts = planted.map((_, i) =>
    planted.slice(0, i).reduce((sum, island) => sum + island.tiles.length, 0),
  );
  const tiles = planted.flatMap((island, i) =>
    island.tiles.map((tile, cell) => ({ ...tile, at: (firsts[i] ?? 0) + cell })),
  );
  const plants = planted.flatMap((island, i) =>
    island.plants.map((plant) => ({ ...plant, at: (firsts[i] ?? 0) + plant.cell })),
  );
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
