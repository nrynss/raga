/** What goes on around the tune: the tanpura, the mridangam and a flute that wanders by itself. All are written one eighth at a time. */
import { chance } from "./chance";
import type { FluteSettings, Note, Scene, Sound } from "./notes";
import { tuned, wander, type Raga, type SungNote, type Tala } from "./raga";

export interface Carnatic {
  raga: Raga;
  tala: Tala;
}

/** In steps. The four strings are plucked one after another, over and over. */
const TANPURA_ROUND = 8;
const FLUTE_EVERY = 64;
/** How far a held note swings at most, in cents each way. */
const WIDEST_SHAKE = 85;

/** How a note is come to and held: a slide from the one before it, and a swing. */
export function gamaka(note: SungNote, before: SungNote | undefined, amount: number): Pick<Note, "slide" | "shake"> {
  const gap = before ? tuned(before.semitones) - tuned(note.semitones) : 0;
  return {
    ...(amount > 0.05 && gap !== 0 && Math.abs(gap) < 5.5 ? { slide: gap } : {}),
    ...(amount > 0.05 && !note.steady && note.length >= 2 ? { shake: amount * WIDEST_SHAKE } : {}),
  };
}

export function drone({ raga }: Carnatic, sa: number, step: number, scene: Scene): Note[] {
  const notes: Note[] = [];
  const add = (sound: Sound, semitones: number, length: number, gain: number): void => {
    notes.push({ layer: "background", sound, midi: sa + tuned(semitones), at: 0, length, gain });
  };
  const string = (step % TANPURA_ROUND) / 2;
  if (Number.isInteger(string)) add("tanpura", [raga.drone - 12, 0, 0, -12][string]!, 9, string === 3 ? 0.8 : 0.65);
  if (step % (2 * TANPURA_ROUND) === 0 && !scene.night) {
    add("pad", 12, 2 * TANPURA_ROUND + 1, 0.35);
    add("pad", 12 + raga.drone, 2 * TANPURA_ROUND + 1, 0.25);
  }
  return notes;
}

/** The phrase that starts on this step, if one does: a flute that wanders up the raga and down again. */
export function flute({ raga }: Carnatic, sa: number, seed: number, step: number, scene: Scene, settings: FluteSettings): Note[] {
  const notes: Note[] = [];
  const turn = Math.floor(step / FLUTE_EVERY);
  const roll = (what: string): number => chance(seed, "flute", turn, what);
  if (step % FLUTE_EVERY === 16 && scene.alive > 0 && !scene.hard && roll("plays") < (scene.night ? 0.4 : 0.55 + settings.density * 0.45)) {
    let at = 0;
    const line = wander(raga, roll);
    line.forEach((note, i) => {
      notes.push({
        layer: "background", sound: "flute", midi: sa + 12 + tuned(note.semitones), at, length: note.length + 0.4,
        gain: scene.night ? 0.6 : 0.9, ...gamaka(note, line[i - 1], settings.gamaka),
      });
      at += note.length;
    });
  }
  return notes;
}

/** Three times the same three strokes, the last ending just before the first beat comes round. */
const CADENCE = "tNT".repeat(3);

export function mridangam({ tala }: Carnatic, sa: number, seed: number, step: number, scene: Scene, density: number): Note[] {
  const cycle = tala.strokes.length;
  const at = step % cycle;
  const round = Math.floor(step / cycle);
  if (round === 0) return [];
  const notes: Note[] = [];
  const hit = (sound: Sound, midi: number, gain: number, late = 0): void => {
    notes.push({ layer: "beats", sound, midi, at: late, length: 1, gain });
  };
  const cadence = round % 4 === 3 && cycle >= 12 && !scene.night ? at - (cycle - CADENCE.length) : -1;
  const stroke = cadence >= 0 ? CADENCE[cadence]! : tala.strokes[at]!;
  const loud = at === 0 ? 1 : 0.72;
  if (stroke === "B" || stroke === "T") hit("thom", sa - 12, loud);
  if (stroke === "B" || stroke === "N") hit("nam", sa + 12, (scene.night ? 0.5 : 0.8) * loud);
  if (scene.night) return notes;
  if (stroke === "t") hit("tap", 74, 0.5);
  // Quick dry strokes fill the gaps when more is going on.
  if (!scene.hard && cadence < 0 && chance(seed, "quick", step) < density * 0.5) hit("tap", 78, 0.28, 0.5);
  return notes;
}
