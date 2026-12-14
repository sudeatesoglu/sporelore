import type { GardenScene } from './scene/scene.ts';
import type { TimelineBar } from './ui/timeline-bar.ts';

/** Where the gardens already seen are kept in the browser, one key each. */
export const SEEN_KEY = 'sporelore grown';

/**
 * Whether this browser opens a garden for the first time; from then on it
 * remembers that it has. A browser that keeps nothing says no, so the garden
 * does not play by itself on every visit.
 */
export function firstVisit(view: Window, garden: string): boolean {
  const key = `${SEEN_KEY} ${garden}`;
  try {
    if (view.localStorage.getItem(key) !== null) return false;
    view.localStorage.setItem(key, new Date().toISOString().slice(0, 10));
    return true;
  } catch {
    return false;
  }
}

/** Whether the garden should grow by itself when it is opened. */
export function growsByItself(view: Window, garden: string, total: number): boolean {
  if (total === 0) return false;
  // Checked first, so that a visitor who wants calm is not counted as seen.
  if (view.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return firstVisit(view, garden);
}

/**
 * Whoever opens a garden for the first time sees it grow from bare soil:
 * nothing grown shows before it starts. After that it opens grown, and Play
 * shows the growth again. Says whether it started.
 */
export function growOnFirstVisit(
  view: Window,
  garden: string,
  scene: Pick<GardenScene, 'timeline' | 'showUntil'>,
  bar: Pick<TimelineBar, 'playFromStart'>,
): boolean {
  if (!growsByItself(view, garden, scene.timeline.total)) return false;
  scene.showUntil(scene.timeline.momentAt(0), true);
  bar.playFromStart();
  return true;
}
