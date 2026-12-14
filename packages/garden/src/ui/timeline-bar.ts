import type { Timeline } from '../scene/timeline.ts';
import { day } from './describe.ts';

/**
 * How many milliseconds a story plays: a twentieth of a second for each piece
 * of work, but never shorter than 12 seconds nor longer than 40.
 */
export const playingTime = (total: number): number =>
  Math.min(40_000, Math.max(12_000, total * 50));
/** The slider has this many steps, so the arrow keys move it a little. */
const STEPS = 1000;

export type Clock = {
  now(): number;
  frame(callback: () => void): number;
  cancel(frame: number): void;
};

export type TimelineBar = {
  readonly element: HTMLElement;
  /** Plays the whole story from bare soil, as if Play were pressed. */
  playFromStart(): void;
  /** Stops playing and shows the garden as it is now. */
  showNow(): void;
  dispose(): void;
};

/**
 * Plays the growth of the garden, or shows it at any moment with a slider.
 * `show` gets the moment, or nothing for the garden as it is now.
 */
export function createTimelineBar(
  page: Document,
  timeline: Timeline,
  show: (moment: number | undefined) => void,
  clock: Clock = browserClock(page),
): TimelineBar {
  const bar = page.createElement('div');
  bar.className = 'sl-panel sl-time';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Growth over time');

  const play = page.createElement('button');
  play.type = 'button';
  play.className = 'sl-button sl-play';
  const slider = page.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(STEPS);
  slider.step = '1';
  slider.setAttribute('aria-label', 'Moment');
  const when = page.createElement('p');
  when.className = 'sl-when';
  const date = page.createElement('span');
  const count = page.createElement('span');
  when.append(date, count);
  bar.append(play, slider, when);

  let share = 1;
  let frame = 0;
  let last = 0;
  const set = (next: number) => {
    share = Math.min(1, Math.max(0, next));
    const moment = timeline.momentAt(share);
    slider.value = String(Math.round(share * STEPS));
    date.textContent = moment < timeline.start ? 'Bare soil' : day(new Date(moment).toISOString());
    count.textContent = `${timeline.countAt(moment).toLocaleString('en')} of ${timeline.total.toLocaleString('en')}`;
    slider.setAttribute('aria-valuetext', `${date.textContent}, ${count.textContent} grown`);
    show(share >= 1 ? undefined : moment);
  };
  const label = (playing: boolean) => {
    play.textContent = playing ? '❚❚ Pause' : '▶ Play';
  };
  const stop = () => {
    clock.cancel(frame);
    frame = 0;
    label(false);
  };
  const step = () => {
    const now = clock.now();
    set(share + (now - last) / playingTime(timeline.total));
    last = now;
    if (share >= 1) stop();
    else frame = clock.frame(step);
  };

  const start = () => {
    last = clock.now();
    label(true);
    frame = clock.frame(step);
  };
  play.addEventListener('click', () => {
    if (frame) {
      stop();
      return;
    }
    // At the end it starts again from the first piece of work.
    if (share >= 1) set(0);
    start();
  });
  slider.addEventListener('input', () => {
    stop();
    set(Number(slider.value) / STEPS);
  });

  label(false);
  set(1);
  return {
    element: bar,
    playFromStart() {
      stop();
      set(0);
      start();
    },
    showNow() {
      stop();
      if (share < 1) set(1);
    },
    dispose: stop,
  };
}

function browserClock(page: Document): Clock {
  const view = page.defaultView ?? globalThis.window;
  return {
    now: () => view.performance.now(),
    frame: (callback) => view.requestAnimationFrame(callback),
    cancel: (frame) => view.cancelAnimationFrame(frame),
  };
}
