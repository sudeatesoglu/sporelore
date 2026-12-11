import {
  Box3,
  Color,
  CylinderGeometry,
  Group,
  type InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  type Raycaster,
} from 'three';
import { copies, poseOf } from '../copies.ts';
import { type SkinUniforms, type Surface, skin } from '../skin.ts';
import type { Mushroom } from './grow.ts';
import { LOOKS, type LookId } from './looks.ts';

export type MushroomBed = {
  readonly group: Group;
  /** The mushroom that a ray from the camera meets first. */
  pick(ray: Raycaster): Mushroom | undefined;
  /** Draws every mushroom at a share of its full size: 1 is all of it. */
  resize(shareOf: (mushroom: Mushroom) => number): void;
};

/**
 * Draws mushrooms. All of one species are copies of the same few shapes, so a
 * garden costs the same number of draw calls however many grow in it.
 */
export function createMushrooms(
  mushrooms: readonly Mushroom[],
  uniforms: SkinUniforms,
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

  const species: { list: readonly Mushroom[]; meshes: InstancedMesh[] }[] = [];
  const bounds = new Map<LookId, Box3>();
  for (const [id, list] of Map.groupBy(mushrooms, ({ look }) => look)) {
    const box = new Box3();
    const meshes = LOOKS[id].build().map(({ shape, surface, colour }) => {
      shape.computeBoundingBox();
      if (shape.boundingBox) box.union(shape.boundingBox);
      const fixed = colour === undefined ? undefined : new Color(colour);
      return copies(
        shape,
        skinOf(surface),
        fixed ? list.map((mushroom) => ({ ...mushroom, colour: fixed })) : list,
      );
    });
    bounds.set(id, box);
    species.push({ list, meshes });
    group.add(...meshes);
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
    for (const { list, meshes } of species) {
      for (const [i, mushroom] of list.entries()) {
        poseOf(mushroom, shareOf(mushroom), pose);
        for (const mesh of meshes) mesh.setMatrixAt(i, pose);
      }
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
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
    pick(ray) {
      const [first] = ray.intersectObject(hits);
      return first?.instanceId === undefined ? undefined : mushrooms[first.instanceId];
    },
  };
}
