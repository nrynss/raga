/** Plays the notes with the browser's own oscillators and filters: no samples and no library. */
import { chance } from "./chance";
import type { Layer, Note, Sound } from "./notes";
import { pluckOf } from "./strings";

export interface SynthSettings {
  /** All from 0 to 1. */
  volume: number;
  background: number;
  beats: number;
  moments: number;
  warmth: number;
  space: number;
  odd: number;
}

const LAYERS: readonly Layer[] = ["background", "beats", "moments"];
const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Evens the instruments out to the same loudness. */
const LEVEL: Readonly<Record<Sound, number>> = {
  pad: 0.075, tap: 0.42, tanpura: 0.05, flute: 0.17, thom: 0.36, nam: 0.2, guitar: 0.34, bowl: 0.27,
};

function noise(ctx: BaseAudioContext, seconds: number, shape: (t: number) => number): AudioBuffer {
  const length = Math.floor(seconds * ctx.sampleRate);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let x = 0x9e3779b9 + c * 7919;
    for (let i = 0; i < length; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      data[i] = (x / 2 ** 31) * shape(i / ctx.sampleRate);
    }
  }
  return buffer;
}

/** Leaves the sound alone up to 0.8 and rounds off what the limiter lets past, so that nothing ever clips. */
const ROUNDED = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  return Math.abs(x) <= 0.8 ? x : Math.sign(x) * (0.8 + 0.2 * Math.tanh((Math.abs(x) - 0.8) / 0.2));
});

/** Turns a bend, as a part of an octave either way, into how much faster a recording must play. */
const FASTER = Float32Array.from({ length: 2049 }, (_, i) => 2 ** (i / 1024 - 1) - 1);

/** The same noise for every synth of a page: it is large, and slow to make. */
const noises = new WeakMap<BaseAudioContext, { echo: AudioBuffer; air: AudioBuffer }>();

function noisesOf(ctx: BaseAudioContext): { echo: AudioBuffer; air: AudioBuffer } {
  let made = noises.get(ctx);
  if (!made) {
    made = { echo: noise(ctx, 3.6, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 1.9)), air: noise(ctx, 5, () => 1) };
    noises.set(ctx, made);
  }
  return made;
}

