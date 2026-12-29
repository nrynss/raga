/** What the writing half (`recital.ts`, `carnatic.ts`) hands to the playing half (`synth.ts`). */

/** Each has its own volume. "moments" carries the tune. */
export type Layer = "background" | "beats" | "moments";
/** The mridangam is "thom" (low head), "nam" (high head) and "tap" (dry). "bowl" is the jalatharangam. */
export type Sound = "pad" | "tap" | "tanpura" | "flute" | "thom" | "nam" | "guitar" | "bowl";

export interface Note {
  layer: Layer;
  sound: Sound;
  /** A MIDI note number, which need not be whole: the ragas are not in the piano's tuning. */
  midi: number;
  /** When it starts, in eighths: from the beginning in a recital, from the current step in `carnatic.ts`. */
  at: number;
  /** In eighths. */
  length: number;
  /** 0 to 1. */
  gain: number;
  /** Starts this many semitones off its pitch and slides to it. */
  slide?: number;
  /** Swings about its pitch by this many cents each way. */
  shake?: number;
  /** Softer strokes that keep the note going, one every sixteenth: how loud each is beside the first. */
  roll?: readonly number[];
}

/** What `carnatic.ts` plays for. A recital always uses a plain day: `{ night: false, hard: false, alive: 1 }`. */
export interface Scene {
  /** Thins the drum out, and leaves out the pad under the tanpura. */
  night: boolean;
  /** Troubled times: the wandering flute and the quick strokes of the drum rest. */
  hard: boolean;
  /** How many there are to play for. The wandering flute rests at 0. */
  alive: number;
}

export interface FluteSettings {
  /** 0 to 1: how often the wandering flute plays by day. */
  density: number;
  /** 0 to 1: how much its notes slide and swing. */
  gamaka: number;
}
