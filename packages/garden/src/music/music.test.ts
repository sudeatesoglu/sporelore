// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bend, CEILING, KNEE, LEVELS, loudest, peakOf, type Sound } from './levels.ts';
import { createMusic, type Timers } from './music.ts';
import { barOf } from './score.ts';

const BAR = barOf(false);

import { RINGS, type Synth } from './synth.ts';

type Played = { sound: Sound; start: number; end: number };

/** Sounds that only write down what they were asked to play. */
function fakeSynth() {
  const played: Played[] = [];
  const calls: string[] = [];
  let time = 0;
  const add = (sound: Sound, start: number, ring: number) =>
    played.push({ sound, start, end: start + ring });
  const synth: Synth = {
    now: () => time,
    box: (_note, at) => add('box', at, RINGS.box),
    pad: (_note, at, length) => add('pad', at, length + RINGS.padFade),
    bass: (_note, at) => add('bass', at, RINGS.bass),
    bird: (at) => add('nature', at, RINGS.bird),
    dove: (at) => add('nature', at, RINGS.dove),
    owl: (at) => {
      calls.push('owl');
      add('nature', at, RINGS.owl);
    },
    cricket: (at) => add('crickets', at, RINGS.cricket),
    growth: (_note, at) => add('growth', at, RINGS.growth),
    fade: (on) => calls.push(on ? 'fade in' : 'fade out'),
    setNight: (night) => calls.push(`night ${night}`),
    suspend: async () => void calls.push('suspend'),
    resume: async () => void calls.push('resume'),
    close: async () => void calls.push('close'),
  };
  return { synth, played, calls, advance: (seconds: number) => (time += seconds) };
}

/** Timers that run when the test says so. */
function fakeTimers() {
  const repeating = new Set<() => void>();
  const once = new Set<() => void>();
  const timers: Timers = {
    every(_ms, callback) {
      repeating.add(callback);
      return () => repeating.delete(callback);
    },
    after(_ms, callback) {
      once.add(callback);
      return () => once.delete(callback);
    },
  };
  return {
    timers,
    tick: () => {
      for (const callback of [...repeating]) callback();
    },
    flush: () => {
      for (const callback of [...once]) {
        once.delete(callback);
        callback();
      }
    },
    looking: () => repeating.size > 0,
  };
}

function setUp() {
  const fake = fakeSynth();
  const clock = fakeTimers();
  let made = 0;
  const music = createMusic(
    document,
    () => {
      made += 1;
      return fake.synth;
    },
    clock.timers,
  );
  /** Lets the music run for a while, looking ten times a second. */
  const run = (seconds: number, every?: () => void) => {
    for (let t = 0; t < seconds; t += 0.1) {
      fake.advance(0.1);
      clock.tick();
      every?.();
    }
  };
  return { ...fake, ...clock, music, made: () => made, run };
}

/** The most sounds of a kind that ring at the same moment. */
function mostAtOnce(played: readonly Played[], sound: Sound): number {
  const mine = played.filter((one) => one.sound === sound);
  return Math.max(
    0,
    ...mine.map(({ start }) => mine.filter((o) => o.start <= start && o.end > start).length),
  );
}

const hidden = (value: boolean) => {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => (value ? 'hidden' : 'visible'),
  });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('the loudness', () => {
  it('never clips: every voice at its peak together stays below full scale', () => {
    expect(loudest()).toBeLessThan(0.9);
  });

  it('counts the overtones of a voice', () => {
    expect(peakOf('box')).toBeCloseTo(LEVELS.box.gain * 1.38);
  });

  it('lets quiet sound through untouched and never lets anything reach full scale', () => {
    for (const x of [0, 0.1, -0.3, KNEE]) expect(bend(x)).toBe(x);
    // The browser never hands the last step more than 1, but even so.
    expect(bend(1000)).toBeLessThanOrEqual(CEILING);
    for (const x of [0.7, 1, 5]) {
      expect(bend(x)).toBeLessThan(CEILING);
      expect(bend(-x)).toBeGreaterThan(-CEILING);
      expect(bend(x)).toBeGreaterThan(KNEE);
    }
    // Louder stays louder: it bends, it does not fold.
    expect(bend(0.8)).toBeLessThan(bend(0.9));
  });
});

