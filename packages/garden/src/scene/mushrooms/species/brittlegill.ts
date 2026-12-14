import type { Look } from '../look.ts';
import { type CapSize, cap, gills, stem } from '../shapes.ts';
import { GILLS, STEM } from '../surfaces.ts';

/** A glossy, sunken cap in almost any colour, on a stem as white as chalk. */
export const brittlegill: Look = {
  colours: ['#9c2138', '#b5485a', '#6f2a52', '#6d7d45', '#c7a045', '#7f3328', '#a65f78', '#54485f'],
  build(detail) {
    const size: CapSize = { radius: 0.46, at: 0.5, height: 0.15 };
    return [
      {
        shape: cap('dished', size, { detail }),
        surface: {
          name: 'brittlegill cap',
          paint: `
            float n = fbm(p * 3. + s * 30.);
            c *= .7 + .55 * n;
            c = mix(c * .62, c, smoothstep(.05, .55, r));
            c = mix(c, c * 1.3 + .04, smoothstep(.8, 1., r) * .6);
            H = n * .4 + sin(a * 58.) * smoothstep(.8, .92, r) * smoothstep(1.02, .95, r) * .1;
            R = (n - .5) * .25;`,
          roughness: 0.33,
          bump: 0.03,
          sides: 'both',
          wave: 0.02,
        },
      },
      {
        shape: gills(size, 0.06, 0.08, { detail }),
        surface: GILLS,
        colour: '#f6f0e2',
        seenUntil: 1,
      },
      {
        shape: stem({ bottom: 0.1, top: 0.085, height: 0.5, foot: 1.05, curve: 0.02 }, { detail }),
        surface: STEM,
        colour: '#f5f0e6',
      },
    ];
  },
};
