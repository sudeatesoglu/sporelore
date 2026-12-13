import { LEVELS, MASTER } from './levels.ts';
import { frequencyOf } from './score.ts';

/** How long each sound rings, in seconds. The voices are counted by it. */
export const RINGS = {
  box: 2.4,
  /** Added to the length a chord is held, while it fades out. */
  padFade: 1.4,
  bird: 0.9,
  cricket: 0.6,
  growth: 1,
} as const;

/** Makes the sounds of the garden. Times are in seconds of its own clock. */
export type Synth = {
  now(): number;
  box(note: number, at: number, strength: number): void;
  pad(note: number, at: number, length: number): void;
  bird(at: number, pitch: number): void;
  cricket(at: number): void;
  growth(note: number, at: number): void;
  /** Turns everything up or down, softly. */
  fade(on: boolean): void;
  /** Darker chords at night, from 0 (day) to 1 (night). */
  setNight(night: number): void;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  close(): Promise<void>;
};

/** Overtones of a music box tine are not quite whole multiples of the note. */
const BOX_RATIOS = [1, 2, 4.16];
const GROWTH_RATIOS = [1, 3];
/** The quietest a fading sound gets before it stops: far below hearing. */
const SILENT = 1e-4;

/** The sounds, made with the Web Audio API of the browser. */
export function webAudioSynth(context: BaseAudioContext): Synth {
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);
  const padFilter = context.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.value = 1500;
  padFilter.Q.value = 0.4;
  padFilter.connect(master);

  /** A sine wave that is struck and dies away. */
  const strike = (
    frequency: number,
    at: number,
    peak: number,
    ring: number,
    to: AudioNode = master,
    type: OscillatorType = 'sine',
  ) => {
    const tone = context.createOscillator();
    tone.type = type;
    tone.frequency.value = frequency;
    const level = context.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(peak, at + 0.004);
    level.gain.exponentialRampToValueAtTime(SILENT, at + ring);
    tone.connect(level).connect(to);
    tone.start(at);
    tone.stop(at + ring + 0.05);
    tone.onended = () => level.disconnect();
    return tone;
  };

  return {
    now: () => context.currentTime,
    box(note, at, strength) {
      const { gain, partials } = LEVELS.box;
      for (const [i, part] of partials.entries()) {
        // Higher overtones die away sooner, as on a real tine.
        const ratio = BOX_RATIOS[i] ?? 1;
        strike(frequencyOf(note) * ratio, at, gain * part * strength, RINGS.box / Math.sqrt(ratio));
      }
    },
    pad(note, at, length) {
      const tone = context.createOscillator();
      tone.type = 'triangle';
      tone.frequency.value = frequencyOf(note);
      // A slow, slightly uneven pitch makes it sound less like a machine.
      tone.detune.value = (Math.random() - 0.5) * 8;
      const level = context.createGain();
      const peak = LEVELS.pad.gain;
      level.gain.setValueAtTime(0, at);
      level.gain.linearRampToValueAtTime(peak, at + Math.min(1.2, length / 2));
      level.gain.setValueAtTime(peak, at + length);
      level.gain.linearRampToValueAtTime(0, at + length + RINGS.padFade);
      tone.connect(level).connect(padFilter);
      tone.start(at);
      tone.stop(at + length + RINGS.padFade + 0.05);
      tone.onended = () => level.disconnect();
    },
    bird(at, pitch) {
      // Two to four quick rising chirps.
      const tone = context.createOscillator();
      const level = context.createGain();
      const chirps = 2 + Math.floor(pitch * 3);
      const base = 2600 + pitch * 1400;
      level.gain.setValueAtTime(0, at);
      for (let i = 0; i < chirps; i++) {
        const start = at + i * 0.13;
        tone.frequency.setValueAtTime(base, start);
        tone.frequency.exponentialRampToValueAtTime(base * 1.45, start + 0.07);
        level.gain.setValueAtTime(0, start);
        level.gain.linearRampToValueAtTime(LEVELS.nature.gain, start + 0.015);
        level.gain.linearRampToValueAtTime(0, start + 0.08);
      }
      tone.connect(level).connect(master);
      tone.start(at);
      tone.stop(at + RINGS.bird);
      tone.onended = () => level.disconnect();
    },
    cricket(at) {
      // A short train of pulses on one high note.
      const tone = context.createOscillator();
      tone.frequency.value = 4400;
      const level = context.createGain();
      level.gain.setValueAtTime(0, at);
      for (let i = 0; i < 4; i++) {
        const start = at + i * 0.07;
        level.gain.setValueAtTime(0, start);
        level.gain.linearRampToValueAtTime(LEVELS.nature.gain, start + 0.01);
        level.gain.linearRampToValueAtTime(0, start + 0.045);
      }
      tone.connect(level).connect(master);
      tone.start(at);
      tone.stop(at + RINGS.cricket);
      tone.onended = () => level.disconnect();
    },
    growth(note, at) {
      const { gain, partials } = LEVELS.growth;
      for (const [i, part] of partials.entries()) {
        const ratio = GROWTH_RATIOS[i] ?? 1;
        strike(frequencyOf(note) * ratio, at, gain * part, RINGS.growth / ratio);
      }
    },
    fade(on) {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(on ? MASTER : 0, context.currentTime, 0.2);
    },
    setNight(night) {
      padFilter.frequency.setTargetAtTime(1500 - night * 800, context.currentTime, 0.5);
    },
    suspend: () => ('suspend' in context ? (context as AudioContext).suspend() : Promise.resolve()),
    resume: () => ('resume' in context ? (context as AudioContext).resume() : Promise.resolve()),
    close: () => ('close' in context ? (context as AudioContext).close() : Promise.resolve()),
  };
}
