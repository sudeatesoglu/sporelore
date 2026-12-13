import { describe, expect, it } from 'vitest';
import { CEILING, LEVELS, MASTER } from './levels.ts';
import { RINGS, type Synth, webAudioSynth } from './synth.ts';

/** A value of a sound node that only writes down where it is sent. */
class FakeParam {
  value = 0;
  readonly points: number[] = [];
  private note(value: number) {
    this.points.push(value);
    return this;
  }
  setValueAtTime = (value: number) => this.note(value);
  linearRampToValueAtTime = (value: number) => this.note(value);
  exponentialRampToValueAtTime = (value: number) => this.note(value);
  setTargetAtTime = (value: number) => this.note(value);
  cancelScheduledValues = () => this;
}

type FakeNode = {
  kind: string;
  gain: FakeParam;
  frequency: FakeParam;
  detune: FakeParam;
  Q: FakeParam;
  pan: FakeParam;
  type: string;
  curve?: Float32Array;
  started?: number;
  stopped?: number;
  onended: (() => void) | null;
  connect<T>(to: T): T;
  disconnect(): void;
  start(at?: number): void;
  stop(at: number): void;
};

/** An audio context that builds nothing and remembers every node. */
function fakeContext() {
  const nodes: FakeNode[] = [];
  const make = (kind: string): FakeNode => {
    const node: FakeNode = {
      kind,
      gain: new FakeParam(),
      frequency: new FakeParam(),
      detune: new FakeParam(),
      Q: new FakeParam(),
      pan: new FakeParam(),
      type: '',
      onended: null,
      connect: (to) => to,
      disconnect: () => {},
      start(at = 0) {
        node.started = at;
      },
      stop(at) {
        node.stopped = at;
      },
    };
    nodes.push(node);
    return node;
  };
  const context = {
    currentTime: 10,
    sampleRate: 100,
    destination: make('destination'),
    createGain: () => make('gain'),
    createOscillator: () => make('oscillator'),
    createBiquadFilter: () => make('filter'),
    createStereoPanner: () => make('panner'),
    createWaveShaper: () => make('shaper'),
    createConvolver: () => make('convolver'),
    createBufferSource: () => make('source'),
    createBuffer: (channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (channel: number) => data[channel] };
    },
  };
  return { context: context as unknown as BaseAudioContext, nodes };
}

const loudestGain = (nodes: readonly FakeNode[]) =>
  Math.max(...nodes.filter(({ kind }) => kind === 'gain').flatMap(({ gain }) => gain.points));

type Play = (synth: Synth) => void;

describe('webAudioSynth', () => {
  it.each<[string, Play, number, number]>([
    ['kalimba', (s) => s.box(74, 11, 1, -0.4), LEVELS.box.gain, RINGS.box],
    ['chord note', (s) => s.pad(50, 11, 3), LEVELS.pad.gain, 3 + RINGS.padFade],
    ['bass', (s) => s.bass(41, 11), LEVELS.bass.gain, RINGS.bass],
    ['warbling bird', (s) => s.bird(11, 0.1, 0.5), LEVELS.nature.gain, RINGS.bird],
    ['trilling bird', (s) => s.bird(11, 0.5, 0.5), LEVELS.nature.gain, RINGS.bird],
    ['calling bird', (s) => s.bird(11, 0.9, -0.5), LEVELS.nature.gain, RINGS.bird],
    ['dove', (s) => s.dove(11, 0.2), LEVELS.nature.gain, RINGS.dove],
    ['owl', (s) => s.owl(11, -0.2), LEVELS.nature.gain, RINGS.owl],
    ['cricket', (s) => s.cricket(11, 4520, 0.3), LEVELS.crickets.gain, RINGS.cricket],
    ['growth note', (s) => s.growth(86, 11, 0), LEVELS.growth.gain, RINGS.growth],
  ])(
    'keeps a %s within its level and within the time it is counted for',
    (_, play, level, ring) => {
      const { context, nodes } = fakeContext();
      const synth = webAudioSynth(context);
      const before = nodes.length;
      play(synth);
      const made = nodes.slice(before);
      expect(loudestGain(made)).toBeLessThanOrEqual(level + 1e-9);
      const tones = made.filter(({ kind }) => kind === 'oscillator');
      expect(tones.length).toBeGreaterThan(0);
      for (const { started, stopped } of tones) {
        expect(started).toBeGreaterThanOrEqual(11);
        // A little room for the oscillator to stop after its sound is silent.
        expect(stopped ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(11 + ring + 0.05 + 1e-9);
      }
      // Every sound lets go of its nodes once it is over.
      for (const tone of tones) expect(tone.onended).toBeTypeOf('function');
      for (const tone of tones) tone.onended?.();
    },
  );

  it('ends in a step that can never reach full scale', () => {
    const { context, nodes } = fakeContext();
    webAudioSynth(context);
    const curve = nodes.find(({ kind }) => kind === 'shaper')?.curve ?? new Float32Array();
    expect(curve.length).toBeGreaterThan(1000);
    expect(Math.max(...curve.map(Math.abs))).toBeLessThanOrEqual(CEILING);
  });

  it('fades the whole up to the master volume and down to nothing', () => {
    const { context, nodes } = fakeContext();
    const synth = webAudioSynth(context);
    const master = nodes.find(({ kind }) => kind === 'gain');
    synth.fade(true);
    synth.fade(false);
    expect(master?.gain.points).toEqual([MASTER, 0]);
  });

  it('darkens the chords and calms the wind at night', () => {
    const { context, nodes } = fakeContext();
    const synth = webAudioSynth(context);
    const gains = nodes.filter(({ kind }) => kind === 'gain');
    synth.setNight(0);
    const day = gains.map(({ gain }) => gain.points.at(-1) ?? 0);
    synth.setNight(1);
    const night = gains.map(({ gain }) => gain.points.at(-1) ?? 0);
    const filters = nodes.filter(({ kind }) => kind === 'filter');
    expect(filters.some(({ frequency }) => (frequency.points.at(-1) ?? 2000) < 1500)).toBe(true);
    expect(Math.max(...night)).toBeLessThan(Math.max(...day));
    for (const value of day) expect(value).toBeLessThanOrEqual(LEVELS.air.gain);
  });

  it('pauses, goes on and closes a live context, and lets a recording one be', async () => {
    const calls: string[] = [];
    const live = fakeContext().context as unknown as Record<string, unknown>;
    for (const name of ['suspend', 'resume', 'close']) {
      live[name] = async () => void calls.push(name);
    }
    const synth = webAudioSynth(live as unknown as BaseAudioContext);
    await synth.suspend();
    await synth.resume();
    await synth.close();
    expect(calls).toEqual(['suspend', 'resume', 'close']);

    const recording = webAudioSynth(fakeContext().context);
    await expect(recording.suspend()).resolves.toBeUndefined();
    await expect(recording.resume()).resolves.toBeUndefined();
    await expect(recording.close()).resolves.toBeUndefined();
  });

  it('knows the time of its context', () => {
    expect(webAudioSynth(fakeContext().context).now()).toBe(10);
  });
});
