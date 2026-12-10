import type { Material } from 'three';
import { glsl, type SkinUniforms, skin } from '../skin.ts';
import type { PlantKind } from './planting.ts';

const MOSS_ON_STONE = '#6f8f3a';

/** Every surface of the forest floor. */
export function floorSkins(uniforms: SkinUniforms): Record<'moss' | 'soil' | PlantKind, Material> {
  return {
    // Moss with patches of bare earth.
    moss: skin(
      'moss',
      `float n = fbm(w * 1.1), m = fbm(w * 6.), f = vn(w * 26.);
      c *= .62 + .5 * m + .18 * f;
      c = mix(c, ${glsl('#6a4a2e')} * (.55 + .7 * m), smoothstep(.5, .66, n) * .7);
      c *= mix(.6, 1., smoothstep(-.3, -.02, p.y));
      H = m * 1.2 + f * .15;`,
      uniforms,
      { roughness: 1, bump: 0.07, surroundings: 0.4 },
    ),
    // Layers of soil with pebbles, darker towards the bottom.
    soil: skin(
      'soil',
      `float n = fbm(vec3(w.xz * 1.8, w.y * 5.)), f = fbm(w * 7.);
      c *= .5 + .6 * n + .4 * f;
      vec3 v = vor(vec2(w.x + w.z * 1.3, w.y * 1.4) * 3.2);
      float size = .08 + .16 * fract(v.z * 37.);
      float pebble = smoothstep(size, size * .7, v.x) * step(.8, v.z);
      c = mix(c, ${glsl('#8d857a')} * (.6 + .5 * f), pebble);
      c *= mix(1., .55, smoothstep(-.6, -4., p.y));
      H = pebble * 1.4 + f;`,
      uniforms,
      { roughness: 1, bump: 0.08, surroundings: 0.25 },
    ),
    grass: skin('grass', 'c *= .5 + .95 * p.y + .3 * s;', uniforms, {
      roughness: 0.85,
      bothSides: true,
      surroundings: 0.4,
    }),
    fern: skin('fern', 'c *= (.65 + .6 * fbm(p * 3. + s * 30.)) * .62;', uniforms, {
      roughness: 0.8,
      bothSides: true,
    }),
    // A dark vein along the middle.
    leaf: skin(
      'leaf',
      `c *= .4 + .5 * fbm(p * 3. + s * 30.);
      c *= mix(.55, 1., smoothstep(0., .08, abs(p.z)));`,
      uniforms,
      { roughness: 0.8, bothSides: true },
    ),
    stone: skin(
      'stone',
      `float n = fbm(w * 6.);
      c *= .6 + .7 * n;
      c = mix(c, ${glsl(MOSS_ON_STONE)}, smoothstep(.5, .65, fbm(w * 2.5)) * .6);
      H = n;`,
      uniforms,
      { roughness: 0.95, bump: 0.05 },
    ),
  };
}
