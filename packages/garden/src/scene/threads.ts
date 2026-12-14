import type { Thread } from '@sporelore/core';
import { randomFrom } from '@sporelore/core';
import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  Mesh,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = { readonly x: number; readonly y: number; readonly z: number };

export type Threads = {
  readonly mesh: Mesh | undefined;
  /** At night they glow green, like some real mycelium. */
  blend(night: number): void;
  /** Lights the threads of a family and dims the others. Nothing given: all equal. */
  light(family: ReadonlySet<string> | undefined): void;
  /** Moves the light along the lit threads. */
  flow(seconds: number): void;
  /** Shows only threads that had grown by this moment. Nothing given: all. */
  until(moment: number | undefined): void;
};

const DAY = 86_400_000;

/** Just above the ground, so that the moss does not cover them. */
const LIFT = 0.05;
const THICKNESS = 0.026;
/** Thin and cheap: they are seen from far away. */
const AROUND = 5;

/**
 * The mycelium: threads under the forest floor between work and what it solved.
 * All threads are one mesh, so they cost a single draw call. Between islands a
 * thread arches over the water.
 */
export function createThreads(
  threads: readonly Thread[],
  places: ReadonlyMap<string, Point>,
): Threads {
  const drawn = threads.flatMap((thread) => {
    const from = places.get(thread.from);
    const to = places.get(thread.to);
    return from && to ? [{ ...thread, shape: tube(thread, from, to) }] : [];
  });
  if (drawn.length === 0) return { mesh: undefined, blend() {}, light() {}, flow() {}, until() {} };

  const shape = mergeGeometries(drawn.map(({ shape }) => shape));
  for (const { shape: one } of drawn) one.dispose();
  const lit = new BufferAttribute(new Float32Array(shape.getAttribute('position').count), 1);
  shape.setAttribute('aLit', lit);
  // When each thread grew, in days after the first one: a float of the
  // graphics card is too coarse for milliseconds since 1970.
  const origin = Math.min(...drawn.map(({ since }) => Date.parse(since)));
  const since = new Float32Array(lit.count);
  let at = 0;
  for (const { since: date, shape: one } of drawn) {
    const count = one.getAttribute('position').count;
    since.fill((Date.parse(date) - origin) / DAY, at, at + count);
    at += count;
  }
  shape.setAttribute('aSince', new BufferAttribute(since, 1));
  const uniforms = {
    uTime: { value: 0 },
    uDim: { value: 0 },
    uNight: { value: 0 },
    uUntil: { value: 1e9 },
  };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    }),
  );
  // A thread of light does not cast a shadow.
  mesh.castShadow = false;

  const counts = drawn.map(({ shape: one }) => one.getAttribute('position').count);
  return {
    mesh,
    light(family) {
      let at = 0;
      for (const [i, { from, to }] of drawn.entries()) {
        const on = family?.has(from) || family?.has(to) ? 1 : 0;
        const count = counts[i] ?? 0;
        lit.array.fill(on, at, at + count);
        at += count;
      }
      lit.needsUpdate = true;
      uniforms.uDim.value = family ? 1 : 0;
    },
    blend(night) {
      uniforms.uNight.value = night;
    },
    flow(seconds) {
      uniforms.uTime.value = seconds;
    },
    until(moment) {
      uniforms.uUntil.value = moment === undefined ? 1e9 : (moment - origin) / DAY;
    },
  };
}

function tube(thread: Thread, from: Point, to: Point): BufferGeometry {
  const random = randomFrom(`${thread.from} ${thread.to} thread`);
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const far = Math.hypot(dx, dz);
  const across = from.y !== to.y;
  const points = [0, 0.2, 0.4, 0.6, 0.8, 1].map((along) => {
    // Threads wander a little sideways, like roots.
    const aside = along > 0 && along < 1 ? (random() - 0.5) * 0.42 : 0;
    const arch = across ? Math.sin(along * Math.PI) * far * 0.25 : 0;
    return new Vector3(
      from.x + dx * along - dz * aside * Math.min(1, 1 / Math.max(far, 1e-3)),
      from.y + (to.y - from.y) * along + LIFT + arch,
      from.z + dz * along + dx * aside * Math.min(1, 1 / Math.max(far, 1e-3)),
    );
  });
  const segments = Math.max(8, Math.min(60, Math.round(far * 6)));
  const shape = new TubeGeometry(new CatmullRomCurve3(points), segments, THICKNESS, AROUND);
  shape.deleteAttribute('normal');
  return shape;
}

const VERTEX = `
attribute float aLit, aSince;
varying float vAlong, vLit, vSince;
void main() {
  vAlong = uv.x;
  vLit = aLit;
  vSince = aSince;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

/** Pale like real mycelium. A lit thread turns golden and light runs along it. */
const FRAGMENT = `
uniform float uTime, uDim, uNight, uUntil;
varying float vAlong, vLit, vSince;
void main() {
  if (vSince > uUntil) discard;
  float pulse = smoothstep(.75, 1., fract(vAlong * 2. - uTime * .5));
  vec3 pale = mix(vec3(.96, .93, .82), vec3(.4, .95, .65), uNight);
  vec3 gold = mix(vec3(1., .8, .25), vec3(1., .82, .4), uNight) + pulse * .35;
  float faint = mix(.5, .4, uNight) * mix(1., .25, uDim);
  gl_FragColor = vec4(mix(pale, gold, vLit), mix(faint, .85 + pulse * .15, vLit));
}`;
