import type { PlacedIsland } from '@sporelore/core';
import {
  type InstancedMesh,
  type Material,
  type Mesh,
  NeutralToneMapping,
  type Object3D,
  PCFShadowMap,
  Scene,
  WebGLRenderer,
} from 'three';
import { createView } from './camera.ts';
import { createFloor } from './floor/floor.ts';
import { heightOf } from './floor/planting.ts';
import { addDaylight } from './light.ts';
import type { SkinUniforms } from './skin.ts';

const SKY = 'radial-gradient(ellipse at 50% 42%, #e9efdf, #b4cbbf 78%)';

export type GardenScene = {
  /** Takes the garden off the page and gives its memory back. */
  dispose(): void;
};

/**
 * Draws the islands into an element and fills it. The element needs a size of
 * its own. `label` is what a screen reader says about the picture. Throws when
 * the browser cannot draw in 3D.
 */
export function createScene(
  host: HTMLElement,
  islands: readonly PlacedIsland[],
  collectedAt: string,
  label: string,
): GardenScene {
  const page = host.ownerDocument;
  const browser = page.defaultView ?? globalThis.window;
  const calm = browser.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = page.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%', background: SKY });
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Nothing on the floor moves, so its shadows are drawn once and kept.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  const uniforms: SkinUniforms = { uPixel: { value: 0.02 } };
  scene.add(createFloor(islands, collectedAt, uniforms));
  const reach = islands.reduce(
    (most, { x, z, radius }) => Math.max(most, Math.hypot(x, z) + radius + 2),
    1,
  );
  const small = host.clientWidth < 700;
  let removeLight = addDaylight(scene, renderer, reach, small);

  // A picture is only drawn when something has changed. A garden that nobody
  // touches costs no battery.
  let next = 0;
  const draw = () => {
    next = 0;
    if (view.update()) redraw();
    uniforms.uPixel.value = view.pixel();
    renderer.render(scene, view.camera);
  };
  const redraw = () => {
    next ||= browser.requestAnimationFrame(draw);
  };
  const view = createView(
    canvas,
    islands.map(({ island, x, z, radius }) => ({ x, y: heightOf(island.id), z, radius })),
    calm,
    redraw,
  );

  const fit = () => {
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setPixelRatio(Math.min(browser.devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    view.resize(clientWidth, clientHeight);
    // Changing its size empties the canvas, so the next picture cannot wait.
    draw();
  };
  // A phone can take the graphics card away from a page in the background.
  // Three.js sends the shapes again, but what was drawn in advance is gone.
  const restore = () => {
    removeLight();
    removeLight = addDaylight(scene, renderer, reach, small);
    renderer.shadowMap.needsUpdate = true;
    redraw();
  };
  canvas.addEventListener('webglcontextrestored', restore);
  const resizes = new ResizeObserver(fit);
  host.append(canvas);
  resizes.observe(host);

  return {
    dispose() {
      resizes.disconnect();
      canvas.removeEventListener('webglcontextrestored', restore);
      browser.cancelAnimationFrame(next);
      view.dispose();
      removeLight();
      scene.traverse(release);
      renderer.dispose();
      // Browsers allow only a few 3D canvases at a time and would keep this one
      // until the memory is cleaned up some day.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** The graphics card's memory is not cleaned up by itself. */
function release(object: Object3D): void {
  const { geometry, material } = object as Partial<Mesh>;
  geometry?.dispose();
  for (const one of [material].flat()) (one as Material | undefined)?.dispose();
  (object as Partial<InstancedMesh>).dispose?.();
}
