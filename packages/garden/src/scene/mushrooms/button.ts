import { SphereGeometry } from 'three';
import { cuts } from '../detail.ts';
import { bend, markParts } from '../geometry.ts';
import { glsl } from '../skin.ts';
import type { Look } from './look.ts';

/**
 * Work that is still open: a young mushroom, closed under its veil. The colour
 * of the species it will become already shows at the top.
 */
export const button: Look = {
  colours: [],
  build(detail) {
    const egg = markParts(
      new SphereGeometry(1, cuts(30, detail, 8), cuts(20, detail, 5)),
      (x, y, z) => [x, (y + 1) / 2, z],
    );
    bend(egg, (corner) => {
      const up = (corner.y + 1) / 2;
      const wide = 0.22 * (1 + 0.12 * (1 - up));
      corner.set(corner.x * wide, up * 0.5 - 0.04, corner.z * wide);
    });
    return [
      {
        shape: egg,
        surface: {
          name: 'button',
          paint: `
            float n = fbm(p * 5. + s * 30.);
            float open = smoothstep(.83, .9, p.y + n * .3);
            c = mix(${glsl('#efe6d3')} * (.72 + .4 * n), c * (.8 + .4 * n), open);
            H = n * .9 - open * .6;
            R = -open * .35;`,
          roughness: 0.85,
          bump: 0.05,
        },
      },
    ];
  },
};
