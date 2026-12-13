import {
  Color,
  DirectionalLight,
  HemisphereLight,
  PMREMGenerator,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SHADOW_LAYER } from './detail.ts';

/** Sharp enough for a fern's shadow, and not too much for a phone. */
const SHADOW_SIZE = { large: 4096, small: 2048 };

type Mood = {
  readonly sky: string;
  readonly ground: string;
  readonly around: number;
  readonly sun: string;
  readonly sunlight: number;
  readonly reflections: number;
};

/**
 * By day, a warm sun: together with the sky, surfaces get about as much light as
 * makes them look like the colour they were given. More would turn red into
 * neon. At night, a cool moon and a blue sky, dim enough for glowing things to
 * stand out. Most light on a surface comes from its surroundings (the
 * reflections), so those decide how dark the night is.
 */
export const DAY: Mood = {
  sky: '#fff8e8',
  ground: '#8d8468',
  around: 0.95,
  sun: '#fff0dc',
  sunlight: 2,
  reflections: 0.4,
};
export const NIGHT: Mood = {
  sky: '#86acc4',
  ground: '#2c4a48',
  around: 0.42,
  sun: '#a9c8ff',
  sunlight: 0.45,
  reflections: 0.035,
};

export type Light = {
  /** 0 is day, 1 is night, and everything between is dusk. */
  blend(night: number): void;
  remove(): void;
};

/**
 * Sun or moon with shadows, a sky, and soft light from all around so that wet
 * surfaces have something to reflect.
 */
export function addLight(
  scene: Scene,
  renderer: WebGLRenderer,
  reach: number,
  small: boolean,
): Light {
  const sky = new HemisphereLight();
  const sun = new DirectionalLight();
  sun.position.set(-0.6 * reach, 1.2 * reach, 0.7 * reach);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? SHADOW_SIZE.small : SHADOW_SIZE.large);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const { camera } = sun.shadow;
  // The sun sees the simple shapes that are kept for shadows.
  camera.layers.enable(SHADOW_LAYER);
  [camera.left, camera.right, camera.top, camera.bottom] = [-reach, reach, reach, -reach];
  [camera.near, camera.far] = [0.1, reach * 4];
  scene.add(sky, sun, sun.target);

  const room = new RoomEnvironment();
  const generator = new PMREMGenerator(renderer);
  const surroundings = generator.fromScene(room, 0.04);
  generator.dispose();
  room.dispose();
  scene.environment = surroundings.texture;

  const [from, to] = [new Color(), new Color()];
  const mix = (day: string, night: string, share: number, into: Color) =>
    into.copy(from.set(day)).lerp(to.set(night), share);
  const between = (day: number, night: number, share: number) => day + (night - day) * share;

  const light: Light = {
    blend(night) {
      mix(DAY.sky, NIGHT.sky, night, sky.color);
      mix(DAY.ground, NIGHT.ground, night, sky.groundColor);
      sky.intensity = between(DAY.around, NIGHT.around, night);
      mix(DAY.sun, NIGHT.sun, night, sun.color);
      sun.intensity = between(DAY.sunlight, NIGHT.sunlight, night);
      scene.environmentIntensity = between(DAY.reflections, NIGHT.reflections, night);
    },
    remove() {
      scene.remove(sky, sun, sun.target);
      scene.environment = null;
      surroundings.dispose();
      sun.dispose();
      sky.dispose();
    },
  };
  light.blend(0);
  return light;
}
