import { OrthographicCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { type Disc, frameOf } from './frame.ts';

/** The first look: from a corner and from above, as in an isometric drawing. */
const TOWARDS = new Vector3(1, 0.82, 1).normalize();
/** Without perspective the distance changes nothing, it only has to be outside. */
const DISTANCE = 300;
/** Half the height of the closest view, in units of the garden. */
const CLOSEST = 1.6;

export type View = {
  readonly camera: OrthographicCamera;
  /** Fits the picture to a window of this size. */
  resize(width: number, height: number): void;
  /** Moves on after a gesture. Returns whether the picture has changed. */
  update(): boolean;
  /** Size of a pixel in units of the garden. */
  pixel(): number;
  dispose(): void;
};

/** `onMove` is called when somebody starts to turn, move or zoom. */
export function createView(
  canvas: HTMLCanvasElement,
  islands: readonly Disc[],
  calm: boolean,
  onMove: () => void,
): View {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, DISTANCE * 2);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !calm;
  controls.dampingFactor = 0.08;
  // Never from straight above and never from below the islands.
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.42;
  controls.zoomToCursor = true;
  controls.minZoom = 0.7;

  let height = 1;
  let touched = false;
  const start = () => {
    touched = true;
  };
  controls.addEventListener('start', start);
  controls.addEventListener('change', onMove);

  return {
    camera,
    resize(width, newHeight) {
      height = Math.max(1, newHeight);
      const aspect = Math.max(1, width) / height;
      const { target, halfHeight } = frameOf(islands, TOWARDS, aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      controls.maxZoom = halfHeight / CLOSEST;
      // Nobody can lose the garden by moving it out of the picture.
      controls.cursor.copy(target);
      controls.maxTargetRadius = halfHeight * Math.max(1, aspect);
      if (!touched) {
        controls.target.copy(target);
        camera.position.copy(target).addScaledVector(TOWARDS, DISTANCE);
      }
      controls.update();
    },
    update: () => controls.update(),
    pixel: () => (camera.top - camera.bottom) / camera.zoom / height,
    dispose() {
      controls.removeEventListener('start', start);
      controls.removeEventListener('change', onMove);
      controls.dispose();
    },
  };
}
