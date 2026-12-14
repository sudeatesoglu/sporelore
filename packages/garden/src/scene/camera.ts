import { OrthographicCamera, Vector3 } from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { Change } from './focus.ts';
import { type Disc, frameOf } from './frame.ts';

/** The first look: from a corner and from above, as in an isometric drawing. */
export const TOWARDS = new Vector3(1, 0.82, 1).normalize();
/** Without perspective the distance changes nothing, it only has to be outside. */
export const DISTANCE = 300;
/** Half the height of the closest view, in units of the garden. */
export const CLOSEST = 1.6;

export type View = {
  readonly camera: OrthographicCamera;
  /** Fits the picture to a window of this size. */
  resize(width: number, height: number): void;
  /** Moves on after a gesture. Returns whether the picture has changed. */
  update(): boolean;
  /** Size of a pixel in units of the garden. */
  pixel(): number;
  /** Slides the picture by this many pixels, slowly unless motion is reduced. */
  slide(right: number, down: number): void;
  /** Flies to a point of the garden and comes this many times closer. */
  goTo(point: Vector3, closer: number): void;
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
  // Like a map: dragging moves the garden, the right button (or Ctrl, Shift or
  // Cmd with dragging) turns it, and two fingers zoom and turn.
  const controls = new MapControls(camera, canvas);
  controls.listenToKeyEvents(canvas);
  controls.keyPanSpeed = 40;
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

  // A slide moves the camera and the point it looks at together, a little more
  // in every picture until it is done.
  const now = () => canvas.ownerDocument.defaultView?.performance.now() ?? 0;
  const sliding = new Change(calm, 0.45);
  const way = new Vector3();
  let gone = 1;
  const step = new Vector3();
  let [zoomFrom, zoomTo] = [1, 1];
  const slideOn = (): boolean => {
    if (gone >= 1) return false;
    const done = sliding.progress(now());
    step.copy(way).multiplyScalar(done - gone);
    controls.target.add(step);
    camera.position.add(step);
    if (zoomFrom !== zoomTo) {
      camera.zoom = zoomFrom + (zoomTo - zoomFrom) * done;
      camera.updateProjectionMatrix();
    }
    gone = done;
    return true;
  };
  const begin = () => {
    gone = 0;
    sliding.begin(now());
    onMove();
  };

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
    update: () => slideOn() || controls.update(),
    pixel: () => (camera.top - camera.bottom) / camera.zoom / height,
    slide(right, down) {
      const pixel = (camera.top - camera.bottom) / camera.zoom / height;
      camera.updateMatrixWorld();
      // Moving the picture to the right means moving the camera to the left.
      const across = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      way
        .copy(across)
        .multiplyScalar(-right * pixel)
        .addScaledVector(up, down * pixel);
      zoomFrom = zoomTo = camera.zoom;
      begin();
    },
    goTo(point, closer) {
      touched = true;
      way.copy(point).sub(controls.target);
      zoomFrom = camera.zoom;
      zoomTo = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom * closer));
      begin();
    },
    dispose() {
      controls.removeEventListener('start', start);
      controls.removeEventListener('change', onMove);
      controls.dispose();
    },
  };
}
