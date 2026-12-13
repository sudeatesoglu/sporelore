import { randomFrom } from '@sporelore/core';
import { bend, LEVELS, MASTER } from './levels.ts';
import { frequencyOf } from './score.ts';

/** How long each sound rings, in seconds. The voices are counted by it. */
export const RINGS = {
  box: 1.6,
  /** Added to the length a chord is held, while it fades out. */
  padFade: 1.6,
  bass: 3,
  bird: 1.6,
  dove: 2.2,
  owl: 3.6,
  cricket: 0.2,
  growth: 1.2,
} as const;

/** Makes the sounds of the garden. Times are in seconds of its own clock. */
export type Synth = {
  now(): number;
  box(note: number, at: number, strength: number, pan: number): void;
  pad(note: number, at: number, length: number): void;
  bass(note: number, at: number): void;
  /** A songbird; `song` from 0 to 1 picks the bird and how it sings. */
  bird(at: number, song: number, pan: number): void;
  dove(at: number, pan: number): void;
  owl(at: number, pan: number): void;
  /** One chirp of a cricket singing at `pitch` hertz. */
  cricket(at: number, pitch: number, pan: number): void;
  growth(note: number, at: number, pan: number): void;
  /** Turns everything up or down, softly. */
  fade(on: boolean): void;
  /** From 0 (day) to 1 (night): darker chords and less wind. */
  setNight(night: number): void;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  close(): Promise<void>;
};

/** Overtones of a kalimba tine are not whole multiples of the note. */
const TINE_RATIOS = [1, 2.005, 5.4];
/** The quietest a fading sound gets before it stops: far below hearing. */
const SILENT = 1e-4;
/** Seconds the room keeps ringing. */
const ROOM = 2.6;

