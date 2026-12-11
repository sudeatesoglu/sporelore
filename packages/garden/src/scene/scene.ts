import { familiesOf, type PlacedIsland, threadsOf } from '@sporelore/core';
import { NeutralToneMapping, PCFShadowMap, Raycaster, Scene, Vector2, WebGLRenderer } from 'three';
import { createView } from './camera.ts';
import { createFloor } from './floor/floor.ts';
import { heightOf } from './floor/planting.ts';
import { Change, shareOf } from './focus.ts';
import { addDaylight } from './light.ts';
import { growIsland } from './mushrooms/grow.ts';
import { createMushrooms } from './mushrooms/mushrooms.ts';
import { watchPointer } from './pointer.ts';
import { release } from './release.ts';
import type { SkinUniforms } from './skin.ts';
import { createThreads } from './threads.ts';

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
  // Nothing in the garden moves, so its shadows are drawn once and kept.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  const uniforms: SkinUniforms = { uPixel: { value: 0.02 } };
  const mushrooms = islands.flatMap(growIsland);
  const bed = createMushrooms(mushrooms, uniforms);
  const work = islands.map(({ island }) => island);
  const threads = createThreads(
    threadsOf(work),
    new Map(mushrooms.map((mushroom) => [mushroom.eventId, mushroom])),
  );
  scene.add(createFloor(islands, collectedAt, uniforms), bed.group);
  if (threads.mesh) scene.add(threads.mesh);
  const reach = islands.reduce(
    (most, { x, z, radius }) => Math.max(most, Math.hypot(x, z) + radius + 2),
    1,
  );
  const small = host.clientWidth < 700;
  let removeLight = addDaylight(scene, renderer, reach, small);

  // Choosing a mushroom shows its family: the threads between them light up,
  // and other work on the same islands steps back.
  const families = familiesOf(work);
  const islandOf = new Map(
    work.flatMap(({ id, events }) => events.map((event) => [event.id, id] as const)),
  );
  const change = new Change(calm);
  let family: ReadonlySet<string> | undefined;
  let familyIslands: ReadonlySet<string> = new Set();
  let resizing = false;
  const shown = new Map<string, number>();
  let before = new Map<string, number>();
  const choose = (id: string | undefined) => {
    const next = id === undefined ? undefined : families.get(id);
    if (next === family) return;
    family = next;
    familyIslands = new Set([...(family ?? [])].flatMap((one) => islandOf.get(one) ?? []));
    threads.light(family);
    before = new Map(shown);
    change.begin(browser.performance.now());
    resizing = true;
    redraw();
  };

  const ray = new Raycaster();
  const point = new Vector2();
  const stopWatching = watchPointer(canvas, {
    find(x, y) {
      point.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
      ray.setFromCamera(point, view.camera);
      return bed.pick(ray)?.eventId;
    },
    choose,
  });

  // A picture is only drawn when something has changed. A garden that nobody
  // touches costs no battery.
  let next = 0;
  let flowing = 0;
  const draw = () => {
    next = 0;
    const now = browser.performance.now();
    if (view.update()) redraw();
    if (resizing) {
      const done = change.progress(now);
      bed.resize((mushroom) => {
        const goal = shareOf(mushroom, family, familyIslands, (id) => islandOf.get(id));
        const from = before.get(mushroom.eventId) ?? 1;
        const share = from + (goal - from) * done;
        shown.set(mushroom.eventId, share);
        return share;
      });
      renderer.shadowMap.needsUpdate = true;
      resizing = done < 1;
      if (resizing) redraw();
    }
    // Light runs along the threads of a chosen family, and only then: a garden
    // that keeps moving would keep using the battery.
    // Half as many pictures are enough for that.
    if (family && !calm) {
      threads.flow(now / 1000);
      flowing ||= browser.setTimeout(() => {
        flowing = 0;
        redraw();
      }, 1000 / 30);
    }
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
      stopWatching();
      canvas.removeEventListener('webglcontextrestored', restore);
      browser.cancelAnimationFrame(next);
      browser.clearTimeout(flowing);
      view.dispose();
      removeLight();
      release(scene);
      renderer.dispose();
      // Browsers allow only a few 3D canvases at a time and would keep this one
      // until the memory is cleaned up some day.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
