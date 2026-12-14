import { LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { cuts, type Detail } from '../../detail.ts';
import { bend, join, markParts } from '../../geometry.ts';
import type { Surface } from '../../skin.ts';
import type { Look, Part } from '../look.ts';
import { type CapSize, cap, gills, skirt, stem, warts } from '../shapes.ts';
import { GILLS, STEM, VEIL } from '../surfaces.ts';

// Three close relatives. All of them break out of a white skin. Its rests stay
// on the cap as warts, on the stem as a skirt and around the foot.

/** Smooth and a little sticky, lighter and finely lined at the rim. */
const CAP: Surface = {
  name: 'amanita cap',
  paint: `
    float n = fbm(p * 5. + s * 30.);
    c *= .78 + .42 * n;
    c = mix(c * .72, c, smoothstep(0., .55, r));
    c = mix(c, c * vec3(1.1, 1.5, 1.1) + vec3(.03, .012, 0.), smoothstep(.72, 1., r) * .6);
    float lines = sin(a * 64.) * smoothstep(.8, .92, r) * smoothstep(1.02, .95, r);
    H = n * .5 + lines * .1;
    R = (n - .5) * .25;`,
  roughness: 0.34,
  bump: 0.03,
  sides: 'both',
  wave: 0.018,
};

function warted(seed: string, detail: Detail): readonly Part[] {
  const size: CapSize = { radius: 0.5, at: 0.74, height: 0.25 };
  const rings = [0, 1, 2].map((i) =>
    new TorusGeometry(0.13 - i * 0.018, 0.016, cuts(5, detail), cuts(18, detail, 6))
      .rotateX(Math.PI / 2)
      .translate(0, 0.06 + i * 0.05, 0),
  );
  return [
    { shape: cap('convex', size, { detail }), surface: CAP },
    { shape: gills(size, 0.07, 0.07, { detail }), surface: GILLS, colour: '#f5efdf', seenUntil: 1 },
    {
      shape: stem({ bottom: 0.085, top: 0.062, height: 0.72, foot: 1.7 }, { detail }),
      surface: STEM,
      colour: '#f1e9d8',
    },
    {
      shape: join([
        skirt(0.068, 0.56, 0.1, detail),
        ...rings,
        warts(size, 46, 0.038, seed, detail),
      ]),
      surface: VEIL,
      colour: '#f7f1e2',
    },
  ];
}

export const flyAgaric: Look = {
  colours: ['#b0150d', '#c22a10', '#a30f0f', '#cf4415'],
  build: (detail) => warted('fly agaric', detail),
};

export const pantherCap: Look = {
  colours: ['#6f5238', '#7f6042', '#5d4430'],
  build: (detail) => warted('panther cap', detail),
};

/** No warts: the skin stays behind in one piece, as a white bag around the foot. */
export const caesarsMushroom: Look = {
  colours: ['#dd6a12', '#e58a1a', '#d2560f'],
  build(detail) {
    const size: CapSize = { radius: 0.5, at: 0.72, height: 0.3 };
    const outline = [
      new Vector2(0.08, 0),
      new Vector2(0.16, 0.03),
      new Vector2(0.17, 0.12),
      new Vector2(0.15, 0.19),
    ];
    const bag = bend(
      markParts(new LatheGeometry(outline, cuts(22, detail, 6)), () => [0, 0, 0]),
      (corner) => {
        const torn = Math.sin(Math.atan2(corner.z, corner.x) * 5) * 0.4;
        corner.y += Math.max(0, corner.y - 0.1) * torn;
      },
    );
    return [
      { shape: cap('bun', size, { detail }), surface: CAP },
      {
        shape: gills(size, 0.07, 0.08, { detail }),
        surface: GILLS,
        colour: '#f0cf6a',
        seenUntil: 1,
      },
      {
        shape: stem({ bottom: 0.085, top: 0.07, height: 0.7, foot: 1.3, curve: 0.03 }, { detail }),
        surface: STEM,
        colour: '#f0d27a',
      },
      { shape: join([skirt(0.075, 0.54, 0.1, detail), bag]), surface: VEIL, colour: '#f4ecd9' },
    ];
  },
};
