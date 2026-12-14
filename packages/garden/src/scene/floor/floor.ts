import type { PlacedIsland } from '@sporelore/core';
import { type BufferGeometry, type Frustum, Group, type Material } from 'three';
import type { Copy } from '../copies.ts';
import { type Crowd, createCrowd } from '../crowd.ts';
import type { Detail } from '../detail.ts';
import { DETAILS } from '../detail.ts';
import { type SkinUniforms, skin } from '../skin.ts';
import { PLANT_KINDS, type PlantKind, plantIsland } from './planting.ts';
import { fernShape, grassShape, leafShape, mossShape, soilShape, stoneShape } from './shapes.ts';
import { FLOOR } from './skins.ts';

type Plant = {
  readonly shape: (detail: Detail) => BufferGeometry;
  /** Seen from far away, grass and leaves are too small to draw. */
  readonly far: boolean;
  /** The shadows of grass and leaves are too small to see, but cost as much. */
  readonly shadows: boolean;
};

const PLANTS: Readonly<Record<PlantKind, Plant>> = {
  grass: { shape: grassShape, far: false, shadows: false },
  fern: { shape: fernShape, far: true, shadows: true },
  leaf: { shape: leafShape, far: false, shadows: false },
  stone: { shape: stoneShape, far: true, shadows: true },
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
  /** Draws the ground that can be in sight, at one level of detail. */
  show(sight: Frustum, level: number): void;
};

export function createFloor(
  islands: readonly PlacedIsland[],
  collectedAt: string,
  uniforms: SkinUniforms,
  shadowLevel = 1,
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
  const layers: { crowd: Crowd; list: readonly (Copy & { at: number })[] }[] = [];
  const floor = new Group();
  const add = (
    list: readonly (Copy & { at: number })[],
    shape: (detail: Detail) => BufferGeometry,
    material: Material,
    { far = true, shadows = true } = {},
  ) => {
    const levels = DETAILS.map((detail, level) =>
      level === DETAILS.length - 1 && !far ? [] : [{ shape: shape(detail), material }],
    );
    const crowd = createCrowd(levels, list, { shadowLevel: shadows && shadowLevel });
    layers.push({ crowd, list });
    floor.add(crowd.group);
  };

  add(
    tiles.map((tile) => ({ ...tile, colour: tile.moss })),
    mossShape,
    skin(FLOOR.moss, uniforms),
  );
  add(
    tiles.map((tile) => ({ ...tile, y: tile.y - 0.28, tall: tile.depth, colour: tile.soil })),
    soilShape,
    skin(FLOOR.soil, uniforms),
  );
  for (const kind of PLANT_KINDS) {
    const { shape, far, shadows } = PLANTS[kind];
    add(
      plants.filter((plant) => plant.kind === kind),
      shape,
      skin(FLOOR[kind], uniforms),
      { far, shadows },
    );
  }
  return {
    group: floor,
    grow(shareOf) {
      for (const { crowd, list } of layers) crowd.resize((i) => shareOf(list[i]?.at ?? 0));
    },
    show(sight, level) {
      for (const { crowd } of layers) crowd.show(sight, level);
    },
  };
}
