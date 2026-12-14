import { glsl, type Surface } from '../skin.ts';

// Surfaces that many species have in common.

/** Fine lines that run from the stem to the rim. */
export const GILLS: Surface = {
  name: 'gills',
  // Far away the lines are thinner than a pixel and would flicker, so there
  // they turn into their average shade.
  paint: `
    float turns = a * 44., fine = 1. - smoothstep(.6, 2., fwidth(turns));
    float line = abs(sin(turns));
    c *= mix(.74, .55 + .42 * line, fine);
    c *= mix(.7, 1., smoothstep(.1, .6, r));
    H = line * fine;`,
  roughness: 0.9,
  bump: 0.008,
  sides: 'both',
  wave: 0.018,
};

/** Fibres along the stem, and earth at its foot. */
export const STEM: Surface = {
  name: 'stem',
  paint: `
    float n = vn(vec3(p.xz * 5., p.y * 2.5 + s * 9.)), fibres = vn(vec3(p.xz * 17., p.y * 3.));
    c *= .72 + .28 * n + .16 * fibres;
    c = mix(c, ${glsl('#5b4028')}, smoothstep(.2, 0., p.y + n * .08) * .75);
    H = fibres;`,
  roughness: 0.85,
  bump: 0.012,
  sides: 'both',
};

/** Soft white rests of the skin that a young mushroom breaks through. */
export const VEIL: Surface = {
  name: 'veil',
  paint: `
    float n = fbm(w * 9.);
    c *= .82 + .28 * n;
    H = n;`,
  roughness: 0.9,
  bump: 0.03,
  sides: 'both',
};
