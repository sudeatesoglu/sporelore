import type { Detail } from '../../detail.ts';
import { glsl, type Surface } from '../../skin.ts';
import type { Look, Part } from '../look.ts';
import { bunch, type CapSize, cap, gills, type StemSize, stem } from '../shapes.ts';
import { GILLS, STEM } from '../surfaces.ts';
import { VIOLET_CAP } from './wood-blewit.ts';

// Small mushrooms that grow in crowds. Commits are the most common event, so
// these shapes have fewer corners than the large ones.

type Cluster = {
  readonly count: number;
  readonly form: Parameters<typeof cap>[0];
  readonly cap: CapSize;
  readonly stem: Pick<StemSize, 'bottom' | 'top'>;
  readonly surface: Surface;
  readonly stemColour: string;
  readonly gillColour: string;
};

function cluster(seed: string, look: Cluster, detail: Detail): readonly Part[] {
  const { count, form, cap: size, stem: thickness } = look;
  return [
    {
      shape: bunch(cap(form, size, { steps: 7, around: 20, detail }), seed, count),
      surface: look.surface,
    },
    {
      shape: bunch(
        stem({ ...thickness, height: size.at, curve: 0.02 }, { steps: 6, around: 7, detail }),
        seed,
        count,
      ),
      surface: STEM,
      colour: look.stemColour,
    },
    {
      shape: bunch(gills(size, thickness.top, 0.03, { around: 16, detail }), seed, count),
      surface: GILLS,
      colour: look.gillColour,
      seenUntil: 0,
    },
  ];
}

/** Honey brown with small dark scales around the middle. */
export const honeyFungus: Look = {
  colours: ['#b27a36', '#c28d48', '#996729'],
  build: (detail) =>
    cluster(
      'honey fungus',
      {
        count: 6,
        form: 'convex',
        cap: { radius: 0.15, at: 0.4, height: 0.075 },
        stem: { bottom: 0.026, top: 0.022 },
        surface: {
          name: 'honey fungus cap',
          paint: `
          vec3 v = vor(p.xz * 11. + s * 9.);
          float n = fbm(p * 6.);
          float scales = smoothstep(.45, .15, v.x) * step(v.z, .95 - r * .75);
          c *= .8 + .4 * n;
          c = mix(c, c * .35, max(scales * .75, smoothstep(.45, .05, r) * .6));
          c = mix(c, c * 1.3, smoothstep(.85, 1., r));
          H = scales;`,
          roughness: 0.55,
          sides: 'both',
          wave: 0.012,
        },
        stemColour: '#cdb28a',
        gillColour: '#e3d2b0',
      },
      detail,
    ),
};

/** Violet all over, even the stem and the gills. */
export const amethystDeceiver: Look = {
  colours: ['#7a4d96', '#8e62a6', '#68408a'],
  build: (detail) =>
    cluster(
      'amethyst deceiver',
      {
        count: 4,
        form: 'dished',
        cap: { radius: 0.15, at: 0.34, height: 0.06 },
        stem: { bottom: 0.022, top: 0.02 },
        // The same colour as its large relative, but it is too small for waves and deep bumps.
        surface: { ...VIOLET_CAP, name: 'amethyst deceiver cap', bump: 0.01, wave: 0.012 },
        stemColour: '#8d6ba3',
        gillColour: '#8a5fa5',
      },
      detail,
    ),
};

/** Yellow like sulphur, orange in the middle, with greenish gills. */
export const sulphurTuft: Look = {
  colours: ['#d7b436', '#e2c650'],
  build: (detail) =>
    cluster(
      'sulphur tuft',
      {
        count: 7,
        form: 'convex',
        cap: { radius: 0.13, at: 0.36, height: 0.075 },
        stem: { bottom: 0.02, top: 0.018 },
        surface: {
          name: 'sulphur tuft cap',
          paint: `
          float n = fbm(p * 4. + s * 20.);
          c *= .85 + .3 * n;
          c = mix(${glsl('#b5561c')}, c, smoothstep(.05, .7, r + n * .15));
          H = n * .4;`,
          roughness: 0.5,
          sides: 'both',
          wave: 0.012,
        },
        stemColour: '#cfae4a',
        gillColour: '#9aa05a',
      },
      detail,
    ),
};

/** Grey-brown bells with lines from the top to the rim. */
export const commonBonnet: Look = {
  colours: ['#94806f', '#a88f86', '#7d6a5c', '#b59a94'],
  build: (detail) =>
    cluster(
      'common bonnet',
      {
        count: 5,
        form: 'bell',
        cap: { radius: 0.12, at: 0.44, height: 0.13 },
        stem: { bottom: 0.016, top: 0.014 },
        surface: {
          name: 'bonnet cap',
          paint: `
          float n = fbm(p * 5. + s * 20.);
          float lines = sin(a * 22.);
          c *= .85 + .3 * n;
          c *= 1. - .34 * smoothstep(0., .8, lines) * smoothstep(.2, .5, r);
          c = mix(c * .6, c, smoothstep(0., .5, r));
          c = mix(c, c * 1.35 + .03, smoothstep(.8, 1., r) * .5);
          H = lines * .3 * smoothstep(.2, .6, r);`,
          roughness: 0.5,
          sides: 'both',
        },
        stemColour: '#b7a692',
        gillColour: '#ddd0c4',
      },
      detail,
    ),
};
