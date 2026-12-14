import { randomFrom } from '@sporelore/core';
import {
  Box3,
  Frustum,
  Matrix4,
  NeutralToneMapping,
  OrthographicCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { addLight } from './light.ts';
import { type Mushroom, naturalColour } from './mushrooms/grow.ts';
import { LOOKS, type LookId } from './mushrooms/looks.ts';
import { createMushrooms } from './mushrooms/mushrooms.ts';
import { release } from './release.ts';
import { skinUniforms } from './skin.ts';

const TOWARDS = new Vector3(0.3, 0.42, 1).normalize();

/**
 * Draws pictures of the species: three of each, to show how much they differ.
 * All pictures come from one 3D canvas, because browsers allow only a few.
 */
export function drawPortraits(
  looks: readonly LookId[],
  page: Document,
  { width, height }: { readonly width: number; readonly height: number },
): Map<LookId, HTMLCanvasElement> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setSize(width, height, false);

  const pictures = new Map<LookId, HTMLCanvasElement>();
  for (const look of looks) {
    const scene = new Scene();
    const uniforms = skinUniforms();
    const light = addLight(scene, renderer, 4, true);
    const bed = createMushrooms(threeOf(look), uniforms);
    scene.add(bed.group);

    const { camera, pixel } = closeUp(new Box3().setFromObject(bed.group), width, height);
    uniforms.uPixel.value = pixel;
    // A picture is a close look at all three.
    bed.show(
      new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      ),
      0,
    );
    renderer.render(scene, camera);
    const picture = page.createElement('canvas');
    [picture.width, picture.height] = [width, height];
    picture.getContext('2d')?.drawImage(renderer.domElement, 0, 0);
    pictures.set(look, picture);

    light.remove();
    release(scene);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return pictures;
}

function threeOf(look: LookId): Mushroom[] {
  const random = randomFrom(`portrait of ${look}`);
  // A button has no colour of its own, only that of what it will become.
  const colours = LOOKS[look].colours.length > 0 ? LOOKS[look] : LOOKS['fly-agaric'];
  const still = look === 'turkey-tail';
  const apart = widthOf(look) * 1.1;
  return [-1, 0, 1].map((side) => ({
    eventId: `${look} ${side}`,
    look,
    x: side * apart,
    y: 0,
    z: 0,
    size: 1 - Math.abs(side) * (0.1 + random() * 0.2),
    turn: still ? 0 : random() * 2 * Math.PI,
    tilt: still ? 0 : (random() - 0.5) * 0.26,
    colour: naturalColour(colours, random),
  }));
}

function widthOf(look: LookId): number {
  const box = new Box3();
  for (const { shape } of LOOKS[look].build(1)) {
    shape.computeBoundingBox();
    if (shape.boundingBox) box.union(shape.boundingBox);
  }
  return box.max.x - box.min.x;
}

/** A camera that sees the whole box and nothing more. */
function closeUp(
  box: Box3,
  width: number,
  height: number,
): { readonly camera: OrthographicCamera; readonly pixel: number } {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const middle = box.getCenter(new Vector3());
  camera.position.copy(middle).addScaledVector(TOWARDS, 50);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  let [across, up] = [0, 0];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const corner = new Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
        across = Math.max(across, Math.abs(corner.x));
        up = Math.max(up, Math.abs(corner.y));
      }
    }
  }
  const half = Math.max(up, (across * height) / width);
  camera.top = half;
  camera.bottom = -half;
  camera.right = (half * width) / height;
  camera.left = -camera.right;
  camera.updateProjectionMatrix();
  return { camera, pixel: (2 * half) / height };
}
