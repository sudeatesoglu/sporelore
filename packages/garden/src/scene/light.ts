import {
  DirectionalLight,
  HemisphereLight,
  PMREMGenerator,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Sharp enough for a fern's shadow, and not too much for a phone. */
const SHADOW_SIZE = { large: 4096, small: 2048 };

/**
 * Daylight: a warm sun with shadows, a sky, and soft light from all around so
 * that wet surfaces have something to reflect. Returns what takes it away.
 */
export function addDaylight(
  scene: Scene,
  renderer: WebGLRenderer,
  reach: number,
  small: boolean,
): () => void {
  const sky = new HemisphereLight('#fff8e8', '#8d8468', 0.95);
  // Together with the sky, surfaces get about as much light as makes them look
  // like the colour they were given. More light would turn red into neon.
  const sun = new DirectionalLight('#fff0dc', 2);
  sun.position.set(-0.6 * reach, 1.2 * reach, 0.7 * reach);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? SHADOW_SIZE.small : SHADOW_SIZE.large);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  const { camera } = sun.shadow;
  [camera.left, camera.right, camera.top, camera.bottom] = [-reach, reach, reach, -reach];
  [camera.near, camera.far] = [0.1, reach * 4];
  scene.add(sky, sun, sun.target);

  const room = new RoomEnvironment();
  const generator = new PMREMGenerator(renderer);
  const surroundings = generator.fromScene(room, 0.04);
  generator.dispose();
  room.dispose();
  scene.environment = surroundings.texture;
  scene.environmentIntensity = 0.4;

  return () => {
    scene.remove(sky, sun, sun.target);
    scene.environment = null;
    surroundings.dispose();
    sun.dispose();
    sky.dispose();
  };
}
