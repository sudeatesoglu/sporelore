import { randomFrom } from '@sporelore/core';
import {
  type BufferGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Quaternion,
  SplineCurve,
  Vector2,
  Vector3,
} from 'three';
import { cuts, type Detail } from '../detail.ts';
import { bend, join, markParts } from '../geometry.ts';

type Point = readonly [out: number, up: number];

/**
 * Half outlines of caps, from the rim up to the middle. Both numbers are shares:
 * of the cap's radius and of its height.
 */
const CAPS = {
  convex: [
    [0.9, -0.12],
    [0.98, -0.1],
    [1, 0.04],
    [0.95, 0.3],
    [0.8, 0.6],
    [0.58, 0.83],
    [0.3, 0.96],
    [0, 1],
  ],
  bun: [
    [0.84, -0.16],
    [0.95, -0.14],
    [1, 0.06],
    [0.97, 0.36],
    [0.84, 0.69],
    [0.6, 0.9],
    [0.3, 0.98],
    [0, 1],
  ],
  /** Flat with a bump in the middle. */
  umbrella: [
    [0.92, -0.1],
    [0.99, -0.07],
    [1, 0.04],
    [0.9, 0.27],
    [0.66, 0.5],
    [0.38, 0.66],
    [0.2, 0.88],
    [0.1, 0.98],
    [0, 1],
  ],
  /** Sunken in the middle. */
  dished: [
    [0.88, -0.25],
    [0.97, -0.2],
    [1, 0.08],
    [0.92, 0.55],
    [0.74, 0.85],
    [0.52, 0.86],
    [0.28, 0.62],
    [0, 0.5],
  ],
  bell: [
    [0.92, -0.04],
    [1, 0],
    [0.97, 0.2],
    [0.83, 0.55],
    [0.56, 0.85],
    [0.26, 0.97],
    [0, 1],
  ],
} as const satisfies Record<string, readonly Point[]>;

/** Turns a half outline around the middle, as on a potter's wheel. */
export function turned(
  outline: readonly Point[],
  steps: number,
  around: number,
  detail: Detail = 1,
  /** The fewest sides around: a stem a pixel or two wide can have three. */
  fewest = 5,
): LatheGeometry {
  const points = new SplineCurve(outline.map(([out, up]) => new Vector2(out, up)))
    .getPoints(cuts(steps, detail, 2))
    // A radius of exactly 0 gives triangles without a surface and broken light.
    .map(({ x, y }) => new Vector2(Math.max(1e-4, x), y));
  return new LatheGeometry(points, cuts(around, detail, fewest));
}

/** The same with straight lines between the points. */
const folded = (outline: readonly Point[], around: number, detail: Detail): LatheGeometry =>
  new LatheGeometry(
    outline.map(([out, up]) => new Vector2(out, up)),
    cuts(around, detail, 5),
  );

export type CapSize = {
  readonly radius: number;
  /** Height of the rim above the ground. */
  readonly at: number;
  /** Height from the rim to the top. */
  readonly height: number;
};

/** Surfaces see the middle as 0 and the rim as 1, whatever the size. */
export function cap(
  form: keyof typeof CAPS,
  { radius, at, height }: CapSize,
  { steps = 12, around = 40, detail = 1 } = {},
): BufferGeometry {
  const outline = CAPS[form].map(([out, up]): Point => [out * radius, at + up * height]);
  // A large cap shows its corners sooner than a small one.
  const fewest = radius >= 0.3 ? 8 : 5;
  return markParts(turned(outline, steps, around, detail, fewest), (x, y, z) => [
    x / radius,
    (y - at) / height,
    z / radius,
  ]);
}

/** The underside of a cap, from the stem to the rim. Lines are painted on it. */
export function gills(
  { radius, at }: CapSize,
  stemRadius: number,
  depth: number,
  { around = 40, detail = 1 } = {},
): BufferGeometry {
  return markParts(
    folded(
      [
        [stemRadius, at - depth],
        [radius * 0.4, at - depth * 0.8],
        [radius * 0.78, at - depth * 0.35],
        [radius * 0.95, at - 0.01],
      ],
      around,
      detail,
    ),
    (x, _, z) => [x / radius, 0, z / radius],
  );
}

export type StemSize = {
  readonly bottom: number;
  readonly top: number;
  readonly height: number;
  /** How much thicker the foot is than the stem above it. */
  readonly foot?: number;
  readonly curve?: number;
};

