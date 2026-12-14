import { join, markParts } from '../../geometry.ts';
import type { Look } from '../look.ts';
import { placed, turned } from '../shapes.ts';

const WIDE = 0.32;

/** Three red cups, close to the ground. The inside is darker. */
export const scarletElfCup: Look = {
  colours: ['#c0181a', '#d22a22', '#a81420'],
  build(detail) {
    const cup = markParts(
      turned(
        [
          [0, 0.07],
          [0.17, 0.1],
          [0.29, 0.22],
          [WIDE, 0.36],
          [0.305, 0.37],
          [0.27, 0.25],
          [0.15, 0.14],
          [0, 0.11],
        ],
        16,
        30,
        detail,
        8,
      ),
      (x, y, z) => [x / WIDE, y, z / WIDE],
    );
    return [
      {
        shape: join([
          placed(cup, { lean: 0.1 }),
          placed(cup, { size: 0.62, lean: 0.4, towards: 2.1, x: 0.3, y: 0.06, z: 0.16 }),
          placed(cup, { size: 0.5, lean: 0.5, towards: 4.3, x: -0.12, y: 0.06, z: 0.34 }),
        ]),
        surface: {
          name: 'elf cup',
          paint: `
            float n = fbm(p * 5. + s * 20.);
            c *= .8 + .4 * n;
            c *= mix(.4, 1.05, smoothstep(0., .8, r));
            H = n * .3;`,
          roughness: 0.6,
          sides: 'both',
          wave: 0.02,
        },
      },
    ];
  },
};
