import { describe, expect, it } from 'vitest';
import { LEVELS, MASTER } from './levels.ts';
import { RINGS, webAudioSynth } from './synth.ts';

/** A value of a sound node that only writes down where it is sent. */
class FakeParam {
  value = 0;
  readonly points: number[] = [];
  readonly times: number[] = [];
  private note(value: number, time: number) {
    this.points.push(value);
    this.times.push(time);
    return this;
  }
  setValueAtTime = (value: number, time: number) => this.note(value, time);
  linearRampToValueAtTime = (value: number, time: number) => this.note(value, time);
  exponentialRampToValueAtTime = (value: number, time: number) => this.note(value, time);
  setTargetAtTime = (value: number, time: number) => this.note(value, time);
  cancelScheduledValues = () => this;
}

type FakeNode = {
  kind: string;
  gain: FakeParam;
  frequency: FakeParam;
  detune: FakeParam;
  Q: FakeParam;
  type: string;
  started?: number;
  stopped?: number;
  onended: (() => void) | null;
  connect(to: FakeNode): FakeNode;
  disconnect(): void;
  start(at: number): void;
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
      type: '',
      onended: null,
      connect: (to) => to,
      disconnect: () => {},
      start(at) {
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
    destination: make('destination'),
    createGain: () => make('gain'),
    createOscillator: () => make('oscillator'),
    createBiquadFilter: () => make('filter'),
  };
  return { context: context as unknown as BaseAudioContext, nodes };
}

const loudestGain = (nodes: readonly FakeNode[]) =>
  Math.max(...nodes.filter(({ kind }) => kind === 'gain').flatMap(({ gain }) => gain.points));

describe('webAudioSynth', () => {
  it.each([
    ['box', (s: ReturnType<typeof webAudioSynth>) => s.box(74, 11, 1), LEVELS.box.gain, RINGS.box],
    [
      'pad',
      (s: ReturnType<typeof webAudioSynth>) => s.pad(50, 11, 3),
      LEVELS.pad.gain,
      3 + RINGS.padFade,
    ],
    [
      'bird',
      (s: ReturnType<typeof webAudioSynth>) => s.bird(11, 1),
      LEVELS.nature.gain,
      RINGS.bird,
    ],
    [
      'cricket',
      (s: ReturnType<typeof webAudioSynth>) => s.cricket(11),
      LEVELS.nature.gain,
      RINGS.cricket,
    ],
    [
      'growth',
      (s: ReturnType<typeof webAudioSynth>) => s.growth(86, 11),
      LEVELS.growth.gain,
      RINGS.growth,
    ],
  ])(
    'keeps a %s within its level and within the time it is counted for',
    (_, play, level, ring) => {
      const { context, nodes } = fakeContext();
      const synth = webAudioSynth(context);
      const before = nodes.length;
      play(synth);
      const made = nodes.slice(before);
      expect(loudestGain(made)).toBeLessThanOrEqual(level + 1e-9);
      for (const { kind, started, stopped } of made.filter(({ kind: k }) => k === 'oscillator')) {
        expect(kind).toBe('oscillator');
        expect(started).toBe(11);
        // A little room for the oscillator to stop after its sound is silent.
        expect(stopped ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(11 + ring + 0.05 + 1e-9);
      }
    },
  );

  it('fades the whole up to the master volume and down to nothing', () => {
    const { context, nodes } = fakeContext();
    const synth = webAudioSynth(context);
    const master = nodes.find(({ kind }) => kind === 'gain');
    synth.fade(true);
    synth.fade(false);
    expect(master?.gain.points).toEqual([MASTER, 0]);
  });

  it('darkens the chords at night', () => {
    const { context, nodes } = fakeContext();
    const synth = webAudioSynth(context);
    synth.setNight(1);
    const filter = nodes.find(({ kind }) => kind === 'filter');
    expect(filter?.frequency.points.at(-1)).toBeLessThan(1500);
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
