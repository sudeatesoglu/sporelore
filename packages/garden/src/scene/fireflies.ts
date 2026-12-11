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
  /** Lets them fly only above islands that have grown; gets an island's number. */
  grow(shareOf: (island: number) => number): void;
};

/** Lines the islands up and finds the number of the one at this distance. */
function islandAt(islands: readonly Disc[], distance: number): number {
  let left = distance;
  for (const [at, island] of islands.entries()) {
    left -= island.radius;
    if (left <= 0) return at;
  }
  return islands.length - 1;
}

/**
 * Small lights that drift above the islands at night. Larger islands get more
 * of them. Each one floats and blinks in its own rhythm.
 */
export function createFireflies(islands: readonly Disc[]): Fireflies {
  const random = randomFrom('fireflies');
  const total = islands.reduce((sum, { radius }) => sum + radius, 0);
  const places = new Float32Array(COUNT * 3);
  const rhythms = new Float32Array(COUNT);
  const homes = new Int32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    homes[i] = islandAt(islands, random() * total);
    const island = islands[homes[i] ?? 0];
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
  const shown = new Float32BufferAttribute(new Float32Array(COUNT).fill(1), 1);
  shape.setAttribute('aShown', shown);

  const uniforms = { uNight: { value: 0 }, uTime: { value: 0 }, uSize: { value: 8 } };
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute float aRhythm, aShown;
        uniform float uTime, uSize;
        varying float vBlink;
        void main() {
          float s = aRhythm, t = uTime;
          vec3 drift = vec3(sin(t * .5 + s), sin(t * .8 + s * 2.) * .5, cos(t * .4 + s * 3.)) * .7;
          vBlink = .5 + .5 * sin(t * 1.7 + s * 5.);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + drift, 1.);
          gl_PointSize = uSize * aShown;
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
    grow(shareOf) {
      for (const [i, home] of homes.entries()) shown.setX(i, shareOf(home));
      shown.needsUpdate = true;
    },
  };
}
