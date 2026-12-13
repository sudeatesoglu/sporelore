import { type EventKind, randomFrom } from '@sporelore/core';
import { LEVELS, type Sound } from './levels.ts';
import { barOf, CHORD_BARS, chordAt, melodyFor, noteOfWork } from './score.ts';
import { RINGS, type Synth } from './synth.ts';
import { Voices } from './voices.ts';

/** How far ahead notes are handed to the browser, in seconds. */
const AHEAD = 0.4;
/** How often the music looks whether new notes are due, in milliseconds. */
const LOOK_EVERY = 100;
/** Time between the notes of pieces of work that grew at the same moment. */
const APART = 0.06;

/**
 * The crickets that sing at night, each at its own pitch, pace and place.
 * Singing out of step with each other is what makes a summer night.
 */
const CRICKETS = [
  { pitch: 4520, every: 0.46, pan: -0.6 },
  { pitch: 4780, every: 0.61, pan: 0.5 },
  { pitch: 4310, every: 0.37, pan: 0.1 },
];
/** Bars between two calls of the owl, at least. */
const OWL_REST = 6;

export type Timers = {
  every(ms: number, callback: () => void): () => void;
  after(ms: number, callback: () => void): () => void;
};

export type Music = {
  readonly on: boolean;
  /** Turns the music on or off. Must start from a click: browsers insist. */
  toggle(): void;
  setNight(night: boolean): void;
  /** A note for each piece of work that just grew, while the music is on. */
  grow(work: readonly { readonly id: string; readonly kind: EventKind }[]): void;
  dispose(): void;
};

/**
 * The music of the garden: a kalimba tune over slow, warm chords, with birds
 * and a dove by day, and crickets and an owl at night. It is silent until the visitor turns it on, pauses
 * while the page is hidden, and every sound waits for a free voice, so all of
 * it together can never be louder than full scale.
 */
export function createMusic(
  page: Document,
  makeSynth: () => Synth,
  timers = browserTimers(page),
): Music {
  let synth: Synth | undefined;
  let on = false;
  let night = false;
  let bar = 0;
  let nextBar = 0;
  let stopLooking = () => {};
  let stopFading = () => {};
  let owlAt = Number.NEGATIVE_INFINITY;
  const voices = Object.fromEntries(
    (Object.keys(LEVELS) as Sound[]).map((sound) => [sound, new Voices(LEVELS[sound].voices)]),
  ) as Record<Sound, Voices>;

  const playBar = (sound: Synth, start: number, length: number) => {
    const beat = length / 4;
    if (bar % CHORD_BARS === 0) {
      const { bass, notes } = chordAt(bar);
      const held = CHORD_BARS * length;
      for (const note of notes) {
        if (voices.pad.take(start, start + held + RINGS.padFade)) sound.pad(note, start, held);
      }
      if (voices.bass.take(start, start + RINGS.bass)) sound.bass(bass, start);
    }
    for (const { beat: when, note, strength, pan } of melodyFor(bar, night)) {
      const at = start + Math.max(0, when) * beat;
      if (voices.box.take(at, at + RINGS.box)) sound.box(note, at, strength, pan);
    }
    playNature(sound, start, length);
  };
  const playNature = (sound: Synth, start: number, length: number) => {
    const random = randomFrom(`nature ${bar}`);
    const call = (ring: number, play: (at: number, pan: number) => void) => {
      const at = start + random() * length * 0.6;
      if (voices.nature.take(at, at + ring)) play(at, random() * 1.6 - 0.8);
    };
    if (!night) {
      // Now and then a songbird, and once in a while a dove.
      if (random() < 0.45) call(RINGS.bird, (at, pan) => sound.bird(at, random(), pan));
      if (random() < 0.1) call(RINGS.dove, (at, pan) => sound.dove(at, pan));
      return;
    }
    for (const { pitch, every, pan } of CRICKETS) {
      // A cricket rests for a bar now and then.
      if (random() < 0.2) continue;
      for (
        let at = start + random() * every;
        at < start + length;
        at += every * (0.95 + random() * 0.1)
      ) {
        if (voices.crickets.take(at, at + RINGS.cricket)) sound.cricket(at, pitch, pan);
      }
    }
    if (bar - owlAt >= OWL_REST && random() < 0.15) {
      owlAt = bar;
      call(RINGS.owl, (at, pan) => sound.owl(at, pan));
    }
  };
  const look = () => {
    if (!synth) return;
    while (nextBar < synth.now() + AHEAD) {
      const length = barOf(night);
      playBar(synth, nextBar, length);
      bar += 1;
      nextBar += length;
    }
  };
  const start = () => {
    if (!synth) return;
    stopFading();
    void synth.resume();
    synth.fade(true);
    nextBar = Math.max(nextBar, synth.now() + 0.1);
    look();
    stopLooking();
    stopLooking = timers.every(LOOK_EVERY, look);
  };
  const stop = (fade: boolean) => {
    stopLooking();
    stopLooking = () => {};
    if (!synth) return;
    const sound = synth;
    if (!fade) {
      void sound.suspend();
      return;
    }
    sound.fade(false);
    // Suspended, the browser does no audio work at all.
    stopFading = timers.after(800, () => void sound.suspend());
  };

  const hide = () => {
    if (!on) return;
    if (page.visibilityState === 'hidden') stop(false);
    else start();
  };
  page.addEventListener('visibilitychange', hide);

  return {
    get on() {
      return on;
    },
    toggle() {
      on = !on;
      if (on) {
        synth ??= makeSynth();
        synth.setNight(night ? 1 : 0);
        start();
      } else stop(true);
    },
    setNight(next) {
      night = next;
      synth?.setNight(night ? 1 : 0);
    },
    grow(work) {
      if (!on || !synth || page.visibilityState === 'hidden') return;
      const now = synth.now() + 0.03;
      // More than there are voices would only be noise.
      for (const [i, { id, kind }] of work.slice(0, LEVELS.growth.voices).entries()) {
        const at = now + i * APART;
        if (voices.growth.take(at, at + RINGS.growth)) {
          const pan = randomFrom(`${id} pan`)() * 1.2 - 0.6;
          synth.growth(noteOfWork(id, kind, bar - 1), at, pan);
        }
      }
    },
    dispose() {
      page.removeEventListener('visibilitychange', hide);
      stopLooking();
      stopFading();
      void synth?.close();
    },
  };
}

function browserTimers(page: Document): Timers {
  const view = page.defaultView ?? globalThis.window;
  return {
    every(ms, callback) {
      const id = view.setInterval(callback, ms);
      return () => view.clearInterval(id);
    },
    after(ms, callback) {
      const id = view.setTimeout(callback, ms);
      return () => view.clearTimeout(id);
    },
  };
}
