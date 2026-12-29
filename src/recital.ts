/** The ragas one after another, in a random order, each played a little differently every time. */
import { chance } from "./chance";
import { drone, gamaka, mridangam } from "./carnatic";
import type { Note, Scene } from "./notes";
import { RAGAS, TALAS, tuned, wander, type Raga, type SungNote } from "./raga";
import { Synth, type SynthSettings } from "./synth";

/** Every raga is heard from the same Sa. */
const SA = 48;
/** An eighth, at 81 beats a minute. */
export const STEP_SECONDS = 0.37;
/** Silence between two ragas, in eighths. */
const PAUSE = 6;
/** How far ahead notes are handed to the browser. A page in the background is only woken once a second. */
const AHEAD_SECONDS = 2.5;
const FADE_SECONDS = 0.35;
export const SETTINGS: SynthSettings = { volume: 0.7, background: 0.8, beats: 0.5, moments: 0.85, warmth: 0.5, space: 0.45, odd: 0.35 };
/** The instruments that carry the tune. Each raga has two, which take turns. */
export type Lead = "flute" | "bowl" | "guitar";
export type Pair = readonly [Lead, Lead];
export const PAIRS: readonly Pair[] = [["flute", "bowl"], ["flute", "guitar"], ["bowl", "guitar"]];
const NAMES: Readonly<Record<Lead, string>> = { flute: "flute", bowl: "jalatharangam", guitar: "guitar" };
/** The bowls are heard an octave higher. They cannot slide or swell. */
const HIGHER: Readonly<Record<Lead, number>> = { flute: 0, bowl: 12, guitar: 0 };
const SHAKE: Readonly<Record<Lead, number>> = { flute: 0.6, bowl: 0, guitar: 0.5 };
const DAYTIME: Scene = { night: false, hard: false, alive: 1 };

export interface Recital {
  raga: Raga;
  /** The lead instruments, the one that opens first. */
  leads: readonly [string, string];
  /** In the order they start; `at` counts eighths from the beginning. */
  notes: Note[];
  /** In eighths, with the pause after it. */
  length: number;
}

/** A bowl's sound soon dies, so a long note is kept up with a roll of soft strokes. */
function roll(length: number): number[] {
  const strokes = length * 2 - 1;
  return Array.from({ length: strokes - 1 }, (_, i) => 0.31 + 0.24 * Math.sin((Math.PI * (i + 1)) / strokes));
}

/** About a minute of one raga: the tanpura, the scale up and down, then three phrases with the drum. */
export function recital(raga: Raga, seed: number, [first, second]: Pair): Recital {
  const notes: Note[] = [];
  const lead = (line: readonly SungNote[], from: number, sound: Lead): number => {
    let at = from;
    line.forEach((note, i) => {
      notes.push({
        layer: "moments", sound, midi: SA + 12 + HIGHER[sound] + tuned(note.semitones), at, length: note.length + 0.4, gain: 0.9,
        ...gamaka(note, line[i - 1], SHAKE[sound]),
        ...(sound === "bowl" && note.length >= 3 ? { roll: roll(note.length) } : {}),
      });
      at += note.length;
    });
    return at;
  };
  const scale = (line: readonly number[]): SungNote[] => line.map((semitones, i) => ({ semitones, length: i === line.length - 1 ? 5 : 2, steady: true }));

  const carnatic = { raga, tala: TALAS[0]! };
  let at = lead(scale([...raga.up, 12]), 8, first) + 1;
  at = lead(scale([12, ...[...raga.down].reverse()]), at, first);
  const drum = Math.ceil((at + 2) / 8) * 8;
  at = drum + 16;
  for (const [turn, sound] of [second, first, second].entries()) {
    at = lead(wander(raga, (what) => chance(seed, turn, what)), at, sound) + 3;
  }
  const end = at + 4;
  const place = (step: number, played: readonly Note[]): void => {
    for (const note of played) notes.push({ ...note, at: step + note.at });
  };
  for (let step = 0; step < end; step++) {
    place(step, drone(carnatic, SA, step, DAYTIME).filter((n) => n.sound === "tanpura"));
    // The drum leaves out its first cycle, which is why it is counted from the second.
    if (step >= drum && step < at - 2) place(step, mridangam(carnatic, SA, seed, step - drum + carnatic.tala.strokes.length, DAYTIME, 0.4));
  }
  return { raga, leads: [NAMES[first], NAMES[second]], notes: notes.sort((a, b) => a.at - b.at), length: end + PAUSE };
}

