import { type PlacedIsland, threadsOf } from '@sporelore/core';
import { Scene } from 'three';
import { shadowLevelFor } from './detail.ts';
import { createFireflies } from './fireflies.ts';
import { createFloor } from './floor/floor.ts';
import { heightOf } from './floor/planting.ts';
import { createGlow } from './glow.ts';
import { growIsland } from './mushrooms/grow.ts';
import { createMushrooms } from './mushrooms/mushrooms.ts';
import { skinUniforms } from './skin.ts';
import { createSky } from './sky.ts';
import { createThreads } from './threads.ts';

/**
 * Everything the garden is made of, without light and without a renderer: what
 * the page draws, and what a test can count.
 */
export function fillScene(islands: readonly PlacedIsland[], collectedAt: string) {
  const scene = new Scene();
  const uniforms = skinUniforms();
  // How far the garden reaches from its middle, for the sun's view of it.
  const reach = islands.reduce(
    (most, { x, z, radius }) => Math.max(most, Math.hypot(x, z) + radius + 2),
    1,
  );
  const shadowLevel = shadowLevelFor(reach);
  const mushrooms = islands.flatMap(growIsland);
  const bed = createMushrooms(mushrooms, uniforms, shadowLevel);
  const work = islands.map(({ island }) => island);
  const threads = createThreads(
    threadsOf(work),
    new Map(mushrooms.map((mushroom) => [mushroom.eventId, mushroom])),
  );
  const discs = islands.map(({ island, x, z, radius }) => ({
    x,
    y: heightOf(island.id),
    z,
    radius,
  }));
  const sky = createSky();
  const glow = createGlow(mushrooms);
  const fireflies = createFireflies(discs);
  const floor = createFloor(islands, collectedAt, uniforms, shadowLevel);
  scene.add(
    sky.mesh,
    floor.group,
    bed.group,
    fireflies.points,
    ...[threads.mesh, glow.mesh].flatMap((mesh) => mesh ?? []),
  );
  return {
    scene,
    uniforms,
    mushrooms,
    bed,
    work,
    threads,
    discs,
    sky,
    glow,
    fireflies,
    floor,
    reach,
  };
}
