import { glsl, type Surface } from '../skin.ts';
import type { PlantKind } from './planting.ts';

const MOSS_ON_STONE = '#6f8f3a';

/** Every surface of the forest floor. */
export const FLOOR: Readonly<Record<'moss' | 'soil' | PlantKind, Surface>> = {
  // Moss with patches of bare earth.
  moss: {
    name: 'moss',
    paint: `float n = fbm(w * 1.1), m = fbm(w * 6.), f = vn(w * 26.);
      c *= .62 + .5 * m + .18 * f;
      c = mix(c, ${glsl('#6a4a2e')} * (.55 + .7 * m), smoothstep(.5, .66, n) * .7);
      c *= mix(.6, 1., smoothstep(-.3, -.02, p.y));
      H = m * 1.2 + f * .15;`,
    roughness: 1,
    bump: 0.07,
    surroundings: 0.4,
  },
  // Layers of soil with pebbles, darker towards the bottom.
  soil: {
    name: 'soil',
    paint: `float n = fbm(vec3(w.xz * 1.8, w.y * 5.)), f = fbm(w * 7.);
      c *= .5 + .6 * n + .4 * f;
      vec3 v = vor(vec2(w.x + w.z * 1.3, w.y * 1.4) * 3.2);
      float size = .08 + .16 * fract(v.z * 37.);
      float pebble = smoothstep(size, size * .7, v.x) * step(.8, v.z);
      c = mix(c, ${glsl('#8d857a')} * (.6 + .5 * f), pebble);
      c *= mix(1., .55, smoothstep(-.6, -4., p.y));
      H = pebble * 1.4 + f;`,
    roughness: 1,
    bump: 0.08,
    surroundings: 0.25,
  },
  grass: {
    name: 'grass',
    paint: 'c *= .5 + .95 * p.y + .3 * s;',
    roughness: 0.85,
    sides: 'thin',
    surroundings: 0.4,
  },
  fern: {
    name: 'fern',
    paint: 'c *= (.65 + .6 * fbm(p * 3. + s * 30.)) * .62;',
    roughness: 0.8,
    sides: 'thin',
  },
  // A dark vein along the middle.
  leaf: {
    name: 'leaf',
    paint: `c *= .4 + .5 * fbm(p * 3. + s * 30.);
      c *= mix(.55, 1., smoothstep(0., .08, abs(p.z)));`,
    roughness: 0.8,
    sides: 'thin',
  },
  stone: {
    name: 'stone',
    paint: `float n = fbm(w * 6.);
      c *= .6 + .7 * n;
      c = mix(c, ${glsl(MOSS_ON_STONE)}, smoothstep(.5, .65, fbm(w * 2.5)) * .6);
      H = n;`,
    roughness: 0.95,
    bump: 0.05,
  },
};
