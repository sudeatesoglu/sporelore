// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { timelineOf } from '../scene/timeline.ts';
import { type Clock, createTimelineBar, playingTime } from './timeline-bar.ts';

const DAY = 86_400_000;
const START = Date.parse('2026-01-01T00:00:00Z');

/** A clock that only moves when the test says so. */
function fakeClock() {
  let time = 0;
  let waiting: (() => void) | undefined;
  const clock: Clock = {
    now: () => time,
    frame(callback) {
      waiting = callback;
      return 1;
    },
    cancel() {
      waiting = undefined;
    },
  };
  return {
    clock,
    /** Lets this many milliseconds pass, in pictures of 16 milliseconds. */
    pass(ms: number) {
      for (let left = ms; left > 0 && waiting; left -= 16) {
        time += 16;
        const next = waiting;
        waiting = undefined;
        next();
      }
    },
    running: () => waiting !== undefined,
  };
}

function setUp(count: number) {
  const dates = Array.from({ length: count }, (_, i) => START + i * DAY);
  const timeline = timelineOf(dates);
  const shown: (number | undefined)[] = [];
  const time = fakeClock();
  const bar = createTimelineBar(document, timeline, (moment) => shown.push(moment), time.clock);
  document.body.replaceChildren(bar.element);
  const element = bar.element;
  return {
    dates,
    timeline,
    shown,
    time,
    bar,
    play: element.querySelector('button') as HTMLButtonElement,
    slider: element.querySelector('input') as HTMLInputElement,
    text: () => element.querySelector('.sl-when')?.textContent,
  };
}

const slideTo = (slider: HTMLInputElement, value: number) => {
  slider.value = String(value);
  slider.dispatchEvent(new Event('input'));
};

describe('playingTime', () => {
  it('gives small gardens time and keeps large ones short', () => {
    expect(playingTime(10)).toBe(12_000);
    expect(playingTime(570)).toBe(28_500);
    expect(playingTime(5000)).toBe(40_000);
  });
});

describe('createTimelineBar', () => {
  it('plays the whole story from bare soil when asked to', () => {
    const { bar, shown, time, play, text } = setUp(10);
    bar.playFromStart();
    expect(text()).toContain('Bare soil');
    expect(play.textContent).toContain('Pause');
    time.pass(playingTime(10) + 100);
    expect(shown.at(-1)).toBeUndefined();
    expect(play.textContent).toContain('Play');
  });

  it('plays with the clock of the page and stops when taken away', async () => {
    const shown: (number | undefined)[] = [];
    const bar = createTimelineBar(document, timelineOf([START, START + DAY]), (moment) =>
      shown.push(moment),
    );
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    const cancel = vi.spyOn(window, 'cancelAnimationFrame');
    bar.playFromStart();
    expect(frames).toHaveBeenCalled();
    await new Promise((done) => setTimeout(done, 50));
    bar.dispose();
    expect(cancel).toHaveBeenCalled();
    expect(shown.length).toBeGreaterThan(1);
    vi.restoreAllMocks();
  });

  it('stops and shows the garden as it is now when asked to', () => {
    const { bar, shown, play, time } = setUp(10);
    bar.playFromStart();
    time.pass(1000);
    bar.showNow();
    expect(shown.at(-1)).toBeUndefined();
    expect(play.textContent).toContain('Play');
    const count = shown.length;
    bar.showNow();
    expect(shown).toHaveLength(count);
  });

  it('starts from bare soil', () => {
    const { slider, text } = setUp(10);
    slideTo(slider, 0);
    expect(text()).toContain('Bare soil');
  });

  it('starts with the garden as it is now', () => {
    const { shown, slider, text } = setUp(10);
    expect(shown).toEqual([undefined]);
    expect(slider.value).toBe('1000');
    expect(text()).toBe('10 January 202610 of 10');
  });

  it('removes exactly what came later when the slider moves back', () => {
    const { dates, timeline, shown, slider } = setUp(10);
    slideTo(slider, 400);
    const moment = shown.at(-1) ?? Number.NaN;
    expect(moment).toBeLessThan(timeline.end);
    expect(timeline.countAt(moment)).toBe(4);
    const left = dates.filter((date) => timeline.grown(date, moment));
    expect(left).toEqual(dates.filter((date) => date <= moment));
    expect(slider.getAttribute('aria-valuetext')).toMatch(` ${left.length} of 10 grown`);
  });

  it.each([10, 5000])('plays %i pieces of work from the first to now', (count) => {
    const { shown, time, play } = setUp(count);
    play.click();
    expect(play.textContent).toContain('Pause');
    time.pass(playingTime(count) / 2);
    const middle = shown.at(-1) ?? Number.NaN;
    time.pass(playingTime(count));
    expect(time.running()).toBe(false);
    expect(shown.at(-1)).toBeUndefined();
    expect(play.textContent).toContain('Play');
    const moments = shown.slice(1, -1) as number[];
    expect(moments.every((moment, i) => i === 0 || moment >= (moments[i - 1] ?? 0))).toBe(true);
    expect(middle).toBeGreaterThan(moments[0] ?? 0);
  });

  it('pauses, and stops playing when the slider is moved', () => {
    const { time, play, slider } = setUp(10);
    play.click();
    time.pass(100);
    play.click();
    expect(time.running()).toBe(false);
    play.click();
    expect(time.running()).toBe(true);
    slideTo(slider, 10);
    expect(time.running()).toBe(false);
  });

  it('stops when it is taken away', () => {
    const { time, play, bar } = setUp(10);
    play.click();
    bar.dispose();
    expect(time.running()).toBe(false);
  });
});
