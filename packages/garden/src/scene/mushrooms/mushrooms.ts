import {
  Box3,
  Color,
  CylinderGeometry,
  type Frustum,
  Group,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  type Raycaster,
} from 'three';
import { copies, poseOf } from '../copies.ts';
import { type Crowd, createCrowd } from '../crowd.ts';
import { DETAILS } from '../detail.ts';
import { type SkinUniforms, type Surface, skin } from '../skin.ts';
import type { Mushroom } from './grow.ts';
import { LOOKS, type LookId } from './looks.ts';

export type MushroomBed = {
  readonly group: Group;
  /** The mushroom that a ray from the camera meets first. */
  pick(ray: Raycaster): Mushroom | undefined;
  /** Draws every mushroom at a share of its full size: 1 is all of it. */
  resize(shareOf: (mushroom: Mushroom) => number): void;
  /** Draws the mushrooms that can be in sight, at one level of detail. */
  show(sight: Frustum, level: number): void;
};

/**
 * Draws mushrooms. All of one species are copies of the same few shapes, so a
 * garden costs the same number of draw calls however many grow in it.
 */
export function createMushrooms(
  mushrooms: readonly Mushroom[],
  uniforms: SkinUniforms,
  shadowLevel = 1,
): MushroomBed {
  const group = new Group();
  const skins = new Map<string, Material>();
  const skinOf = (surface: Surface): Material => {
    const known = skins.get(surface.name);
    if (known) return known;
    const made = skin(surface, uniforms);
    skins.set(surface.name, made);
    return made;
  };

  const species: { list: readonly Mushroom[]; crowd: Crowd }[] = [];
  const bounds = new Map<LookId, Box3>();
  for (const [id, list] of Map.groupBy(mushrooms, ({ look }) => look)) {
    const levels = DETAILS.map((detail, level) =>
      LOOKS[id]
        .build(detail)
        .filter(({ seenUntil = level }) => level <= seenUntil)
        .map(({ shape, surface, colour }) => ({
          shape,
          material: skinOf(surface),
          ...(colour === undefined ? {} : { colour: new Color(colour) }),
        })),
    );
    const box = new Box3();
    for (const { shape } of levels[0] ?? []) {
      shape.computeBoundingBox();
      if (shape.boundingBox) box.union(shape.boundingBox);
    }
    bounds.set(id, box);
    const crowd = createCrowd(levels, list, { shadowLevel });
    species.push({ list, crowd });
    group.add(crowd.group);
  }
  // Finding the triangle under the pointer in thousands of detailed shapes would
  // be slow. Simple invisible columns of the same size are enough.
  const column = new CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0);
  const hits = copies(column, new MeshBasicMaterial(), mushrooms);
  hits.visible = false;
  group.add(hits);

  const pose = new Matrix4();
  const fit = new Matrix4();
  const resize = (shareOf: (mushroom: Mushroom) => number) => {
    for (const { list, crowd } of species) {
      crowd.resize((i) => shareOf(list[i] as Mushroom));
    }
    for (const [i, mushroom] of mushrooms.entries()) {
      const { min, max } = bounds.get(mushroom.look) ?? new Box3();
      const reach = Math.max(-min.x, max.x, -min.z, max.z) * 0.8;
      fit.makeScale(reach, max.y, reach);
      hits.setMatrixAt(i, poseOf(mushroom, shareOf(mushroom), pose).multiply(fit));
    }
    hits.instanceMatrix.needsUpdate = true;
    hits.computeBoundingSphere();
  };
  resize(() => 1);

  return {
    group,
    resize,
    show(sight, level) {
      for (const { crowd } of species) crowd.show(sight, level);
    },
    pick(ray) {
      const [first] = ray.intersectObject(hits);
      return first?.instanceId === undefined ? undefined : mushrooms[first.instanceId];
    },
  };
}
