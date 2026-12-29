/** The ragas of `recital.ts` written ahead: to fill a given time, to be recorded, or to be played from any place. */
import { chance } from "./chance";
import { RAGAS } from "./raga";
import { PAIRS, recital, shuffled, STEP_SECONDS, type Pair, SETTINGS, type Recital } from "./recital";
import { Synth } from "./synth";

export const SAMPLE_RATE = 48_000;
/** The start and end of the whole, and the last echo of each raga, are faded, in seconds. */
const START_FADE = 1;
const END_FADE = 3;
const PIECE_FADE = 0.5;
/** The time does not end on less than this of a new raga. */
const LEAST_SECONDS = 12;
/** What is no longer than this gets a raga long enough for all of it: every one can be. */
const ONE_RAGA_SECONDS = 60;
const TRIES = 500;
/** The soft guitar is always one of the two. */
const LEADS = PAIRS.filter((pair) => pair.includes("guitar"));

export interface Piece {
  recital: Recital;
  seconds: number;
  /** Seconds it takes to come in and to go. */
  fadeIn: number;
  fadeOut: number;
}

/** One whole recital, with its last echo faded. */
export function wholePiece(made: Recital): Piece {
  return { recital: made, seconds: made.length * STEP_SECONDS, fadeIn: 0, fadeOut: PIECE_FADE };
}

/**
 * Ragas one after another that last exactly `seconds`: first the one whose id is `music`, or one drawn
 * by the title. "none" gives no music. The same plan and length always get the same music.
 */
export function piecesOf(plan: { title: string; music?: string }, seconds: number): Piece[] {
  if (plan.music === "none") return [];
  let drawn = 0;
  const random = (): number => chance("music", plan.title, drawn++);
  const pairs = shuffled(LEADS, random);
  const ragas = shuffled(RAGAS, random);
  const pieces: Piece[] = [];
  for (let left = seconds; left > 0.001; ) {
    const dealt = ragas.next().value;
    const raga = (pieces.length === 0 && RAGAS.find((r) => r.id === plan.music)) || dealt;
    // The one before may come up again when the plan chose it.
    if (raga === pieces.at(-1)?.recital.raga) continue;
    const [a, b] = pairs.next().value;
    const pair: Pair = random() < 0.5 ? [a, b] : [b, a];
    let made: Recital;
    let whole: number;
    let tries = 0;
    do {
      made = recital(raga, Math.floor(random() * 2 ** 31), pair);
      whole = made.length * STEP_SECONDS;
    } while (left > whole && (left <= ONE_RAGA_SECONDS || left - whole < LEAST_SECONDS) && ++tries < TRIES);
    pieces.push({ recital: made, seconds: Math.min(left, whole), fadeIn: pieces.length === 0 ? Math.min(START_FADE, left / 4) : 0, fadeOut: left <= whole ? Math.min(END_FADE, left / 2) : PIECE_FADE });
    left -= whole;
  }
  return pieces;
}

/** Fades a piece in and out, for one that is at `from` seconds when the clock says `now`. */
function fade(gain: AudioParam, { seconds, fadeIn, fadeOut }: Piece, now: number, from: number): void {
  const levelAt = (t: number): number => Math.max(0, Math.min(1, fadeIn > 0 ? t / fadeIn : 1, (seconds - t) / fadeOut));
  gain.setValueAtTime(levelAt(from), now);
  if (from < fadeIn) gain.linearRampToValueAtTime(1, now + fadeIn - from);
  if (from < seconds - fadeOut) gain.setValueAtTime(1, now + seconds - fadeOut - from);
  gain.linearRampToValueAtTime(0, now + seconds - from);
}

/** Puts a whole piece into a context that records. */
export function writePiece(ctx: OfflineAudioContext, piece: Piece): void {
  const out = new GainNode(ctx);
  fade(out.gain, piece, 0, 0);
  out.connect(ctx.destination);
  const synth = new Synth(ctx, out, SETTINGS);
  for (const note of piece.recital.notes) if (note.at * STEP_SECONDS < piece.seconds) synth.play(note, 0, STEP_SECONDS);
}

/** Plays a piece into memory, faster than it is heard. */
export function recordPiece(piece: Piece): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.round(piece.seconds * SAMPLE_RATE), SAMPLE_RATE);
  writePiece(ctx, piece);
  return ctx.startRendering();
}

const AHEAD_SECONDS = 1.5;
const STOP_SECONDS = 0.12;

/** Plays a piece aloud from any place in it. Make it in a click, or the browser may keep it silent. */
export class PiecePlayer {
  private readonly ctx = new AudioContext({ latencyHint: "playback" });
  private now: { piece: Piece; synth: Synth; brake: GainNode; began: number; timer: ReturnType<typeof setInterval> } | null = null;
  private rest: ReturnType<typeof setTimeout> | undefined;

  /** The piece being heard. */
  get piece(): Piece | null {
    return this.now?.piece ?? null;
  }

  /** How far into the piece it is, in seconds; null while the browser holds the sound back. */
  get at(): number | null {
    return this.now && this.ctx.state === "running" ? this.ctx.currentTime - this.now.began : null;
  }

  play(piece: Piece, at: number): void {
    const from = Math.max(0, Math.min(at, piece.seconds - 0.01));
    this.end();
    clearTimeout(this.rest);
    this.ctx.resume().catch(() => undefined);
    const start = this.ctx.currentTime;
    const gate = new GainNode(this.ctx);
    fade(gate.gain, piece, start, from);
    // Stopping has its own, so as not to disturb a fade that is under way.
    const brake = new GainNode(this.ctx);
    gate.connect(brake).connect(this.ctx.destination);
    const synth = new Synth(this.ctx, gate, SETTINGS);
    const began = start - from;
    const { notes } = piece.recital;
    let next = notes.findIndex((n) => n.at * STEP_SECONDS >= from);
    if (next < 0) next = notes.length;
    const write = (): void => {
      for (; next < notes.length && began + notes[next]!.at * STEP_SECONDS < this.ctx.currentTime + AHEAD_SECONDS; next++) synth.play(notes[next]!, began, STEP_SECONDS);
    };
    write();
    this.now = { piece, synth, brake, began, timer: setInterval(write, 300) };
  }

  stop(): void {
    if (!this.now) return;
    this.end();
    this.rest = setTimeout(() => void this.ctx.suspend().catch(() => undefined), STOP_SECONDS * 1000 + 100);
  }

  /** Quickly to silence, without a click. */
  private end(): void {
    if (!this.now) return;
    const { synth, brake, timer } = this.now;
    this.now = null;
    clearInterval(timer);
    brake.gain.setTargetAtTime(0, this.ctx.currentTime, STOP_SECONDS / 4);
    setTimeout(() => {
      synth.dispose();
      brake.disconnect();
    }, STOP_SECONDS * 1000 + 60);
  }
}
