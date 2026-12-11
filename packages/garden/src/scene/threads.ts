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
  /** Lights the threads of a family and dims the others. Nothing given: all equal. */
  light(family: ReadonlySet<string> | undefined): void;
  /** Moves the light along the lit threads. */
  flow(seconds: number): void;
};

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
  if (drawn.length === 0) return { mesh: undefined, light() {}, flow() {} };

  const shape = mergeGeometries(drawn.map(({ shape }) => shape));
  for (const { shape: one } of drawn) one.dispose();
  const lit = new BufferAttribute(new Float32Array(shape.getAttribute('position').count), 1);
  shape.setAttribute('aLit', lit);
  const uniforms = { uTime: { value: 0 }, uDim: { value: 0 } };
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
    flow(seconds) {
      uniforms.uTime.value = seconds;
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
attribute float aLit;
varying float vAlong, vLit;
void main() {
  vAlong = uv.x;
  vLit = aLit;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

/** Pale like real mycelium. A lit thread turns golden and light runs along it. */
const FRAGMENT = `
uniform float uTime, uDim;
varying float vAlong, vLit;
void main() {
  float pulse = smoothstep(.75, 1., fract(vAlong * 2. - uTime * .5));
  vec3 colour = mix(vec3(.96, .93, .82), vec3(1., .8, .25) + pulse * .35, vLit);
  float alpha = mix(.5 * mix(1., .25, uDim), .85 + pulse * .15, vLit);
  gl_FragColor = vec4(colour, alpha);
}`;
