import { glsl } from '../../skin.ts';
import type { Look } from '../look.ts';
import { type CapSize, cap, gills, stem } from '../shapes.ts';
import { GILLS, STEM } from '../surfaces.ts';

/** Orange with darker rings, and green stains where it was touched. */
export const saffronMilkCap: Look = {
  colours: ['#c9652a', '#d67a38', '#b95826'],
  build(detail) {
    const size: CapSize = { radius: 0.48, at: 0.42, height: 0.16 };
    return [
      {
        shape: cap('dished', size, { detail }),
        surface: {
          name: 'milk cap',
          paint: `
            float n = fbm(p * 4. + s * 30.);
            float rings = sin((r + n * .07) * 38.);
            c *= .74 + .4 * n;
            c *= 1. - .3 * smoothstep(-.1, .8, rings) * smoothstep(.1, .25, r);
            c = mix(c, ${glsl('#5f7a55')}, smoothstep(.6, .72, fbm(p * 2.6 + s * 70.)) * .6);
            H = n * .6 + rings * .1;`,
          roughness: 0.42,
          bump: 0.03,
          sides: 'both',
          wave: 0.04,
        },
      },
      {
        shape: gills(size, 0.1, 0.09, { detail }),
        surface: GILLS,
        colour: '#e08a44',
        seenUntil: 1,
      },
      {
        shape: stem({ bottom: 0.1, top: 0.09, height: 0.42, foot: 1, curve: 0.02 }, { detail }),
        surface: STEM,
        colour: '#dd9f68',
      },
    ];
  },
};