describe('createMusic', () => {
  afterEach(() => hidden(false));

  it('is silent until the visitor turns it on', () => {
    const { music, made, played, run } = setUp();
    run(10);
    expect(music.on).toBe(false);
    expect(made()).toBe(0);
    expect(played).toEqual([]);
    music.grow([{ id: 'one', kind: 'commit' }]);
    expect(played).toEqual([]);
  });

  it('plays chords, a bass and the kalimba once turned on', () => {
    const { music, played, calls, run } = setUp();
    music.toggle();
    run(3 * BAR);
    expect(calls).toContain('fade in');
    for (const sound of ['pad', 'bass', 'box'] as const) {
      expect(played.some((one) => one.sound === sound)).toBe(true);
    }
  });

  it('holds each chord for two bars, and plays more slowly at night', () => {
    const day = setUp();
    day.music.toggle();
    day.run(8 * BAR);
    const starts = day.played.filter(({ sound }) => sound === 'bass').map(({ start }) => start);
    expect(starts[1] ?? 0).toBeCloseTo((starts[0] ?? 0) + 2 * BAR);
    expect(barOf(true)).toBeGreaterThan(BAR);
  });

  it('never lets more voices ring than a sound has, even in a burst of growth', () => {
    const { music, played, run } = setUp();
    music.toggle();
    const burst = Array.from({ length: 5000 }, (_, i) => ({
      id: `w${i}`,
      kind: 'commit' as const,
    }));
    let at = 0;
    run(120, () => {
      at += 1;
      music.grow(burst.slice(at * 40, at * 40 + 40));
    });
    music.setNight(true);
    run(60);
    for (const sound of Object.keys(LEVELS) as Sound[]) {
      expect(mostAtOnce(played, sound)).toBeLessThanOrEqual(LEVELS[sound].voices);
    }
    expect(played.some(({ sound }) => sound === 'growth')).toBe(true);
  });

  it('plays crickets and now and then an owl at night, and birds by day', () => {
    const night = setUp();
    night.music.setNight(true);
    night.music.toggle();
    night.run(60 * BAR);
    expect(night.calls).toContain('night 1');
    expect(night.played.filter(({ sound }) => sound === 'crickets').length).toBeGreaterThan(100);
    const owls = night.calls.filter((call) => call === 'owl').length;
    expect(owls).toBeGreaterThan(0);
    expect(owls).toBeLessThanOrEqual(10);
    for (const { start, end } of night.played.filter(({ sound }) => sound === 'nature')) {
      expect(end - start).toBeCloseTo(RINGS.owl);
    }

    const day = setUp();
    day.music.toggle();
    day.run(40 * BAR);
    const calls = day.played.filter(({ sound }) => sound === 'nature');
    expect(calls.length).toBeGreaterThan(5);
    expect(day.played.some(({ sound }) => sound === 'crickets')).toBe(false);
    for (const { start, end } of calls) {
      expect([RINGS.bird, RINGS.dove]).toContainEqual(expect.closeTo(end - start));
    }
  });

  it('stops while the tab is hidden and goes on when it comes back', () => {
    const { music, calls, looking, played, run } = setUp();
    music.toggle();
    hidden(true);
    expect(calls.at(-1)).toBe('suspend');
    expect(looking()).toBe(false);
    const before = played.length;
    run(10);
    music.grow([{ id: 'one', kind: 'commit' }]);
    expect(played.length).toBe(before);
    hidden(false);
    expect(calls.slice(-2)).toEqual(['resume', 'fade in']);
    expect(looking()).toBe(true);
  });

  it('fades out and then rests when turned off', () => {
    const { music, calls, looking, flush } = setUp();
    music.toggle();
    music.toggle();
    expect(music.on).toBe(false);
    expect(calls.at(-1)).toBe('fade out');
    expect(looking()).toBe(false);
    flush();
    expect(calls.at(-1)).toBe('suspend');
  });

  it('looks for due notes with the timers of the page, and stops them when taken away', () => {
    vi.useFakeTimers();
    try {
      const fake = fakeSynth();
      const music = createMusic(document, () => fake.synth);
      music.toggle();
      const before = fake.played.length;
      fake.advance(5 * BAR);
      vi.advanceTimersByTime(1000);
      expect(fake.played.length).toBeGreaterThan(before);
      music.toggle();
      vi.advanceTimersByTime(1000);
      expect(fake.calls.at(-1)).toBe('suspend');
      music.dispose();
      const after = fake.played.length;
      fake.advance(5 * BAR);
      vi.advanceTimersByTime(1000);
      expect(fake.played.length).toBe(after);
    } finally {
      vi.useRealTimers();
    }
  });

  it('can be taken away before it ever played, without making a sound', () => {
    const { music, made, looking } = setUp();
    music.setNight(true);
    hidden(true);
    hidden(false);
    music.dispose();
    expect(made()).toBe(0);
    expect(looking()).toBe(false);
  });

  it('closes its sound when it is taken away', () => {
    const { music, calls, looking } = setUp();
    music.toggle();
    music.dispose();
    expect(looking()).toBe(false);
    expect(calls.at(-1)).toBe('close');
  });
});
