import { glsl } from '../../skin.ts';
import type { Look } from '../look.ts';
import { type CapSize, cap, gills, skirt, stem } from '../shapes.ts';
import { GILLS, VEIL } from '../surfaces.ts';

/** Tall, with brown scales around a dark middle and a stem like snakeskin. */
export const parasol: Look = {
  colours: ['#6d4a30', '#7b583a', '#5f402a'],
  build(detail) {
    const size: CapSize = { radius: 0.56, at: 1.02, height: 0.2 };
    return [
      {
        shape: cap('umbrella', size, { detail }),
        surface: {
          name: 'parasol cap',
          paint: `
            vec3 v = vor(p.xz * 8.5 + s * 20.);
            float n = fbm(p * 9.);
            float scale = smoothstep(.1, .2, v.y) * step(r * .95 + (v.z - .5) * .75, .62);
            scale = max(scale, smoothstep(.24, .17, r + n * .06));
            c = mix(${glsl('#e9dcc2')} * (.8 + .3 * n), c * (.65 + .5 * n), scale);
            H = scale * .8 + n * .4;`,
          roughness: 0.85,
          bump: 0.035,
          sides: 'both',
          wave: 0.03,
        },
      },
      {
        shape: gills(size, 0.07, 0.05, { detail }),
        surface: GILLS,
        colour: '#f3ecdc',
        seenUntil: 1,
      },
      {
        shape: stem({ bottom: 0.055, top: 0.04, height: 1, foot: 1.9, curve: 0.04 }, { detail }),
        surface: {
          name: 'parasol stem',
          paint: `
            float bands = abs(fract(p.y * 8. + sin(a * 4.) * .22 + vn(p * 9.) * .35) - .5) * 2.;
            c = mix(c, ${glsl('#8d6a48')}, smoothstep(.45, .7, bands) * .75);
            H = bands;`,
          roughness: 0.85,
          bump: 0.01,
          sides: 'both',
        },
        colour: '#e6d8bd',
      },
      { shape: skirt(0.046, 0.76, 0.07, detail), surface: VEIL, colour: '#e9dcc4' },
    ];
  },
};
