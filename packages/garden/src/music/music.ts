import { type EventKind, randomFrom } from '@sporelore/core';
import { LEVELS, type Sound } from './levels.ts';
import { BAR, BEAT, chordAt, melodyFor, noteOfWork } from './score.ts';
import { RINGS, type Synth } from './synth.ts';
import { Voices } from './voices.ts';

/** How far ahead notes are handed to the browser, in seconds. */
const AHEAD = 0.4;
/** How often the music looks whether new notes are due, in milliseconds. */
const LOOK_EVERY = 100;
/** Time between the notes of pieces of work that grew at the same moment. */
const APART = 0.06;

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
 * The music of the garden: a music box over slow chords, with birds by day
 * and crickets at night. It is silent until the visitor turns it on, pauses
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
  const voices = Object.fromEntries(
    (Object.keys(LEVELS) as Sound[]).map((sound) => [sound, new Voices(LEVELS[sound].voices)]),
  ) as Record<Sound, Voices>;

  const playBar = (sound: Synth, start: number) => {
    const chord = chordAt(bar);
    for (const note of chord) {
      if (voices.pad.take(start, start + BAR + RINGS.padFade)) sound.pad(note, start, BAR);
    }
    for (const { beat, note, strength } of melodyFor(bar)) {
      const at = start + beat * BEAT;
      if (voices.box.take(at, at + RINGS.box)) sound.box(note, at, strength);
    }
    // Now and then a bird by day; crickets more often at night.
    const random = randomFrom(`nature ${bar}`);
    const chances = night ? [0.7, 0.5] : [0.35];
    for (const [i, chance] of chances.entries()) {
      if (random() > chance) continue;
      const at = start + (i * 2 + random() * 2) * BEAT;
      const ring = night ? RINGS.cricket : RINGS.bird;
      if (!voices.nature.take(at, at + ring)) continue;
      if (night) sound.cricket(at);
      else sound.bird(at, random());
    }
  };
  const look = () => {
    if (!synth) return;
    while (nextBar < synth.now() + AHEAD) {
      playBar(synth, nextBar);
      bar += 1;
      nextBar += BAR;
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
        if (voices.growth.take(at, at + RINGS.growth))
          synth.growth(noteOfWork(id, kind, bar - 1), at);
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
