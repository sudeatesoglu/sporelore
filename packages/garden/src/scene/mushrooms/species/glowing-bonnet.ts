import type { Look } from '../look.ts';
import { bunch, type CapSize, cap, stem } from '../shapes.ts';

/** Pale green and almost clear. It has a little light of its own, and at night a lot. */
export const glowingBonnet: Look = {
  colours: ['#b5efc6', '#c9f5d4'],
  build(detail) {
    const size: CapSize = { radius: 0.17, at: 0.7, height: 0.09 };
    const crowd = { seed: 'glowing bonnet', count: 4 };
    return [
      {
        shape: bunch(cap('bell', size, { steps: 8, around: 22, detail }), crowd.seed, crowd.count),
        surface: {
          name: 'glowing cap',
          paint: `
            c *= .8 + .25 * sin(a * 20.) * smoothstep(.15, .6, r);
            E = c * (.06 + uNight * 1.1);`,
          roughness: 0.4,
          sides: 'both',
        },
      },
      {
        shape: bunch(
          stem({ bottom: 0.022, top: 0.018, height: size.at, curve: 0.02 }, { around: 8, detail }),
          crowd.seed,
          crowd.count,
        ),
        surface: {
          name: 'glowing stem',
          paint: 'E = c * (.03 + uNight * .5 * (.35 + p.y));',
          roughness: 0.5,
          sides: 'both',
        },
        colour: '#bfeccb',
      },
    ];
  },
};
