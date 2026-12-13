import { type EventKind, type PlacedIsland, threadsOf } from '@sporelore/core';
import {
  NeutralToneMapping,
  PCFShadowMap,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { createView } from './camera.ts';
import { createFireflies } from './fireflies.ts';
import { birthsOf } from './floor/births.ts';
import { createFloor } from './floor/floor.ts';
import { heightOf } from './floor/planting.ts';
import { Change } from './focus.ts';
import { GardenState } from './garden-state.ts';
import { createGlow } from './glow.ts';
import { addLight } from './light.ts';
import { growIsland, type Mushroom } from './mushrooms/grow.ts';
import { createMushrooms } from './mushrooms/mushrooms.ts';
import { watchPointer } from './pointer.ts';
import { release } from './release.ts';
import { skinUniforms } from './skin.ts';
import { createSky } from './sky.ts';
import { Springs } from './springs.ts';
import { createThreads } from './threads.ts';
import type { Timeline } from './timeline.ts';

export type SceneOptions = {
  /** When the garden was collected: the day the ground is drawn for. */
  readonly collectedAt: string;
  /** What a screen reader says about the picture. */
  readonly label: string;
  readonly night: boolean;
  /** Told about every choice, also one made by tapping the garden. */
  readonly onChoose: (eventId: string | undefined) => void;
};

export type GardenScene = {
  /** Chooses a piece of work and shows its family, or lets go of it. */
  choose(eventId: string | undefined): void;
  /** Lets one kind of work stand out, or none. */
  highlight(kind: EventKind | undefined): void;
  /** Where a mushroom stands in the picture, in pixels from the top left. */
  whereIs(eventId: string): { x: number; y: number } | undefined;
  /** Slides the picture by this many pixels. */
  slide(right: number, down: number): void;
  /** Moves the picture so that this piece of work is in the middle. */
  flyTo(eventId: string): void;
  /** Turns day into night or back, slowly unless motion is reduced. */
  setNight(night: boolean): void;
  /** When the work of this garden was done. */
  readonly timeline: Timeline;
  /**
   * Shows the garden as it was at a moment, or as it is now when nothing is
   * given. With `jump`,
   * everything is at once as big as it should be, without springing there.
   */
  showUntil(moment: number | undefined, jump?: boolean): void;
  /** Takes the garden off the page and gives its memory back. */
  dispose(): void;
};

/**
 * Draws the islands into an element and fills it. The element needs a size of
 * its own. Throws when the browser cannot draw in 3D.
 */
export function createScene(
  host: HTMLElement,
  islands: readonly PlacedIsland[],
  { collectedAt, label, night, onChoose }: SceneOptions,
): GardenScene {
  const page = host.ownerDocument;
  const browser = page.defaultView ?? globalThis.window;
  const calm = browser.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = page.createElement('canvas');
  canvas.setAttribute('role', 'img');
  // It can take the focus, so the arrow keys move the garden.
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', label);
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Nothing in the garden moves, so its shadows are drawn once and kept.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  const uniforms = skinUniforms();
  const mushrooms = islands.flatMap(growIsland);
  const bed = createMushrooms(mushrooms, uniforms);
  const work = islands.map(({ island }) => island);
  const threads = createThreads(
    threadsOf(work),
    new Map(mushrooms.map((mushroom) => [mushroom.eventId, mushroom])),
  );
  const discs = islands.map(({ island, x, z, radius }) => ({
    x,
    y: heightOf(island.id),
    z,
    radius,
  }));
  const sky = createSky();
  const glow = createGlow(mushrooms);
  const fireflies = createFireflies(discs);
  const floor = createFloor(islands, collectedAt, uniforms);
  scene.add(
    sky.mesh,
    floor.group,
    bed.group,
    fireflies.points,
    ...[threads.mesh, glow.mesh].flatMap((mesh) => mesh ?? []),
  );
  const reach = islands.reduce(
    (most, { x, z, radius }) => Math.max(most, Math.hypot(x, z) + radius + 2),
    1,
  );
  const small = host.clientWidth < 700;
  let light = addLight(scene, renderer, reach, small);

  // Day and night blend into each other.
  const dusk = new Change(calm, 0.8);
  let [nightFrom, nightTo] = [night ? 1 : 0, night ? 1 : 0];
  let nightNow = nightTo;
  const blend = (share: number) => {
    nightNow = share;
    for (const part of [light, sky, glow, fireflies, threads]) part.blend(share);
    uniforms.uNight.value = share;
  };
  blend(nightNow);

  // Choosing a mushroom shows its family: the threads between them light up,
  // and other work on the same islands steps back. The garden can also be
  // shown as it was at any moment of its story.
  const state = new GardenState(work, islands.flatMap(birthsOf));
  // Mushrooms and ground pop up on springs while the timeline plays.
  const mushroomSprings = new Springs(mushrooms.length);
  const numberOf = new Map(mushrooms.map((mushroom, i) => [mushroom.eventId, i]));
  const cellSprings = new Springs(islands.reduce((sum, { land }) => sum + land.length, 0));
  let stepped = 0;
  let jump = false;
  const change = new Change(calm);
  let resizing = false;
  let growing = false;
  const shown = new Map<string, number>();
  let before = new Map<string, number>();
  const resize = () => {
    before = new Map(shown);
    change.begin(browser.performance.now());
    resizing = true;
    redraw();
  };
  const grownOf = (mushroom: Mushroom) =>
    mushroomSprings.values[numberOf.get(mushroom.eventId) ?? -1] ?? 1;
  const choose = (id: string | undefined) => {
    const changed = state.choose(id);
    if (changed.chosen) onChoose(state.chosen);
    if (!changed.family) return;
    threads.light(state.family);
    resize();
  };

  const ray = new Raycaster();
  const point = new Vector2();
  const stopWatching = watchPointer(canvas, {
    find(x, y) {
      point.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
      ray.setFromCamera(point, view.camera);
      const found = bed.pick(ray)?.eventId;
      // Work that has not been done yet at the moment shown cannot be chosen.
      return state.canChoose(found) ? found : undefined;
    },
    choose,
  });

  // A double click flies to that spot of the ground and comes closer.
  const ground = new Plane(new Vector3(0, 1, 0), 0);
  const spotOnGround = new Vector3();
  const flyTo = (event: MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    point.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    ray.setFromCamera(point, view.camera);
    if (ray.ray.intersectPlane(ground, spotOnGround)) view.goTo(spotOnGround, 2);
  };
  canvas.addEventListener('dblclick', flyTo);

  // A picture is only drawn when something has changed. A garden that nobody
  // touches costs no battery.
  let next = 0;
  let flowing = 0;
  let gone = false;
  const draw = () => {
    if (gone) return;
    // A picture drawn at once makes one that was asked for unnecessary. Its
    // number must not be forgotten either: a forgotten picture could not be
    // called off when the garden is taken away, and would draw a garden that
    // is gone and keep its memory.
    browser.cancelAnimationFrame(next);
    next = 0;
    const now = browser.performance.now();
    if (view.update()) redraw();
    if (resizing || growing) {
      const done = change.progress(now);
      if (growing) {
        const seconds = (now - stepped) / 1000;
        const mushroomsMove = mushroomSprings.step(
          (i) => state.growthOf(mushrooms[i]?.eventId ?? ''),
          seconds,
          calm || jump,
        );
        const groundMoves = cellSprings.step((i) => state.cellGrowth(i), seconds, calm || jump);
        jump = false;
        floor.grow((cell) => cellSprings.values[cell] ?? 1);
        fireflies.grow((at) => state.islandGrowth(at));
        glow.grow((mushroom) => grownOf(mushroom));
        threads.until(state.until);
        growing = mushroomsMove || groundMoves;
      }
      stepped = now;
      bed.resize((mushroom) => {
        const goal = state.goalOf(mushroom);
        const from = before.get(mushroom.eventId) ?? 1;
        const share = from + (goal - from) * done;
        shown.set(mushroom.eventId, share);
        return share * grownOf(mushroom);
      });
      renderer.shadowMap.needsUpdate = true;
      resizing = done < 1;
      if (resizing || growing) redraw();
    }
    if (nightNow !== nightTo) {
      blend(nightFrom + (nightTo - nightFrom) * dusk.progress(now));
      redraw();
    }
    // Light along the threads of a chosen family, and fireflies at night: the
    // only things that keep moving. A third as many pictures are enough for
    // them, and they stop when motion is reduced.
    fireflies.fly(now / 1000, renderer.getPixelRatio() / view.pixel());
    if ((state.family || nightNow > 0) && !calm) {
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
    if (gone) return;
    next ||= browser.requestAnimationFrame(draw);
  };
  const view = createView(canvas, discs, calm, redraw);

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
    light.remove();
    light = addLight(scene, renderer, reach, small);
    light.blend(nightNow);
    renderer.shadowMap.needsUpdate = true;
    redraw();
  };
  canvas.addEventListener('webglcontextrestored', restore);
  const resizes = new ResizeObserver(fit);
  host.append(canvas);
  resizes.observe(host);

  const places = new Map(mushrooms.map((mushroom) => [mushroom.eventId, mushroom]));
  const spot = new Vector3();
  return {
    timeline: state.timeline,
    showUntil(moment, now = false) {
      if (!state.showUntil(moment)) return;
      jump ||= now;
      growing = true;
      if (state.chosen !== undefined && !state.canChoose(state.chosen)) choose(undefined);
      redraw();
    },
    choose,
    highlight(next) {
      if (state.highlight(next)) resize();
    },
    whereIs(eventId) {
      const mushroom = places.get(eventId);
      if (!mushroom) return undefined;
      // Halfway up a mushroom of ordinary size.
      spot
        .set(mushroom.x, mushroom.y + 0.35 * (mushroom.size ?? 1), mushroom.z)
        .project(view.camera);
      return {
        x: ((spot.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - spot.y) / 2) * canvas.clientHeight,
      };
    },
    slide: (right, down) => view.slide(right, down),
    flyTo(eventId) {
      const mushroom = places.get(eventId);
      if (mushroom) view.goTo(new Vector3(mushroom.x, mushroom.y, mushroom.z), 1);
    },
    setNight(on) {
      [nightFrom, nightTo] = [nightNow, on ? 1 : 0];
      dusk.begin(browser.performance.now());
      redraw();
    },
    dispose() {
      gone = true;
      resizes.disconnect();
      stopWatching();
      canvas.removeEventListener('webglcontextrestored', restore);
      canvas.removeEventListener('dblclick', flyTo);
      browser.cancelAnimationFrame(next);
      browser.clearTimeout(flowing);
      view.dispose();
      light.remove();
      release(scene);
      renderer.dispose();
      // Browsers allow only a few 3D canvases at a time and would keep this one
      // until the memory is cleaned up some day.
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
