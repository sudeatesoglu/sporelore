import { markParts } from '../../geometry.ts';
import { glsl } from '../../skin.ts';
import type { Look } from '../look.ts';
import { stem, turned } from '../shapes.ts';
import { STEM } from '../surfaces.ts';

/** A tall white egg with curled scales. Its rim is already turning into ink. */
export const shaggyInkCap: Look = {
  colours: ['#f3ece0', '#ece2d2'],
  build(detail) {
    const [rim, height] = [0.42, 0.71];
    const egg = turned(
      [
        [0.235, rim],
        [0.25, 0.44],
        [0.245, 0.6],
        [0.225, 0.82],
        [0.175, 1],
        [0.09, 1.1],
        [0, rim + height],
      ],
      14,
      30,
      detail,
      8,
    );
    return [
      {
        shape: markParts(egg, (x, y, z) => {
          const radius = Math.hypot(x, z) || 1;
          return [x / radius, (y - rim) / height, z / radius];
        }),
        surface: {
          name: 'ink cap',
          paint: `
            float n = fbm(vec3(p.xz * 4., p.y * 6.) + s * 20.);
            vec3 v = vor(vec2(a * 2.9, p.y * 8. + s * 9.));
            float scale = smoothstep(.45, .12, v.x) * step(.3, v.z) * smoothstep(.05, .25, p.y);
            c *= .82 + .25 * n;
            c = mix(c, ${glsl('#a88357')}, scale * .55);
            c = mix(c, ${glsl('#9b7f55')}, smoothstep(.88, 1., p.y) * .8);
            float ink = p.y + n * .16;
            c = mix(${glsl('#b98f86')}, c, smoothstep(.16, .3, ink));
            c = mix(${glsl('#1d1715')}, c, smoothstep(.06, .18, ink));
            H = scale * 1.2 + n * .5;`,
          roughness: 0.8,
          bump: 0.04,
          sides: 'both',
        },
      },
      {
        shape: stem({ bottom: 0.075, top: 0.065, height: 0.6, foot: 1.3, curve: 0.02 }, { detail }),
        surface: STEM,
        colour: '#f2ebdd',
      },
    ];
  },
};
