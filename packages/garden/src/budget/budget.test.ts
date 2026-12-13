import { placeGarden } from '@sporelore/core';
import { Frustum, Layers, Matrix4, OrthographicCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CLOSEST, DISTANCE, TOWARDS } from '../scene/camera.ts';
import { fillScene } from '../scene/content.ts';
import { CLOSE, levelFor, MIDDLE, SHADOW_LAYER } from '../scene/detail.ts';
import { frameOf } from '../scene/frame.ts';
import { costOf } from './cost.ts';
import { sampleGarden } from './sample-garden.ts';

/**
 * What one picture of a large garden may cost. Phones from the last few years
 * draw one or two million simple triangles smoothly, and every separate draw
 * call costs them time of their own. Shadows are drawn only when something
 * has changed, but then for the same picture. Before levels of detail, this
 * garden took 17 million triangles for the picture alone.
 */
const BUDGET = {
  picture: { triangles: 1_500_000, calls: 80 },
  shadows: { triangles: 1_500_000, calls: 80 },
};

/** About as much work as the busiest accounts we have seen. */
const garden = sampleGarden(6000);
const islands = placeGarden(garden);
const { scene, bed, floor, mushrooms } = fillScene(islands, garden.collectedAt);
const sun = new Layers();
sun.enable(SHADOW_LAYER);

/** Where most mushrooms stand, for the closest look. */
const busiest = (() => {
  const [first] = [...islands].sort((a, b) => b.places.size - a.places.size);
  return new Vector3(first?.x ?? 0, 0, first?.z ?? 0);
})();

const SCREENS = { phone: [390, 844], laptop: [1440, 900] } as const;

/** Looks at the garden as the page would, with this many pixels for one unit. */
function look(screen: keyof typeof SCREENS, pixelsPerUnit?: number) {
  const [width, height] = SCREENS[screen];
  const aspect = width / height;
  const whole = frameOf(
    islands.map(({ x, z, radius }) => ({ x, y: 0, z, radius })),
    TOWARDS,
    aspect,
  );
  const half = pixelsPerUnit === undefined ? whole.halfHeight : height / 2 / pixelsPerUnit;
  const target = pixelsPerUnit === undefined ? whole.target : busiest;
  const camera = new OrthographicCamera(
    -half * aspect,
    half * aspect,
    half,
    -half,
    0.1,
    DISTANCE * 2,
  );
  camera.position.copy(target).addScaledVector(TOWARDS, DISTANCE);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const sight = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const level = levelFor(pixelsPerUnit ?? height / 2 / half);
  bed.show(sight, level);
  floor.show(sight, level);
  return costOf(scene, camera, sun);
}

describe('what a large garden costs to draw', () => {
  it('is large enough to matter', () => {
    expect(mushrooms).toHaveLength(6000);
  });

  // Each level of detail costs the most where it starts: then it is used for
  // the largest part of the garden.
  const closest = (screen: keyof typeof SCREENS) => SCREENS[screen][1] / 2 / CLOSEST;
  it.each([
    ['phone', 'the whole garden', undefined],
    ['phone', 'the middle distance', MIDDLE],
    ['phone', 'a close look', CLOSE],
    ['phone', 'the closest look', closest('phone')],
    ['laptop', 'the whole garden', undefined],
    ['laptop', 'the middle distance', MIDDLE],
    ['laptop', 'a close look', CLOSE],
    ['laptop', 'the closest look', closest('laptop')],
  ] as const)('stays within the budget on a %s, for %s', (screen, _, pixelsPerUnit) => {
    const { picture, shadows } = look(screen, pixelsPerUnit);
    expect(picture.triangles).toBeLessThan(BUDGET.picture.triangles);
    expect(picture.calls).toBeLessThan(BUDGET.picture.calls);
    expect(shadows.triangles).toBeLessThan(BUDGET.shadows.triangles);
    expect(shadows.calls).toBeLessThan(BUDGET.shadows.calls);
  });
});
