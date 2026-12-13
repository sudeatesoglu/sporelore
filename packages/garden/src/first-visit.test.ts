// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { firstVisit, growOnFirstVisit, growsByItself, SEEN_KEY } from './first-visit.ts';
import { timelineOf } from './scene/timeline.ts';

const calm = (wanted: boolean) =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: wanted } as MediaQueryList);

describe('firstVisit', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('says yes once for each garden, and remembers it', () => {
    expect(firstVisit(window, 'https://github.com/octocat')).toBe(true);
    expect(firstVisit(window, 'https://github.com/octocat')).toBe(false);
    expect(firstVisit(window, 'https://github.com/hubot')).toBe(true);
    expect(window.localStorage.getItem(`${SEEN_KEY} https://github.com/octocat`)).toMatch(
      /^\d{4}-\d\d-\d\d$/,
    );
  });

  it('says no when the browser keeps nothing', () => {
    const blocked = {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
      },
    } as unknown as Window;
    expect(firstVisit(blocked, 'https://github.com/octocat')).toBe(false);
  });
});

describe('growsByItself', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('grows a garden with work on the first visit only', () => {
    calm(false);
    expect(growsByItself(window, 'g', 10)).toBe(true);
    expect(growsByItself(window, 'g', 10)).toBe(false);
  });

  it('lets an empty garden be', () => {
    calm(false);
    expect(growsByItself(window, 'g', 0)).toBe(false);
    expect(growsByItself(window, 'g', 10)).toBe(true);
  });

  it('shows the grown garden to visitors who ask for less motion, and still counts it unseen', () => {
    calm(true);
    expect(growsByItself(window, 'g', 10)).toBe(false);
    vi.restoreAllMocks();
    calm(false);
    expect(growsByItself(window, 'g', 10)).toBe(true);
  });
});

describe('growOnFirstVisit', () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('jumps to bare soil and plays, the first time only', () => {
    calm(false);
    const timeline = timelineOf([1000, 2000, 3000]);
    const calls: string[] = [];
    const scene = {
      timeline,
      showUntil: (moment: number | undefined, jump?: boolean) =>
        calls.push(`show ${String(moment)} ${String(jump)}`),
    };
    const bar = { playFromStart: () => calls.push('play') };
    expect(growOnFirstVisit(window, 'g', scene, bar)).toBe(true);
    expect(calls).toEqual([`show ${timeline.momentAt(0)} true`, 'play']);
    expect(timeline.countAt(timeline.momentAt(0))).toBe(0);
    expect(growOnFirstVisit(window, 'g', scene, bar)).toBe(false);
    expect(calls).toHaveLength(2);
  });
});