/** The sounds, made with the Web Audio API of the browser. */
export function webAudioSynth(context: BaseAudioContext): Synth {
  const time = () => context.currentTime;
  const gainOf = (value: number) => {
    const node = context.createGain();
    node.gain.value = value;
    return node;
  };
  const filterOf = (type: BiquadFilterType, frequency: number, q = 0.7) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  };
  const toneOf = (frequency: number, type: OscillatorType = 'sine') => {
    const node = context.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    return node;
  };

  // The last step bends anything too loud softly, so nothing ever clips.
  const last = context.createWaveShaper();
  last.curve = Float32Array.from({ length: 4097 }, (_, i) => bend((i / 4096) * 2 - 1));
  last.connect(context.destination);
  const master = gainOf(0);
  master.connect(last);

  // A soft, woody room that everything echoes in a little.
  const room = context.createConvolver();
  room.buffer = roomOf(context);
  room.connect(gainOf(0.4)).connect(master);

  // Music goes through a warm filter, like an old tape; nature does not.
  const warm = filterOf('lowpass', 5200, 0.5);
  warm.connect(master);
  warm.connect(gainOf(0.45)).connect(room);
  const padFilter = filterOf('lowpass', 1500, 0.4);
  padFilter.connect(warm);
  const wild = gainOf(1);
  wild.connect(master);
  wild.connect(gainOf(0.9)).connect(room);

  // The tape wobbles a little: the pitch of the music sways slowly.
  const wow = toneOf(0.33);
  const wowDepth = gainOf(5);
  wow.connect(wowDepth);
  wow.start();
  const wobble = (tone: OscillatorNode) => wowDepth.connect(tone.detune);

  // Wind in the leaves: noise that swells and fades by itself.
  const air = LEVELS.air.gain;
  const noise = context.createBufferSource();
  noise.buffer = noiseOf(context);
  noise.loop = true;
  const leaves = filterOf('bandpass', 700, 0.6);
  const sway = toneOf(0.07);
  sway.connect(gainOf(300)).connect(leaves.frequency);
  const wind = gainOf(air * 0.6);
  const gust = toneOf(0.05);
  const gustDepth = gainOf(air * 0.4);
  gust.connect(gustDepth).connect(wind.gain);
  noise.connect(leaves).connect(wind).connect(master);
  for (const source of [noise, sway, gust]) source.start();

  /** Sends a sound from left to right, and lets go of it when it is over. */
  const placed = (pan: number, to: AudioNode) => {
    const node = context.createStereoPanner();
    node.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(to);
    return node;
  };
  const ending = (tone: OscillatorNode, ...nodes: AudioNode[]) => {
    tone.onended = () => {
      for (const node of nodes) node.disconnect();
    };
  };

  /** A tone that is struck and dies away. */
  const strike = (frequency: number, at: number, peak: number, ring: number, to: AudioNode) => {
    const tone = toneOf(frequency);
    wobble(tone);
    const level = context.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(peak, at + 0.004);
    level.gain.exponentialRampToValueAtTime(SILENT, at + ring);
    tone.connect(level).connect(to);
    tone.start(at);
    tone.stop(at + ring + 0.05);
    ending(tone, level);
    return tone;
  };
  /** A kalimba: the tine, its octave, and the click of the thumb. */
  const tine = (
    note: number,
    at: number,
    peak: number,
    partials: readonly number[],
    ring: number,
    pan: number,
  ) => {
    const to = placed(pan, warm);
    const rings = [ring, ring / 3, 0.07];
    const tones = partials.map((part, i) =>
      strike(frequencyOf(note) * (TINE_RATIOS[i] ?? 1), at, peak * part, rings[i] ?? ring, to),
    );
    if (tones[0]) ending(tones[0], to);
  };

  /** A soft, hollow voice, like a dove or an owl. */
  const hollow = (at: number, pan: number, ring: number) => {
    const tone = toneOf(400, 'triangle');
    const level = context.createGain();
    level.gain.setValueAtTime(0, at);
    const to = placed(pan, wild);
    tone.connect(filterOf('lowpass', 850)).connect(level).connect(to);
    tone.start(at);
    tone.stop(at + ring);
    ending(tone, level, to);
    const peak = LEVELS.nature.gain;
    /** One hoot: rises a little, then sinks. */
    const coo = (start: number, length: number, pitch: number, strength: number) => {
      tone.frequency.setValueAtTime(pitch * 0.96, start);
      tone.frequency.linearRampToValueAtTime(pitch, start + length * 0.3);
      tone.frequency.linearRampToValueAtTime(pitch * 0.93, start + length);
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(peak * strength, start + 0.07);
      level.gain.setValueAtTime(peak * strength, start + length - 0.12);
      level.gain.linearRampToValueAtTime(0, start + length);
    };
    return { tone, coo };
  };

  return {
    now: time,
    box(note, at, strength, pan) {
      const { gain, partials } = LEVELS.box;
      tine(note, at, gain * strength, partials, RINGS.box, pan);
    },
    pad(note, at, length) {
      const tone = toneOf(frequencyOf(note), 'triangle');
      // Each note a hair out of tune, so it sounds played, not made.
      tone.detune.value = (Math.random() - 0.5) * 8;
      wobble(tone);
      const level = context.createGain();
      const peak = LEVELS.pad.gain;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(peak, at + Math.min(1.3, length / 2));
      level.gain.setValueAtTime(peak, at + length);
      level.gain.linearRampToValueAtTime(0, at + length + RINGS.padFade);
      tone.connect(level).connect(padFilter);
      tone.start(at);
      tone.stop(at + length + RINGS.padFade + 0.05);
      ending(tone, level);
    },
    bass(note, at) {
      const tone = toneOf(frequencyOf(note));
      wobble(tone);
      const level = context.createGain();
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(LEVELS.bass.gain, at + 0.03);
      level.gain.exponentialRampToValueAtTime(SILENT, at + RINGS.bass);
      tone.connect(level).connect(warm);
      tone.start(at);
      tone.stop(at + RINGS.bass + 0.05);
      ending(tone, level);
    },
    bird(at, song, pan) {
      const random = randomFrom(`bird ${song}`);
      const tone = toneOf(3000);
      const level = context.createGain();
      const to = placed(pan, wild);
      level.gain.setValueAtTime(0, at);
      tone.connect(level).connect(to);
      const end = at + RINGS.bird - 0.05;
      let t = at;
      /** One quick note that slides from one pitch to another. */
      const note = (from: number, onto: number, length: number, gap: number) => {
        if (t + length > end) return;
        tone.frequency.setValueAtTime(from, t);
        tone.frequency.exponentialRampToValueAtTime(onto, t + length);
        level.gain.setValueAtTime(0, t);
        level.gain.linearRampToValueAtTime(LEVELS.nature.gain, t + Math.min(0.015, length / 3));
        level.gain.linearRampToValueAtTime(0, t + length);
        t += length + gap;
      };
      if (song < 0.4) {
        // A warbling song of a few sliding notes, like a robin.
        const count = 4 + Math.floor(random() * 4);
        for (let i = 0; i < count; i++) {
          const from = 2200 + random() * 2000;
          note(from, from * (0.8 + random() * 0.5), 0.05 + random() * 0.07, 0.03 + random() * 0.05);
        }
      } else if (song < 0.7) {
        // A trill that runs down and speeds up, like a chaffinch.
        const top = 3400 + random() * 600;
        for (let i = 0; i < 13; i++) {
          const from = top * (1 - i * 0.025);
          note(from, from * 1.08, 0.04 - i * 0.0015, 0.025);
        }
      } else {
        // "Tea-cher, tea-cher": high, then low, two or three times.
        const high = 3600 + random() * 500;
        const times = 2 + Math.floor(random() * 2);
        for (let i = 0; i < times; i++) {
          note(high, high * 1.03, 0.11, 0.05);
          note(high * 0.76, high * 0.72, 0.13, 0.14);
        }
      }
      tone.start(at);
      tone.stop(at + RINGS.bird);
      ending(tone, level, to);
    },
    dove(at, pan) {
      // Coo, COO, coo: soft and low, from somewhere in the trees.
      const { coo } = hollow(at, pan, RINGS.dove);
      coo(at, 0.32, 360, 0.7);
      coo(at + 0.42, 0.62, 390, 1);
      coo(at + 1.16, 0.4, 350, 0.75);
    },
    owl(at, pan) {
      // Hooo... then hu, hu-hooooo, trembling at the end.
      const { tone, coo } = hollow(at, pan, RINGS.owl);
      coo(at, 0.6, 440, 1);
      coo(at + 1.9, 0.14, 400, 0.6);
      coo(at + 2.12, 1.3, 430, 0.9);
      const shake = toneOf(9);
      const shakeDepth = gainOf(12);
      shake.connect(shakeDepth).connect(tone.frequency);
      shake.start(at + 2.12);
      shake.stop(at + 3.45);
      ending(shake, shakeDepth);
    },
    cricket(at, pitch, pan) {
      // Three or four tiny pulses, each falling a little in pitch.
      const tone = toneOf(pitch);
      const level = context.createGain();
      const to = placed(pan, wild);
      level.gain.setValueAtTime(0, at);
      tone.connect(level).connect(to);
      const pulses = 3 + (Math.round(pitch) % 2);
      for (let i = 0; i < pulses; i++) {
        const start = at + i * 0.036;
        tone.frequency.setValueAtTime(pitch, start);
        tone.frequency.exponentialRampToValueAtTime(pitch * 0.97, start + 0.02);
        level.gain.setValueAtTime(0, start);
        level.gain.linearRampToValueAtTime(LEVELS.crickets.gain, start + 0.003);
        level.gain.linearRampToValueAtTime(0, start + 0.022);
      }
      tone.start(at);
      tone.stop(at + RINGS.cricket);
      ending(tone, level, to);
    },
    growth(note, at, pan) {
      const { gain, partials } = LEVELS.growth;
      tine(note, at, gain, partials, RINGS.growth, pan);
    },
    fade(on) {
      master.gain.cancelScheduledValues(time());
      master.gain.setTargetAtTime(on ? MASTER : 0, time(), 0.4);
    },
    setNight(night) {
      const now = time();
      padFilter.frequency.setTargetAtTime(1500 - night * 700, now, 0.5);
      warm.frequency.setTargetAtTime(5200 - night * 1800, now, 0.5);
      wind.gain.setTargetAtTime(air * 0.6 * (1 - night * 0.5), now, 1);
      gustDepth.gain.setTargetAtTime(air * 0.4 * (1 - night * 0.5), now, 1);
    },
    suspend: () => ('suspend' in context ? (context as AudioContext).suspend() : Promise.resolve()),
    resume: () => ('resume' in context ? (context as AudioContext).resume() : Promise.resolve()),
    close: () => ('close' in context ? (context as AudioContext).close() : Promise.resolve()),
  };
}

/** The echo of a small wooden room: soft noise that dies away. */
function roomOf(context: BaseAudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * ROOM);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    for (let i = 0; i < length; i++) {
      // Smoothed noise is darker, like wood rather than tiles.
      low += (Math.random() * 2 - 1 - low) * 0.35;
      data[i] = low * (1 - i / length) ** 3.2;
    }
  }
  return buffer;
}

/** Two seconds of quiet noise, played round and round for the wind. */
function noiseOf(context: BaseAudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * 2);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  return buffer;
}
