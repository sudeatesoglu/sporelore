import { randomFrom } from '@sporelore/core';
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from 'three';
import type { Disc } from './frame.ts';

const COUNT = 150;

export type Fireflies = {
  readonly points: Points;
  blend(night: number): void;
  /** Moves them on. `size` is how many pixels one unit of the garden covers. */
  fly(seconds: number, size: number): void;
};

/**
 * Small lights that drift above the islands at night. Larger islands get more
 * of them. Each one floats and blinks in its own rhythm.
 */
/** Lines the islands up and finds the one at this distance from the start. */
function islandAt(islands: readonly Disc[], distance: number): Disc | undefined {
  let left = distance;
  for (const island of islands) {
    left -= island.radius;
    if (left <= 0) return island;
  }
  return islands.at(-1);
}

export function createFireflies(islands: readonly Disc[]): Fireflies {
  const random = randomFrom('fireflies');
  const total = islands.reduce((sum, { radius }) => sum + radius, 0);
  const places = new Float32Array(COUNT * 3);
  const rhythms = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const island = islandAt(islands, random() * total);
    if (!island) break;
    const [angle, out] = [random() * 2 * Math.PI, Math.sqrt(random()) * island.radius];
    places.set(
      [
        island.x + Math.cos(angle) * out,
        island.y + 0.8 + random() * 2.6,
        island.z + Math.sin(angle) * out,
      ],
      i * 3,
    );
    rhythms[i] = random() * 100;
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('aRhythm', new Float32BufferAttribute(rhythms, 1));

  const uniforms = { uNight: { value: 0 }, uTime: { value: 0 }, uSize: { value: 8 } };
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute float aRhythm;
        uniform float uTime, uSize;
        varying float vBlink;
        void main() {
          float s = aRhythm, t = uTime;
          vec3 drift = vec3(sin(t * .5 + s), sin(t * .8 + s * 2.) * .5, cos(t * .4 + s * 3.)) * .7;
          vBlink = .5 + .5 * sin(t * 1.7 + s * 5.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + drift, 1.);
          gl_PointSize = uSize;
        }`,
      fragmentShader: `
        uniform float uNight;
        varying float vBlink;
        void main() {
          float away = length(gl_PointCoord - .5) * 2.;
          float light = smoothstep(.35, .1, away) + pow(max(0., 1. - away), 2.) * .6;
          gl_FragColor = vec4(1., .9, .45, light * (.25 + .75 * vBlink) * uNight);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.visible = false;
  return {
    points,
    blend(night) {
      uniforms.uNight.value = night;
      points.visible = night > 0;
    },
    fly(seconds, size) {
      uniforms.uTime.value = seconds;
      uniforms.uSize.value = Math.min(14, Math.max(4, size * 0.12));
    },
  };
}
