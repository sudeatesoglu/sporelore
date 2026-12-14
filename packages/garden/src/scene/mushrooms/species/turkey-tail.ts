import { randomFrom } from '@sporelore/core';
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  type Vector3,
} from 'three';
import { cuts, type Detail } from '../../detail.ts';
import { bend, join, markParts } from '../../geometry.ts';
import { glsl, type Surface } from '../../skin.ts';
import type { Look } from '../look.ts';
import { turned } from '../shapes.ts';

// The mushroom grows as shelves around an old stump. Somebody lives in there:
// a release is the moment when others can move in.

const HEIGHT = 1.5;

/**
 * Old wood is not round: fine ridges, and roots that spread at the bottom. The
 * door stands between two roots.
 */
const knotty = ({ x, y, z }: Vector3): number => {
  const angle = Math.atan2(z, x);
  const roots =
    (Math.sin(angle * 5 + Math.PI) * 0.2 + Math.sin(angle * 9) * 0.06) * (1 - y / HEIGHT) ** 2;
  return 1 + roots + Math.sin(angle * 13) * 0.025 + Math.sin(angle * 3) * 0.03;
};

function trunk(detail: Detail): BufferGeometry {
  const round = turned(
    [
      [0.86, -0.03],
      [0.68, 0.16],
      [0.58, 0.5],
      [0.55, 1],
      [0.57, HEIGHT - 0.03],
      [0.53, HEIGHT],
    ],
    12,
    60,
    detail,
  );
  markParts(round, (x, y, z) => {
    const radius = Math.hypot(x, z) || 1;
    return [x / radius, y / HEIGHT, z / radius];
  });
  return bend(round, (corner) => {
    const wide = knotty(corner);
    corner.x *= wide;
    corner.z *= wide;
  });
}

function cutTop(detail: Detail): BufferGeometry {
  const flat = new CircleGeometry(0.55, cuts(60, detail, 8)).rotateX(-Math.PI / 2);
  return bend(
    markParts(flat, (x, _, z) => [x / 0.55, 0, z / 0.55]),
    (corner) => {
      corner.y = HEIGHT - 0.01;
      const wide = knotty(corner);
      corner.x *= wide;
      corner.z *= wide;
    },
  );
}

/** Thin half discs. The surface paints its rings by the distance in `p.x`. */
function shelves(detail: Detail): BufferGeometry {
  const random = randomFrom('turkey tail');
  return join(
    Array.from({ length: 17 }, (_, i) => {
      // The front stays free for the door.
      const angle = 1.15 + (i / 17) * 4.6 + random() * 0.2;
      const at = 0.3 + ((i * 0.37) % 1) * 1.05;
      const wide = 0.2 + random() * 0.2;
      const half = markParts(
        new SphereGeometry(1, cuts(26, detail, 6), cuts(8, detail, 2), 0, Math.PI),
        (x, y, z) => [Math.hypot(x, z), y, 0],
      );
      return bend(half, (corner) => {
        const around = Math.atan2(corner.z, corner.x);
        const out = Math.hypot(corner.x, corner.z);
        corner.x *= wide * (1 + 0.07 * Math.sin(around * 7 + i));
        corner.z *= wide * 1.05;
        corner.y = corner.y * 0.04 + out * out * 0.05 * Math.sin(around * 4 + i) + out * 0.03;
      })
        .translate(0, at, 0.5 + (1 - at / HEIGHT) * 0.05)
        .rotateY(angle);
    }),
  );
}

function door(detail: Detail): BufferGeometry {
  const arch = new Shape()
    .moveTo(-0.16, 0)
    .lineTo(0.16, 0)
    .lineTo(0.16, 0.34)
    .absarc(0, 0.34, 0.16, 0, Math.PI, false);
  const planks = new ExtrudeGeometry(arch, {
    depth: 0.1,
    bevelEnabled: false,
    curveSegments: cuts(10, detail),
  });
  return markParts(planks.translate(0, 0.03, 0.6));
}

const WINDOWS = [
  { angle: 0.1, at: 1.02, out: 0.55 },
  { angle: 0.78, at: 0.66, out: 0.57 },
];

