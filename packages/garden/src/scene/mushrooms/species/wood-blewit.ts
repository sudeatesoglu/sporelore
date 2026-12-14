import { glsl, type Surface } from '../../skin.ts';
import type { Look } from '../look.ts';
import { type CapSize, cap, gills, stem } from '../shapes.ts';
import { GILLS, STEM } from '../surfaces.ts';

/** Violet, turning brown from the middle, with a wavy rim. */
export const VIOLET_CAP: Surface = {
  name: 'violet cap',
  paint: `
    float n = fbm(p * 3.5 + s * 30.);
    c *= .75 + .45 * n;
    c = mix(c, ${glsl('#8a6a5c')}, (1. - smoothstep(0., .7, r + n * .3)) * .6);
    c = mix(c, c * 1.35, smoothstep(.85, 1., r));
    H = n * .5;`,
  roughness: 0.4,
  bump: 0.03,
  sides: 'both',
  wave: 0.055,
};

export const woodBlewit: Look = {
  colours: ['#77589c', '#8c70ac', '#664a8e', '#9d83b0'],
  build(detail) {
    const size: CapSize = { radius: 0.5, at: 0.5, height: 0.2 };
    return [
      { shape: cap('convex', size, { detail }), surface: VIOLET_CAP },
      {
        shape: gills(size, 0.07, 0.09, { detail }),
        surface: GILLS,
        colour: '#a18bb8',
        seenUntil: 1,
      },
      {
        shape: stem({ bottom: 0.11, top: 0.085, height: 0.5, foot: 1.35, curve: 0.04 }, { detail }),
        surface: STEM,
        colour: '#b3a0c2',
      },
    ];
  },
};
