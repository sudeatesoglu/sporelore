import type { EventKind, PlacedIsland } from '@sporelore/core';
import {
  Frustum,
  Matrix4,
  NeutralToneMapping,
  PCFShadowMap,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { createView } from './camera.ts';
import { fillScene } from './content.ts';
import { levelFor } from './detail.ts';
import { birthsOf } from './floor/births.ts';
import { Change } from './focus.ts';
import { BELOW } from './frame.ts';
import { GardenState } from './garden-state.ts';
import { addLight } from './light.ts';
import type { Mushroom } from './mushrooms/grow.ts';
import { watchPointer } from './pointer.ts';
import { release } from './release.ts';
import { Springs } from './springs.ts';
import type { Timeline } from './timeline.ts';

export type SceneOptions = {
  /** When the garden was collected: the day the ground is drawn for. */
  readonly collectedAt: string;
  /** What a screen reader says about the picture. */
  readonly label: string;
  readonly night: boolean;
  /** Told about every choice, also one made by tapping the garden. */
  readonly onChoose: (eventId: string | undefined) => void;
  /**
   * Told when the ground of an island is tapped, away from its mushrooms, and
   * with nothing when the tap or Escape chose nothing at all.
   */
  readonly onChooseIsland?: (islandId: string | undefined) => void;
};

/** What a tap can choose: a piece of work, or the ground of an island. */
type Target = { readonly eventId: string } | { readonly islandId: string };

/** How much of the picture's height an island fills when it is flown to. */
const ISLAND_SHARE = 0.6;
/** How long a click waits for a second one, in milliseconds. */
const DOUBLE_CLICK = 300;

export type GardenScene = {
  /** Chooses a piece of work and shows its family, or lets go of it. */
  choose(eventId: string | undefined): void;
  /** Lets one kind of work stand out, or none. */
  highlight(kind: EventKind | undefined): void;
  /** Lets the work a search found stand out, or stops. */
  light(found: ReadonlySet<string> | undefined): void;
  /** Where a mushroom stands in the picture, in pixels from the top left. */
  whereIs(eventId: string): { x: number; y: number } | undefined;
  /** Slides the picture by this many pixels. */
  slide(right: number, down: number): void;
  /** Moves the picture so that this piece of work is in the middle. */
  flyTo(eventId: string): void;
  /** Moves the picture so that this island fills the middle of it. */
  flyToIsland(islandId: string): void;
  /** Where the middle of an island is in the picture, in pixels from the top left. */
  whereIsIsland(islandId: string): { x: number; y: number } | undefined;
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
  { collectedAt, label, night, onChoose, onChooseIsland }: SceneOptions,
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

  const {
    scene,
    uniforms,
    mushrooms,
    bed,
    work,
    threads,
    discs,
    sky,
    glow,
    fireflies,
    floor,
    reach,
  } = fillScene(islands, collectedAt);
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
  const ground = new Plane(new Vector3(0, 1, 0), 0);
  const spotOnGround = new Vector3();
  // An island is its ground and the soil hanging below it: the ray is
  // followed down through both, so that a tap on a cliff finds the island too.
  const level = new Plane(new Vector3(0, 1, 0), 0);
  const islandAt = (): string | undefined => {
    for (let depth = 0; depth <= BELOW; depth += BELOW / 4) {
      level.constant = depth;
      if (!ray.ray.intersectPlane(level, spotOnGround)) continue;
      const { x, z } = spotOnGround;
      const site = islands.find((each) => Math.hypot(x - each.x, z - each.z) <= each.radius);
      if (site) return site.island.id;
    }
    return undefined;
  };
  let islandTap = 0;
  const stopWatching = watchPointer<Target>(canvas, {
    find(x, y) {
      point.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
      ray.setFromCamera(point, view.camera);
      const found = bed.pick(ray)?.eventId;
      // Work that has not been done yet at the moment shown cannot be chosen.
      if (found !== undefined && state.canChoose(found)) return { eventId: found };
      if (!onChooseIsland) return undefined;
      const islandId = islandAt();
      return islandId === undefined ? undefined : { islandId };
    },
    choose(target) {
      browser.clearTimeout(islandTap);
      if (target && 'islandId' in target) {
        // The first half of a double click, which comes closer, is not a tap
        // on the island: the tap waits until it cannot be one.
        const { islandId } = target;
        islandTap = browser.setTimeout(() => onChooseIsland?.(islandId), DOUBLE_CLICK);
        return;
      }
      choose(target?.eventId);
      if (!target) onChooseIsland?.(undefined);
    },
  });

  // A double click flies to that spot of the ground and comes closer.
  const flyTo = (event: MouseEvent) => {
    browser.clearTimeout(islandTap);
    const box = canvas.getBoundingClientRect();
    point.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    ray.setFromCamera(point, view.camera);
    if (ray.ray.intersectPlane(ground, spotOnGround)) view.goTo(spotOnGround, 2);
  };
  canvas.addEventListener('dblclick', flyTo);

  // Shadows are drawn for the whole garden, so while it grows they are drawn
  // again only a few times a second, and once more when it has settled.
  let shadowsAt = 0;
  let shadowsLate = false;
  const SHADOWS_EVERY = 120;
  const sight = new Frustum();
  const seen = new Matrix4();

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
      shadowsLate = true;
      resizing = done < 1;
      if (resizing || growing) redraw();
    }
    if (shadowsLate && (now - shadowsAt >= SHADOWS_EVERY || !(resizing || growing))) {
      renderer.shadowMap.needsUpdate = true;
      [shadowsAt, shadowsLate] = [now, false];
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
    // Only what can be in the picture is handed to the graphics card, and only
    // as finely as its size on the screen is worth.
    const { camera } = view;
    camera.updateMatrixWorld();
    sight.setFromProjectionMatrix(
      seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const level = levelFor(1 / view.pixel());
    bed.show(sight, level);
    floor.show(sight, level);
    renderer.render(scene, camera);
  };
  const redraw = () => {
    if (gone) return;
    next ||= browser.requestAnimationFrame(draw);
  };
  const view = createView(canvas, discs, calm, redraw);

  // Until the picture has its size, how close to come cannot be known: an
  // island asked for before that is flown to right after.
  let sized = false;
  let islandLater: string | undefined;
  const fit = () => {
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setPixelRatio(Math.min(browser.devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    view.resize(clientWidth, clientHeight);
    sized = true;
    if (islandLater !== undefined) flyToIsland(islandLater);
    islandLater = undefined;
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

  function flyToIsland(islandId: string) {
    const site = islands.find(({ island }) => island.id === islandId);
    if (!site) return;
    if (!sized) {
      islandLater = islandId;
      return;
    }
    const { camera } = view;
    const seen = (camera.top - camera.bottom) / camera.zoom;
    view.goTo(new Vector3(site.x, 0, site.z), (seen * ISLAND_SHARE) / (2 * site.radius));
  }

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
    light(found) {
      if (state.light(found)) resize();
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
    flyToIsland: (islandId) => flyToIsland(islandId),
    whereIsIsland(islandId) {
      const site = islands.find(({ island }) => island.id === islandId);
      if (!site) return undefined;
      spot.set(site.x, 0, site.z).project(view.camera);
      return {
        x: ((spot.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - spot.y) / 2) * canvas.clientHeight,
      };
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
      browser.clearTimeout(islandTap);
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
