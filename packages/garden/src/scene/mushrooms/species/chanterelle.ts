import { markParts } from '../../geometry.ts';
import type { Look } from '../look.ts';
import { turned } from '../shapes.ts';

const WIDE = 0.5;

/** A golden funnel. The folds on its outside run down into the stem. */
export const chanterelle: Look = {
  colours: ['#e8a41f', '#f0b23a', '#db9417'],
  build: (detail) => [
    {
      shape: markParts(
        turned(
          [
            [0.47, 0.6],
            [WIDE, 0.635],
            [0.44, 0.655],
            [0.3, 0.6],
            [0.14, 0.5],
            [0, 0.42],
          ],
          12,
          44,
          detail,
          8,
        ),
        (x, y, z) => [x / WIDE, y, z / WIDE],
      ),
      surface: {
        name: 'chanterelle',
        paint: `
          float n = fbm(p * 5. + s * 30.);
          c *= .72 + .5 * n;
          c = mix(c * .8, c, smoothstep(0., .5, r));
          c = mix(c, c * 1.25 + .02, smoothstep(.85, 1., r));
          H = n * .6;`,
        roughness: 0.62,
        bump: 0.03,
        sides: 'both',
        wave: 0.035,
      },
    },
    {
      shape: markParts(
        turned(
          [
            [0.1, -0.02],
            [0.1, 0.12],
            [0.15, 0.33],
            [0.29, 0.5],
            [0.485, 0.62],
          ],
          10,
          44,
          detail,
          8,
        ),
        (x, y, z) => [x / WIDE, y, z / WIDE],
      ),
      surface: {
        name: 'chanterelle folds',
        paint: `
          float folds = abs(sin(a * 13. + sin(p.y * 9.) * .8));
          c *= .6 + .45 * folds;
          H = folds;`,
        roughness: 0.75,
        bump: 0.03,
        sides: 'both',
        wave: 0.035,
      },
      colour: '#e9b455',
    },
  ],
};
