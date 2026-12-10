import { Color, Group, type Material } from 'three';
import { copies } from '../copies.ts';
import { type SkinUniforms, type Surface, skin } from '../skin.ts';
import type { Mushroom } from './grow.ts';
import { LOOKS } from './looks.ts';

/**
 * Draws mushrooms. All of one species are copies of the same few shapes, so a
 * garden costs the same number of draw calls however many grow in it.
 */
export function createMushrooms(mushrooms: readonly Mushroom[], uniforms: SkinUniforms): Group {
  const group = new Group();
  const skins = new Map<string, Material>();
  const skinOf = (surface: Surface): Material => {
    const known = skins.get(surface.name);
    if (known) return known;
    const made = skin(surface, uniforms);
    skins.set(surface.name, made);
    return made;
  };

  for (const [id, list] of Map.groupBy(mushrooms, ({ look }) => look)) {
    for (const { shape, surface, colour } of LOOKS[id]?.build() ?? []) {
      const fixed = colour === undefined ? undefined : new Color(colour);
      group.add(
        copies(
          shape,
          skinOf(surface),
          fixed ? list.map((mushroom) => ({ ...mushroom, colour: fixed })) : list,
        ),
      );
    }
  }
  return group;
}
