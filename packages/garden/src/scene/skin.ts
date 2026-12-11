import { Color, DoubleSide, FrontSide, MeshStandardMaterial } from 'three';

/** Values that all skins of one scene share. */
export type SkinUniforms = {
  /** Size of a pixel in the garden. Fine bumps fade out when they get smaller than that. */
  readonly uPixel: { value: number };
  /** 0 by day, 1 at night. Paint can use it, for example to glow in the dark. */
  readonly uNight: { value: number };
};

export const skinUniforms = (): SkinUniforms => ({
  uPixel: { value: 0.02 },
  uNight: { value: 0 },
});

/** What a surface looks like. Plain data, so a species can describe its own. */
export type Surface = {
  /** Surfaces with the same name have to be the same surface. */
  readonly name: string;
  /**
   * A few lines of shader code. They can read `p` (the place on the shape, from
   * markParts), `r` and `a` (the same seen from above: distance from the middle
   * and angle), `w` (the place in the garden) and `s` (a random number for each
   * copy), and `uNight`. They change `c` (the colour), `H` (the height of bumps), `R` (added
   * to the roughness) and `E` (light of its own).
   */
  readonly paint: string;
  /** 0 is a mirror, 1 is chalk. */
  readonly roughness: number;
  /** Depth of the painted bumps. */
  readonly bump?: number;
  /**
   * Which sides are seen: only the front of closed shapes, both sides of open
   * ones, or thin leaves, which light shines through.
   */
  readonly sides?: 'front' | 'both' | 'thin';
  /** How much of the surrounding light the surface picks up. */
  readonly surroundings?: number;
  /** How far the rim moves up and down, differently for each copy. */
  readonly wave?: number;
};

/** A colour as it has to be written in a shader. */
export function glsl(colour: string): string {
  const { r, g, b } = new Color(colour);
  return `vec3(${[r, g, b].map((part) => part.toFixed(4)).join(', ')})`;
}

/** Random patterns: h13 is single grains, vn soft spots, fbm clouds, vor cells. */
const NOISE = `
float h13(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  return vn(p) * .54 + vn(p * 2.1 + 7.) * .29 + vn(p * 4.3 + 19.) * .17;
}
vec3 vor(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float closest = 9., second = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 o = vec2(h13(vec3(i + g, 3.)), h13(vec3(i + g, 8.)));
    float d = length(g + o - f);
    if (d < closest) { second = closest; closest = d; id = h13(vec3(i + g, 15.)); }
    else if (d < second) second = d;
  }
  return vec3(closest, second - closest, id);
}
vec3 bumped(vec3 position, vec3 normal, float height, float face) {
  vec3 x = dFdx(position), y = dFdy(position), r1 = cross(y, normal), r2 = cross(normal, x);
  float det = dot(x, r1) * face;
  vec3 slope = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
  return normalize(abs(det) * normal - slope);
}`;

/**
 * A surface that is painted by a few lines of shader code instead of a picture.
 * Nothing has to be downloaded, and it stays sharp at any distance. Light and
 * shadow are still worked out by Three.js.
 */
export function skin(surface: Surface, uniforms: SkinUniforms): MeshStandardMaterial {
  const {
    name,
    paint,
    roughness,
    bump = 0.02,
    sides = 'front',
    surroundings = 1,
    wave = 0,
  } = surface;
  const material = new MeshStandardMaterial({
    roughness,
    side: sides === 'front' ? FrontSide : DoubleSide,
    envMapIntensity: surroundings,
  });
  // Three.js reuses compiled shaders of equal materials. It cannot see that the
  // code below makes them different, so each skin needs a name of its own.
  material.customProgramCacheKey = () => `sporelore ${name}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aPart;
        varying vec3 vPart, vWorld;
        varying float vCopy;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPart = aPart;
        vCopy = 0.;
        vWorld = position;
        #ifdef USE_INSTANCING
          vCopy = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 437.585);
          float rim = dot(aPart.xz, aPart.xz), around = atan(aPart.z, aPart.x);
          transformed.y += ${wave.toFixed(3)} * rim * (sin(around * 3. + vCopy * 40.) + .5 * sin(around * 5. + vCopy * 90.));
          vWorld = (instanceMatrix * vec4(transformed, 1.)).xyz;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPart, vWorld;
        varying float vCopy;
        uniform float uPixel, uNight;
        float H, R;
        vec3 E;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          H = 0.;
          R = 0.;
          E = vec3(0.);
          vec3 c = diffuseColor.rgb, p = vPart, w = vWorld;
          float s = vCopy, r = length(p.xz), a = atan(p.z, p.x);
          ${paint}
          diffuseColor.rgb = max(c, 0.);
          H *= ${bump.toFixed(4)} * (1. - smoothstep(.012, .05, uPixel));
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + R, .08, 1.);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += E;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Three.js lights the back of a leaf as if it faced the ground. Light
        // shines through something so thin, so both sides are equally bright.
        ${sides === 'thin' ? 'normal *= faceDirection;' : ''}
        normal = bumped(-vViewPosition, normal, H, ${sides === 'thin' ? '1.' : 'faceDirection'});`,
      );
  };
  return material;
}
