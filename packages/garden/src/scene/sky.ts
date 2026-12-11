import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { screenColour } from './colours.ts';

/** Light in the middle of the picture, darker towards its edges. */
export const SKY = {
  day: { middle: '#e9efdf', edge: '#b4cbbf' },
  night: { middle: '#1a3a3c', edge: '#08171b' },
} as const;

export type Sky = { readonly mesh: Mesh; blend(night: number): void };

/**
 * The background, drawn first behind everything. It is one triangle that is
 * larger than the screen, so it needs no camera and is never cut off.
 */
export function createSky(): Sky {
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const uniforms = { uNight: { value: 0 } };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vScreen;
        void main() {
          vScreen = position.xy * .5 + .5;
          gl_Position = vec4(position.xy, 1., 1.);
        }`,
      fragmentShader: `
        uniform float uNight;
        varying vec2 vScreen;
        void main() {
          float out_ = smoothstep(0., .78, length((vScreen - vec2(.5, .58)) / .7));
          vec3 day = mix(${screenColour(SKY.day.middle)}, ${screenColour(SKY.day.edge)}, out_);
          vec3 night = mix(${screenColour(SKY.night.middle)}, ${screenColour(SKY.night.edge)}, out_);
          gl_FragColor = vec4(mix(day, night, uNight), 1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return {
    mesh,
    blend(night) {
      uniforms.uNight.value = night;
    },
  };
}
