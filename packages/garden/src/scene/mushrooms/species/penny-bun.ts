import { glsl } from '../../skin.ts';
import type { Look } from '../look.ts';
import { type CapSize, cap, gills, stem } from '../shapes.ts';

/** Like a loaf of bread on a fat stem. It has pores instead of gills. */
export const pennyBun: Look = {
  colours: ['#7a4824', '#8b5a2e', '#693a1c', '#9a6a3a'],
  build(detail) {
    const size: CapSize = { radius: 0.5, at: 0.52, height: 0.33 };
    return [
      {
        shape: cap('bun', size, { detail }),
        surface: {
          name: 'penny bun cap',
          paint: `
            float n = fbm(p * 4. + s * 30.);
            c *= .62 + .7 * n;
            c = mix(c, ${glsl('#d9b98a')}, smoothstep(.9, 1., r) * .65);
            H = fbm(p * 7. + s * 9.) * .9;
            R = (n - .5) * .3;`,
          roughness: 0.46,
          bump: 0.05,
          sides: 'both',
          wave: 0.016,
        },
      },
      {
        shape: gills(size, 0.13, 0.02, { detail }),
        surface: {
          name: 'pores',
          paint: 'c *= .75 + .35 * vn(vec3(p.xz * 70., 1.));',
          roughness: 0.9,
          sides: 'both',
        },
        colour: '#d8c98e',
        seenUntil: 1,
      },
      {
        shape: stem(
          { bottom: 0.21, top: 0.13, height: 0.52, foot: 1.12, curve: 0.015 },
          { around: 18, detail },
        ),
        surface: {
          // A fine net lies over the stem.
          name: 'penny bun stem',
          paint: `
            vec3 v = vor(vec2(a * 3.2, p.y * 9.));
            float net = smoothstep(.16, .04, v.y);
            float n = fbm(p * 4.);
            c *= .78 + .35 * n;
            c = mix(c, ${glsl('#b98d5d')}, net * .45 + smoothstep(.5, 0., p.y) * .25);
            H = net;`,
          roughness: 0.8,
          bump: 0.012,
          sides: 'both',
        },
        colour: '#e6d5b4',
      },
    ];
  },
};
