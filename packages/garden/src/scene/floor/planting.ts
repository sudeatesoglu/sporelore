import { type PlacedIsland, randomFrom } from '@sporelore/core';
import { Color } from 'three';

/** One cell of land: moss on top, and soil that hangs below it. */
export type Tile = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** How far the soil reaches down. */
  readonly depth: number;
  readonly moss: Color;
  readonly soil: Color;
};

export const PLANT_KINDS = ['grass', 'fern', 'leaf', 'stone'] as const;
export type PlantKind = (typeof PLANT_KINDS)[number];

export type Plant = {
  readonly kind: PlantKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
  readonly turn: number;
  readonly colour: Color;
  /** The number of the land cell it grows on, so it appears with it. */
  readonly cell: number;
};

export type Planting = { readonly tiles: readonly Tile[]; readonly plants: readonly Plant[] };

const DAY = 86_400_000;
/** Moss starts to take over after a quiet month and is done after a year. */
const QUIET = 30 * DAY;
const MOSSY = 365 * DAY;

/** From fresh (bright and grassy) to old (dark and full of ferns). */
const MOSS = [
  ['#677d3c', '#7a8c4a'],
  ['#4c6b4b', '#64805a'],
] as const;
const GRASS = ['#62793a', '#3f6346'] as const;
const FERN = ['#55783c', '#48714a'] as const;
const SOIL = ['#6a4a35', '#503826'] as const;
const FALLEN_LEAVES = ['#8f5f35', '#a98345', '#6e4a30', '#94502f', '#84734a'] as const;
const STONE = '#9a978c';

/**
 * How mossy an island is, from 0 to 1. Nothing wilts in this garden: an island
 * where nobody works any more only gets greener. Time is the moment the data
 * was collected, so the same file always gives the same garden.
 */
export function mossiness({ island }: PlacedIsland, collectedAt: string): number {
  const last = island.events
    .map(({ date }) => date)
    .sort()
    .at(-1);
  const quiet = Date.parse(collectedAt) - Date.parse(last ?? island.date);
  return Math.min(1, Math.max(0, (quiet - QUIET) / (MOSSY - QUIET)));
}

/** Islands float at slightly different heights. */
export const heightOf = (id: string): number => (randomFrom(`${id} height`)() - 0.5) * 1.6;

/**
 * Decides what grows on the floor of an island. Every cell draws its own random
 * numbers, always in the same order, so a fern stays where it is while the
 * island grows around it.
 */
export function plantIsland(placed: PlacedIsland, collectedAt: string): Planting {
  const moss = mossiness(placed, collectedAt);
  const taken = takenCells(placed);
  const y = heightOf(placed.island.id);
  const tiles: Tile[] = [];
  const plants: Plant[] = [];

  for (const [number, cell] of placed.land.entries()) {
    const random = randomFrom(`${placed.island.id} floor ${cell.x},${cell.z}`);
    const free = !taken.has(`${cell.x},${cell.z}`);
    const shade = random();
    const x = placed.x + cell.x;
    const z = placed.z + cell.z;
    const inland = Math.max(0, 1 - Math.hypot(cell.x, cell.z) / placed.radius);
    tiles.push({
      x,
      y,
      z,
      depth: 0.7 + inland * placed.radius * 0.42 + shade * 0.7,
      moss: between(
        between(MOSS[0][0], MOSS[0][1], shade),
        between(MOSS[1][0], MOSS[1][1], shade),
        moss,
      ),
      soil: between(SOIL[0], SOIL[1], shade),
    });

    const grow = (kind: PlantKind, size: number, spread: number, colour: Color) =>
      plants.push({
        kind,
        x: x + (random() - 0.5) * spread,
        y,
        z: z + (random() - 0.5) * spread,
        size,
        turn: random() * 2 * Math.PI,
        colour,
        cell: number,
      });
    const varied = (colour: Color, hue: number, light: number) =>
      colour.offsetHSL((random() - 0.5) * hue, 0, (random() - 0.5) * light);

    for (let i = 0; i < (free ? 3 : 1); i++) {
      grow('grass', 0.6 + random() * 0.6, 0.9, varied(between(...GRASS, moss), 0.05, 0.08));
    }
    for (let i = 0; i < 2; i++) {
      const colour = FALLEN_LEAVES[Math.floor(random() * FALLEN_LEAVES.length)] ?? STONE;
      if (random() < 0.45) grow('leaf', 0.7 + random() * 0.6, 0.9, new Color(colour));
    }
    if (!free) continue;
    const draw = random();
    if (draw < 0.3 + moss * 0.25) {
      grow('fern', 0.7 + random() * 0.5, 0.3, varied(between(...FERN, moss), 0.04, 0.06));
    } else if (draw > 0.85) {
      grow('stone', 0.6 + random() * 0.7, 0.5, new Color(STONE));
    }
  }
  return { tiles, plants };
}

function between(from: string | Color, to: string | Color, share: number): Color {
  return new Color(from).lerp(new Color(to), share);
}

/** Cells with a mushroom on them, where ferns and stones would be in the way. */
function takenCells({ island, places }: PlacedIsland): ReadonlySet<string> {
  const taken = new Set<string>();
  for (const { id, kind } of island.events) {
    const place = places.get(id);
    if (!place) continue;
    // A release grows a stump of three by three cells.
    const reach = kind === 'release' ? 1 : 0;
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        taken.add(`${Math.round(place.x) + dx},${Math.round(place.z) + dz}`);
      }
    }
  }
  return taken;
}