export function stem(
  { bottom, top, height, foot = 1.25, curve = 0.05 }: StemSize,
  { steps = 8, around = 14, detail = 1 } = {},
): BufferGeometry {
  const straight = turned(
    [
      [bottom * foot * 0.8, -0.02],
      [bottom * foot, height * 0.07],
      [bottom, height * 0.24],
      [(bottom + top) / 2, height * 0.55],
      [top, height * 0.86],
      [top * 1.12, height],
    ],
    steps,
    around,
    detail,
    3,
  );
  markParts(straight, (x, y, z) => {
    const radius = Math.hypot(x, z) || 1;
    return [x / radius, y / height, z / radius];
  });
  return bend(straight, (corner) => {
    corner.x += curve * Math.sin((Math.max(0, corner.y) / height) * Math.PI);
  });
}

/** The skirt that the veil leaves on a stem. */
export function skirt(
  radius: number,
  at: number,
  width: number,
  detail: Detail = 1,
): BufferGeometry {
  const flat = folded(
    [
      [radius * 0.98, at + 0.02],
      [radius + width * 0.5, at],
      [radius + width, at - width * 0.75],
      [radius + width * 0.9, at - width * 0.8],
    ],
    24,
    detail,
  );
  return bend(
    markParts(flat, () => [0, 0, 0]),
    (corner) => {
      const angle = Math.atan2(corner.z, corner.x);
      const out = Math.max(0, Math.hypot(corner.x, corner.z) - radius);
      corner.y += out * (Math.sin(angle * 7) * 0.14 + Math.sin(angle * 3 + 1) * 0.18);
    },
  );
}

/** Rests of the veil on a convex cap: more and larger ones towards the middle. */
export function warts(
  { radius, at, height }: CapSize,
  count: number,
  size: number,
  seed: string,
  detail: Detail = 1,
): BufferGeometry {
  const random = randomFrom(seed);
  const upwards = new Vector3(0, 1, 0);
  // Seen from far, a few larger dots read as the same white spots.
  const shown = cuts(count, detail, 6);
  const grown = size * Math.sqrt(count / shown);
  return join(
    Array.from({ length: shown }, (_, i) => {
      const out = Math.min(0.95, Math.sqrt((i + 0.4) / shown) * 0.97);
      // Turning by the golden angle spreads them evenly, like seeds in a sunflower.
      const angle = i * 2.39996 + random() * 0.7;
      const up = Math.sqrt(1 - out * out * 0.97);
      const outwards = new Vector3(
        (Math.cos(angle) * out) / radius,
        (up / height) * 0.9,
        (Math.sin(angle) * out) / radius,
      ).normalize();

      const wide = grown * (1.15 - out * 0.55) * (0.6 + random() * 0.8);
      const wart = bend(new IcosahedronGeometry(wide, detail < 1 ? 0 : 1), (corner) => {
        const rough = 0.8 + 0.4 * Math.sin(corner.x * 190 + corner.z * 130 + out * 40);
        corner.x *= rough;
        corner.z *= rough;
      });
      return wart
        .scale(1, 0.5, 0.75 + random() * 0.5)
        .rotateY(random() * 2 * Math.PI)
        .applyQuaternion(new Quaternion().setFromUnitVectors(upwards, outwards))
        .translate(
          Math.cos(angle) * out * radius,
          at + height * up,
          Math.sin(angle) * out * radius,
        );
    }),
  );
}

/** A smaller copy that leans away from the middle. */
export const placed = (
  shape: BufferGeometry,
  { size = 1, lean = 0, towards = 0, x = 0, y = 0, z = 0 },
): BufferGeometry =>
  shape.clone().scale(size, size, size).rotateZ(-lean).rotateY(towards).translate(x, y, z);

/**
 * Several mushrooms that grow from one spot: a straight one and smaller ones
 * leaning out around it. The same seed gives the same crowd, so caps and stems
 * can be bunched one after the other and still fit together.
 */
export function bunch(shape: BufferGeometry, seed: string, count: number): BufferGeometry {
  const random = randomFrom(seed);
  return join(
    Array.from({ length: count }, (_, i) => {
      const angle = i * 2.4 + random() * 0.6;
      const lean = 0.22 + random() * 0.25;
      if (i === 0) return placed(shape, {});
      return placed(shape, {
        size: 0.55 + random() * 0.35,
        lean,
        towards: -angle,
        x: Math.cos(angle) * 0.07,
        z: Math.sin(angle) * 0.07,
      });
    }),
  );
}
