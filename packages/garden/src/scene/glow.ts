import { AdditiveBlending, Color, InstancedMesh, PlaneGeometry, ShaderMaterial } from 'three';
import { poseOf, regrow } from './copies.ts';
import type { Mushroom } from './mushrooms/grow.ts';

/** What lights up the ground around it at night, and in which colour. */
const GLOWING = {
  'glowing-bonnet': { colour: '#35e08e', size: 1.9, aside: 0 },
  // The light falls out of the windows and the door, which look to the front.
  'turkey-tail': { colour: '#ffa53a', size: 3.6, aside: 0.6 },
} as const;

export type Glow = {
  readonly mesh: InstancedMesh | undefined;
  blend(night: number): void;
  /** Sizes the light with what gives it, while the garden grows. */
  grow(shareOf: (mushroom: Mushroom) => number): void;
};

/** Soft light on the ground below glowing bonnets and lit stumps. */
export function createGlow(mushrooms: readonly Mushroom[]): Glow {
  const glowing = mushrooms.flatMap((mushroom) =>
    mushroom.look in GLOWING
      ? [{ mushroom, ...GLOWING[mushroom.look as keyof typeof GLOWING] }]
      : [],
  );
  if (glowing.length === 0) return { mesh: undefined, blend() {}, grow() {} };

  const uniforms = { uNight: { value: 0 } };
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        varying vec2 vAt;
        varying vec3 vColour;
        void main() {
          vAt = uv * 2. - 1.;
          vColour = instanceColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform float uNight;
        varying vec2 vAt;
        varying vec3 vColour;
        void main() {
          float light = pow(max(0., 1. - length(vAt)), 1.6);
          gl_FragColor = vec4(vColour, light * uNight * .7);
        }`,
    }),
    glowing.length,
  );
  const grounds = glowing.map(({ mushroom, colour, size, aside }) => {
    const turn = mushroom.turn ?? 0;
    return {
      x: mushroom.x + Math.sin(turn) * aside,
      y: mushroom.y + 0.05,
      z: mushroom.z + Math.cos(turn) * aside,
      size: (mushroom.size ?? 1) * size,
      colour: new Color(colour),
    };
  });
  for (const [i, ground] of grounds.entries()) {
    mesh.setMatrixAt(i, poseOf(ground));
    mesh.setColorAt(i, ground.colour);
  }
  mesh.visible = false;
  return {
    mesh,
    blend(night) {
      uniforms.uNight.value = night;
      mesh.visible = night > 0;
    },
    grow(shareOf) {
      regrow(mesh, grounds, (i) => {
        const giver = glowing[i]?.mushroom;
        return giver ? shareOf(giver) : 1;
      });
    },
  };
}