const windowFrames = (detail: Detail): BufferGeometry =>
  join(
    WINDOWS.map(({ angle, at, out }) =>
      join([
        new TorusGeometry(0.085, 0.02, cuts(6, detail), cuts(20, detail, 6)),
        new BoxGeometry(0.17, 0.016, 0.02),
        new BoxGeometry(0.016, 0.17, 0.02),
      ])
        .translate(0, at, out + 0.055)
        .rotateY(angle),
    ),
  );

const pane = (radius: number, detail: Detail): BufferGeometry =>
  new CylinderGeometry(radius, radius, 0.03, cuts(18, detail, 6)).rotateX(Math.PI / 2);

/** Two windows and the door knob. */
const lights = (detail: Detail): BufferGeometry =>
  join([
    ...WINDOWS.map(({ angle, at, out }) =>
      pane(0.08, detail)
        .translate(0, at, out + 0.04)
        .rotateY(angle),
    ),
    pane(0.018, detail).translate(0.09, 0.22, 0.71),
  ]);

const BARK: Surface = {
  name: 'bark',
  paint: `
    float f = vn(vec3(p.xz * 5.5, p.y * 1.6)), g = vn(vec3(p.xz * 15., p.y * 4.));
    float ridge = smoothstep(.35, .62, f);
    c = mix(c * .35, c * (.8 + .5 * g), ridge);
    float moss = smoothstep(.52, .66, fbm(w * 2.2) + (.35 - p.y) * .35);
    c = mix(c, ${glsl('#6f8f3a')} * (.45 + .8 * fbm(w * 9.)), moss * .9);
    H = ridge + g * .5;`,
  roughness: 0.95,
  bump: 0.07,
  sides: 'both',
};

const YEAR_RINGS: Surface = {
  name: 'year rings',
  paint: `
    float n = fbm(p * 4.);
    float rings = sin((r + n * .04) * 52.);
    c *= .75 + .35 * n - .14 * rings;
    float crack = smoothstep(.05, 0., abs(fract(a * 1.1 + .2) - .5) * r) * step(.2, r);
    c *= 1. - .65 * crack;
    H = rings * .3;`,
  roughness: 0.85,
  sides: 'both',
};

const SHELF: Surface = {
  name: 'turkey tail',
  paint: `
    float n = fbm(w * 5.), out_ = p.x + n * .07;
    float bands = sin(out_ * 31.);
    vec3 band = mix(c * 1.1, c * .42, smoothstep(-.3, .5, bands));
    band = mix(band, ${glsl('#5d6f80')}, smoothstep(.5, .95, sin(out_ * 13. + s * 6.)) * .55);
    c = mix(band, ${glsl('#d8c8a4')}, smoothstep(.95, 1.02, out_));
    H = bands * .5 + n;`,
  roughness: 0.9,
  sides: 'both',
};

const PLANKS: Surface = {
  name: 'planks',
  paint: `
    float plank = abs(fract(w.x * 4.5 - w.z * 4.5) - .5);
    c *= .75 + .5 * vn(vec3(w.xz * 9., w.y * 3.));
    c *= mix(.5, 1., smoothstep(.02, .07, plank));`,
  roughness: 0.8,
  sides: 'both',
};

const LAMP: Surface = {
  name: 'lamp light',
  paint: `E = ${glsl('#ffae33')} * (.35 + uNight * 2.);`,
  roughness: 0.4,
};

export const turkeyTail: Look = {
  colours: ['#8b6442', '#7a5548', '#a07a4a'],
  build: (detail) => [
    { shape: trunk(detail), surface: BARK, colour: '#6b4f38' },
    { shape: cutTop(detail), surface: YEAR_RINGS, colour: '#b98f5e' },
    { shape: shelves(detail), surface: SHELF },
    { shape: door(detail), surface: PLANKS, colour: '#7b4d2c' },
    { shape: windowFrames(detail), surface: PLANKS, colour: '#5a3a22' },
    { shape: lights(detail), surface: LAMP, colour: '#ffdf9a' },
  ],
};