export class Synth {
  private readonly master: GainNode;
  private readonly room: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly layers: Record<Layer, GainNode>;
  private played = 0;
  /** Moves the pitch of the note being made, if it slides or swings. */
  private bend: ConstantSourceNode | null = null;
  private strokes: { after: number; level: number }[] = [];
  /** Whether that note slides in from the one before. */
  private sliding = false;

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode, private settings: SynthSettings) {
    // The limiter only catches the rare pile-up; the levels keep clear of it.
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -8, knee: 6, ratio: 12, attack: 0.004, release: 0.25 });
    this.master = new GainNode(ctx);
    this.tone = new BiquadFilterNode(ctx, { type: "lowpass", Q: 0.3 });
    this.room = new GainNode(ctx);
    const rumble = new BiquadFilterNode(ctx, { type: "highpass", frequency: 32, Q: 0.5 });
    const reverb = new ConvolverNode(ctx, { buffer: noisesOf(ctx).echo });
    const dull = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2600 });
    this.tone.connect(rumble).connect(this.master);
    this.room.connect(dull).connect(reverb).connect(this.master);
    this.master.connect(limiter).connect(new WaveShaperNode(ctx, { curve: ROUNDED })).connect(out);
    this.layers = Object.fromEntries(
      LAYERS.map((layer) => {
        const gain = new GainNode(ctx);
        gain.connect(this.tone);
        // Drums need less echo than the rest, or they blur.
        gain.connect(new GainNode(ctx, { gain: layer === "beats" ? 0.2 : 1 })).connect(this.room);
        return [layer, gain];
      }),
    ) as Record<Layer, GainNode>;
    this.apply(settings, 0);
  }

  apply(settings: SynthSettings, glide = 0.05): void {
    this.settings = settings;
    const now = this.ctx.currentTime;
    const to = (param: AudioParam, value: number): void => {
      if (glide > 0) param.setTargetAtTime(value, now, glide);
      else param.value = value;
    };
    // Squared, so that the sliders feel even to the ear.
    to(this.master.gain, settings.volume ** 2 * 1.25);
    for (const layer of LAYERS) to(this.layers[layer].gain, settings[layer] ** 2 * 2);
    to(this.room.gain, settings.space * 0.55);
    to(this.tone.frequency, 9000 - settings.warmth * 6800);
  }

  /** Cuts it off from the output, for good. */
  dispose(): void {
    this.master.disconnect();
  }

  play(note: Note, when: number, stepSeconds: number): void {
    // A hair early or late, as hands are, but always the same for the same note.
    const human = note.sound === "pad" ? 0 : chance("human", this.played++) * 0.014;
    const at = Math.max(this.ctx.currentTime, when + note.at * stepSeconds + human);
    const length = note.length * stepSeconds;
    const gain = note.gain * LEVEL[note.sound];
    const f = hertz(note.midi);
    const pan = new StereoPannerNode(this.ctx, { pan: note.sound === "thom" ? 0 : (chance("pan", note.sound, note.midi) - 0.5) * 0.7 });
    pan.connect(this.layers[note.layer]);
    this.bend = this.bending(note, at, length);
    this.sliding = (note.slide ?? 0) !== 0;
    this.strokes = (note.roll ?? []).map((level, i) => ({ after: ((i + 1) / 2) * stepSeconds, level }));
    this[note.sound](f, at, length, gain, pan);
    this.bend = null;
  }

  private bending({ slide = 0, shake = 0 }: Note, at: number, length: number): ConstantSourceNode | null {
    if (slide === 0 && shake === 0) return null;
    // No note rings for longer than this after its length.
    const end = at + length * 2 + 2;
    const bend = new ConstantSourceNode(this.ctx, { offset: 0 });
    const arrive = Math.min(0.17, length * 0.4);
    bend.offset.setValueAtTime(slide * 100, at);
    bend.offset.setValueAtTime(slide * 100, at + arrive * 0.25);
    bend.offset.linearRampToValueAtTime(0, at + arrive);
    if (shake > 0) {
      const swing = new GainNode(this.ctx, { gain: 0 });
      swing.gain.setValueAtTime(0, at + arrive);
      swing.gain.linearRampToValueAtTime(shake, at + arrive + 0.18);
      swing.gain.setTargetAtTime(0, at + length * 0.85, 0.12);
      swing.connect(bend.offset);
      this.oscillator("sine", 5.2, at + arrive, end, swing);
    }
    bend.start(at);
    bend.stop(end);
    return bend;
  }

  /** A gain that rises, holds and falls. Returns when it is silent. */
  private envelope(at: number, attack: number, hold: number, release: number, gain: number, out: AudioNode | AudioParam): { node: GainNode; end: number } {
    const node = new GainNode(this.ctx, { gain: 0 });
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(gain, at + attack);
    node.gain.setValueAtTime(gain, at + attack + hold);
    node.gain.exponentialRampToValueAtTime(gain * 0.001, at + attack + hold + release);
    if (out instanceof AudioNode) node.connect(out);
    else node.connect(out);
    return { node, end: at + attack + hold + release };
  }

  private oscillator(type: OscillatorType, frequency: number, at: number, end: number, out: AudioNode | AudioParam, detune = 0): OscillatorNode {
    const osc = new OscillatorNode(this.ctx, { type, frequency, detune });
    if (out instanceof AudioNode) osc.connect(out);
    else osc.connect(out);
    this.bend?.connect(osc.detune);
    osc.start(at);
    osc.stop(end + 0.05);
    return osc;
  }

  private quieter(gain: number, out: AudioNode): GainNode {
    const node = new GainNode(this.ctx, { gain });
    node.connect(out);
    return node;
  }

  /** Lets go of a note's own nodes once it has ended. */
  private free(last: AudioScheduledSourceNode, out: AudioNode): void {
    last.onended = () => out.disconnect();
  }

  private pad(f: number, at: number, length: number, gain: number, out: AudioNode): void {
    const { node, end } = this.envelope(at, Math.min(1.8, length * 0.35), length * 0.5, length * 0.55, gain, out);
    const filter = new BiquadFilterNode(this.ctx, { type: "lowpass", Q: 0.6 });
    const open = 1500 - this.settings.warmth * 900;
    filter.frequency.setValueAtTime(open * 0.5, at);
    filter.frequency.linearRampToValueAtTime(open, at + length * 0.45);
    filter.frequency.linearRampToValueAtTime(open * 0.5, end);
    filter.connect(node);
    const spread = 5 + this.settings.odd * 9;
    const oscs = [-spread, spread].map((cents) => this.oscillator("sawtooth", f, at, end, filter, cents));
    const last = this.oscillator("triangle", f / 2, at, end, filter);
    // The slightly odd part: the pitch drifts, as an old tape does.
    const drift = new GainNode(this.ctx, { gain: this.settings.odd * 9 });
    this.oscillator("sine", 0.23, at, end, drift);
    for (const osc of [...oscs, last]) drift.connect(osc.detune);
    this.free(last, out);
  }

  private tap(f: number, at: number, _length: number, gain: number, out: AudioNode): void {
    const { node, end } = this.envelope(at, 0.002, 0, 0.11, gain, out);
    this.hiss(1900, 0.8, at, end, node);
    this.free(this.oscillator("triangle", f, at, end, node), out);
  }

  /** A string over a curved bridge: its overtones open and close as it rings. */
  private tanpura(f: number, at: number, length: number, gain: number, out: AudioNode): void {
    const ring = Math.max(3, length);
    const { node, end } = this.envelope(at, 0.03, 0.1, ring, gain, out);
    const filter = new BiquadFilterNode(this.ctx, { type: "lowpass", Q: 5 });
    filter.frequency.setValueAtTime(f * 3, at);
    filter.frequency.linearRampToValueAtTime(Math.min(3800, f * 12), at + 0.7);
    filter.frequency.exponentialRampToValueAtTime(f * 3, end);
    filter.connect(node);
    this.oscillator("sawtooth", f, at, end, filter, 2);
    this.free(this.oscillator("sawtooth", f, at, end, filter, -2), out);
  }

  private flute(f: number, at: number, length: number, gain: number, out: AudioNode): void {
    const { node, end } = this.envelope(at, 0.06, length * 0.65, Math.max(0.18, length * 0.3), gain, out);
    this.hiss(Math.min(6000, f * 2), 2, at, end, this.quieter(0.07, node));
    this.oscillator("sine", f * 2, at, end, this.quieter(0.16, node));
    this.free(this.oscillator("triangle", f, at, end, node), out);
  }

  /** A clean electric guitar, plucked softly with the finger. */
  private guitar(f: number, at: number, length: number, gain: number, out: AudioNode): void {
    const pluck = pluckOf(this.ctx, 69 + 12 * Math.log2(f / 440));
    const speed = f / pluck.hertz;
    const { node, end } = this.envelope(at, this.sliding ? 0.03 : 0.012, Math.max(0.7, length), 0.35, gain, out);
    const filter = new BiquadFilterNode(this.ctx, { type: "lowpass", frequency: 2200, Q: 0.4 });
    const source = new AudioBufferSourceNode(this.ctx, { buffer: pluck.buffer, playbackRate: speed });
    source.connect(filter).connect(node);
    this.bend?.connect(new GainNode(this.ctx, { gain: 1 / 1200 })).connect(new WaveShaperNode(this.ctx, { curve: FASTER }))
      .connect(new GainNode(this.ctx, { gain: speed })).connect(source.playbackRate);
    // A note slid into is pulled out of the one before, with hardly a new pluck.
    source.start(at, this.sliding ? 0.045 : 0);
    source.stop(end + 0.05);
    this.free(source, out);
  }

  /** A china bowl with water in it, struck with a stick, and struck again if the note has a roll. */
  private bowl(f: number, at: number, length: number, gain: number, out: AudioNode): void {
    const ring = Math.max(0.9, length * 0.9);
    // One tone for all the strokes: a second one could cancel the first.
    const node = new GainNode(this.ctx, { gain: 0 });
    node.connect(out);
    node.gain.setValueAtTime(0, at);
    const strokes = [{ at, level: 1 }, ...this.strokes.map(({ after, level }) => ({ at: at + after, level }))];
    let loud = 0;
    strokes.forEach((stroke, i) => {
      const next = strokes[i + 1];
      loud = Math.min(1, Math.hypot(loud, stroke.level));
      node.gain.linearRampToValueAtTime(gain * loud, stroke.at + 0.002);
      // A bowl's overtones are not in tune with it, and die away first.
      for (const [ratio, level, part] of [[2.71, 0.3, 0.35], [5.15, 0.16, 0.16], [8.2, 0.07, 0.08]] as const) {
        const tone = this.envelope(stroke.at, 0.001, 0, (i === 0 ? ring : 0.9) * part, level * stroke.level * gain, out);
        this.oscillator("sine", f * ratio, stroke.at, tone.end, tone.node);
      }
      this.hiss(3800, 0.8, stroke.at, stroke.at + 0.02, this.envelope(stroke.at, 0.001, 0, 0.018, 0.35 * stroke.level * gain, out).node);
      if (next) loud *= 0.001 ** ((next.at - stroke.at) / ring);
      node.gain.exponentialRampToValueAtTime(gain * (next ? loud : loud * 0.001), next ? next.at : stroke.at + (i === 0 ? ring : 0.9));
    });
    const end = strokes.at(-1)!.at + (strokes.length === 1 ? ring : 0.9);
    this.free(this.oscillator("sine", f, at, end, node), out);
  }

  /** The drum's low head, pressed as it is struck. */
  private thom(f: number, at: number, _length: number, gain: number, out: AudioNode): void {
    const { node, end } = this.envelope(at, 0.003, 0.05, 0.38, gain, out);
    this.hiss(800, 0.7, at, end, this.envelope(at, 0.001, 0, 0.03, 0.7, node).node);
    const tone = this.oscillator("triangle", f, at, end, node);
    tone.frequency.setValueAtTime(f * 2.6, at);
    tone.frequency.exponentialRampToValueAtTime(f, at + 0.09);
    this.free(tone, out);
  }

  /** The drum's high head, tuned to Sa. */
  private nam(f: number, at: number, _length: number, gain: number, out: AudioNode): void {
    const { node, end } = this.envelope(at, 0.002, 0, 0.42, gain, out);
    this.hiss(2600, 0.8, at, end, this.envelope(at, 0.001, 0, 0.025, 0.6, node).node);
    this.oscillator("sine", f * 2, at, end, this.quieter(0.5, node));
    this.oscillator("sine", f * 3, at, end, this.quieter(0.2, node));
    this.free(this.oscillator("sine", f, at, end, node), out);
  }

  /** A short piece of noise around one pitch. */
  private hiss(frequency: number, q: number, at: number, end: number, out: AudioNode): AudioBufferSourceNode {
    const source = new AudioBufferSourceNode(this.ctx, { buffer: noisesOf(this.ctx).air, loop: true });
    source.connect(new BiquadFilterNode(this.ctx, { type: "bandpass", frequency, Q: q })).connect(out);
    source.start(at, chance("hiss", this.played) * 4);
    source.stop(end + 0.05);
    return source;
  }
}