/** Deals out a set in a random order, all of it before any comes again, and never one twice in a row. */
export function* shuffled<T>(all: readonly T[], random: () => number): Generator<T, never> {
  let last: T | undefined;
  for (;;) {
    const left = [...all];
    while (left.length > 0) {
      const open = left.length > 1 ? left.filter((r) => r !== last) : left;
      last = open[Math.floor(random() * open.length)]!;
      left.splice(left.indexOf(last), 1);
      yield last;
    }
  }
}

export class RagaPlayer {
  private readonly gate: GainNode;
  private readonly synth: Synth;
  private readonly ragas: Generator<Raga, never>;
  private readonly pairs: Generator<Pair, never>;
  /** Called when another raga begins to be heard. */
  onRaga: ((playing: Recital) => void) | null = null;
  private now: Recital;
  private heard: Recital | null = null;
  /** When the raga being played began, by the context's clock. */
  private began: number;
  private next = 0;
  private wanted = false;
  private timer: ReturnType<typeof setInterval> | undefined;
  private rest: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly ctx: AudioContext, private readonly random: () => number = Math.random) {
    this.gate = new GainNode(ctx, { gain: 0 });
    this.gate.connect(ctx.destination);
    this.synth = new Synth(ctx, this.gate, SETTINGS);
    this.ragas = shuffled(RAGAS, random);
    this.pairs = shuffled(PAIRS, random);
    this.now = this.deal();
    this.began = ctx.currentTime + 0.1;
  }

  /** Starts, or goes on from where it was turned off. */
  async on(): Promise<void> {
    this.wanted = true;
    clearTimeout(this.rest);
    clearInterval(this.timer);
    await this.ctx.resume();
    // It may have been turned off, or off and on, while the sound was starting.
    if (!this.wanted) return;
    clearInterval(this.timer);
    this.fade(1);
    this.write();
    this.timer = setInterval(() => this.write(), 500);
  }

  /** Fades out, then stops the clock, so that nothing runs while it is off. */
  off(): void {
    this.wanted = false;
    clearInterval(this.timer);
    clearTimeout(this.rest);
    this.fade(0);
    this.rest = setTimeout(() => void this.ctx.suspend(), FADE_SECONDS * 1000 + 100);
  }

  private fade(to: number): void {
    const { currentTime } = this.ctx;
    this.gate.gain.cancelScheduledValues(currentTime);
    this.gate.gain.setTargetAtTime(to, currentTime, FADE_SECONDS / 4);
  }

  private deal(): Recital {
    const [a, b] = this.pairs.next().value;
    return recital(this.ragas.next().value, Math.floor(this.random() * 2 ** 31), this.random() < 0.5 ? [a, b] : [b, a]);
  }

  private write(): void {
    const { currentTime } = this.ctx;
    const due = (): number => this.began + (this.now.notes[this.next]?.at ?? this.now.length) * STEP_SECONDS;
    // After a long sleep it goes on from the next note, instead of playing all it missed at once.
    if (due() < currentTime - 0.2) this.began += currentTime - due();
    while (due() < currentTime + AHEAD_SECONDS) {
      const note = this.now.notes[this.next++];
      if (note) this.synth.play(note, this.began, STEP_SECONDS);
      else {
        this.began += this.now.length * STEP_SECONDS;
        this.now = this.deal();
        this.next = 0;
      }
    }
    // The next raga is written before the last one has died away.
    if (this.heard !== this.now && this.began <= currentTime + 0.25) {
      this.heard = this.now;
      this.onRaga?.(this.now);
    }
  }
}
