/**
 * Carnatic ragas and talas. A raga is more than a scale: it may climb by other
 * notes than it falls by, it rests on some notes and shakes others, and it is
 * heard against a drone, with no chords.
 */

/** One note of a tune before it is put in a raga: a step of a seven-note scale, 0 being Sa and 7 the next Sa, and its length in eighths. */
export interface MotifNote {
  degree: number;
  length: number;
}
export type Motif = readonly MotifNote[];

export interface Raga {
  id: string;
  name: string;
  /** Arohana and avarohana, as semitones above Sa within one octave. */
  up: readonly number[];
  down: readonly number[];
  /** Where a phrase may start and end: Sa, one in the middle, one above it. All are in both `up` and `down`. */
  rests: readonly [0, number, number];
  /** What the drone plays beside Sa: Pa, or Ma where the raga has no Pa. */
  drone: 5 | 7;
  /** Notes only touched on the way down, never held. */
  passing?: readonly number[];
}

export const RAGAS: readonly Raga[] = [
  { id: "mohanam", name: "Mohanam", up: [0, 2, 4, 7, 9], down: [0, 2, 4, 7, 9], rests: [0, 4, 7], drone: 7 },
  { id: "hamsadhwani", name: "Hamsadhwani", up: [0, 2, 4, 7, 11], down: [0, 2, 4, 7, 11], rests: [0, 4, 7], drone: 7 },
  { id: "hindolam", name: "Hindolam", up: [0, 3, 5, 8, 10], down: [0, 3, 5, 8, 10], rests: [0, 3, 5], drone: 5 },
  { id: "madhyamavati", name: "Madhyamavati", up: [0, 2, 5, 7, 10], down: [0, 2, 5, 7, 10], rests: [0, 2, 7], drone: 7 },
  { id: "shuddha-saveri", name: "Shuddha Saveri", up: [0, 2, 5, 7, 9], down: [0, 2, 5, 7, 9], rests: [0, 5, 7], drone: 7 },
  { id: "amritavarshini", name: "Amritavarshini", up: [0, 4, 6, 7, 11], down: [0, 4, 6, 7, 11], rests: [0, 4, 7], drone: 7 },
  { id: "abheri", name: "Abheri", up: [0, 3, 5, 7, 10], down: [0, 2, 3, 5, 7, 9, 10], rests: [0, 5, 7], drone: 7 },
  { id: "bilahari", name: "Bilahari", up: [0, 2, 4, 7, 9], down: [0, 2, 4, 5, 7, 9, 11], rests: [0, 4, 7], drone: 7 },
  { id: "arabhi", name: "Arabhi", up: [0, 2, 5, 7, 9], down: [0, 2, 4, 5, 7, 9, 11], rests: [0, 5, 7], drone: 7, passing: [4, 11] },
  { id: "kalyani", name: "Kalyani", up: [0, 2, 4, 6, 7, 9, 11], down: [0, 2, 4, 6, 7, 9, 11], rests: [0, 4, 7], drone: 7 },
  { id: "shankarabharanam", name: "Shankarabharanam", up: [0, 2, 4, 5, 7, 9, 11], down: [0, 2, 4, 5, 7, 9, 11], rests: [0, 4, 7], drone: 7 },
  { id: "kharaharapriya", name: "Kharaharapriya", up: [0, 2, 3, 5, 7, 9, 10], down: [0, 2, 3, 5, 7, 9, 10], rests: [0, 2, 7], drone: 7 },
  { id: "mayamalavagowla", name: "Mayamalavagowla", up: [0, 1, 4, 5, 7, 8, 11], down: [0, 1, 4, 5, 7, 8, 11], rests: [0, 4, 7], drone: 7 },
  { id: "revati", name: "Revati", up: [0, 1, 5, 7, 10], down: [0, 1, 5, 7, 10], rests: [0, 5, 7], drone: 7 },
  { id: "charukesi", name: "Charukesi", up: [0, 2, 4, 5, 7, 8, 10], down: [0, 2, 4, 5, 7, 8, 10], rests: [0, 4, 7], drone: 7 },
];

export interface Tala {
  id: string;
  name: string;
  /**
   * One cycle, a letter for each eighth: B is both hands on the first beat, T the
   * low stroke, N the ringing one, t the dry one, and a dot is silent.
   */
  strokes: string;
}

export const TALAS: readonly Tala[] = [
  { id: "adi", name: "Adi", strokes: "B.tNT.N.T.tNT.tN" },
  { id: "rupaka", name: "Rupaka", strokes: "B.tNT.N.T.tN" },
  { id: "misra-chapu", name: "Misra Chapu", strokes: "B.tN.tT.tNT.N." },
  { id: "khanda-chapu", name: "Khanda Chapu", strokes: "B.tNT.T.tN" },
];

/** Notes tuned against the drone, as ratios to Sa, instead of the piano's equal steps. */
const RATIOS = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 45 / 32, 3 / 2, 8 / 5, 5 / 3, 16 / 9, 15 / 8] as const;

/** A note of the raga in semitones above Sa, in its true tuning. */
export function tuned(semitones: number): number {
  const octave = Math.floor(semitones / 12);
  return 12 * (octave + Math.log2(RATIOS[semitones - 12 * octave]!));
}

/** The note `count` steps above or below another in a set that repeats each octave. */
function stepFrom(set: readonly number[], from: number, count: number): number {
  let at = from;
  for (let left = Math.abs(count); left > 0; left--) {
    const way = Math.sign(count);
    do at += way;
    while (!set.includes(((at % 12) + 12) % 12));
  }
  return at;
}

/** A resting note for a step of the scale: 0, 2, 4 and 7 are the three of them and the next Sa. */
export function restAt(raga: Raga, degree: number): number {
  const octave = Math.floor(degree / 7);
  const within = degree - 7 * octave;
  return 12 * octave + (within >= 6 ? 12 : raga.rests[within <= 1 ? 0 : within <= 3 ? 1 : 2]);
}

export interface SungNote {
  /** Above Sa. */
  semitones: number;
  /** In eighths. */
  length: number;
  /** Never swings, however long it is held: Sa, Pa and the raga's resting notes. */
  steady: boolean;
}

const LOWEST = -5;
const HIGHEST = 14;

/** Sings the shape of a tune in a raga: rises only by its arohana and falls only by its avarohana. */
export function sing(raga: Raga, motif: Motif): SungNote[] {
  const out: number[] = [];
  motif.forEach((note, i) => {
    if (i === 0) {
      out.push(restAt(raga, note.degree));
      return;
    }
    const from = out[i - 1]!;
    // A note may come twice in a row, but not three times.
    const leap = Math.max(-2, Math.min(2, note.degree - motif[i - 1]!.degree)) || (i > 1 && from === out[i - 2] ? 1 : 0);
    if (i === motif.length - 1) {
      // A tune that has used only two notes so far ends on a third.
      out.push(home(raga, from, leap, out.length > 2 && new Set(out).size < 3 ? out : [from]));
      return;
    }
    // A raga of five notes covers more ground in as many steps, so turn back in time.
    const way = leap > 0 ? raga.up : raga.down;
    let to = leap === 0 ? from : stepFrom(way, from, leap);
    // Nor should it rock between two notes.
    if (to !== from && to === out[i - 2]) to = stepFrom(way, to, Math.sign(leap));
    out.push(to > HIGHEST || to < LOWEST ? stepFrom(leap > 0 ? raga.down : raga.up, from, -leap) : to);
  });
  return out.map((semitones, i) => shape(raga, semitones, motif[i]!.length));
}

/** The nearest resting note that is not in `not`, the way the tune was going, or else the other way. */
function home(raga: Raga, from: number, way: number, not: readonly number[]): number {
  const rests = [-1, 0, 1].flatMap((octave) => raga.rests.map((r) => r + 12 * octave)).filter((r) => r >= LOWEST && r <= HIGHEST && !not.includes(r));
  const near = (all: number[]): number | undefined => all.sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || a - b)[0];
  return near(rests.filter((r) => Math.sign(r - from) === Math.sign(way))) ?? near(rests)!;
}

function shape(raga: Raga, semitones: number, length: number): SungNote {
  const within = ((semitones % 12) + 12) % 12;
  if (raga.passing?.includes(within)) return { semitones, length: 1, steady: true };
  return { semitones, length, steady: within === 7 || raga.rests.includes(within) };
}

/** A climb: as many steps up the arohana as the tune has notes, and on to a resting note. */
export function climb(raga: Raga, motif: Motif): SungNote[] {
  const line = [restAt(raga, Math.min(...motif.map((n) => n.degree))) % 12];
  while (line.length < motif.length || !raga.rests.includes(((line.at(-1)! % 12) + 12) % 12)) line.push(stepFrom(raga.up, line.at(-1)!, 1));
  return line.map((semitones, i) => shape(raga, semitones, i === line.length - 1 ? 5 : 1));
}

/** A longer phrase that climbs the raga and comes down again, a little different each time. */
export function wander(raga: Raga, roll: (what: string) => number): SungNote[] {
  const lengths = [1, 1, 2, 2, 3];
  const line: number[] = [raga.rests[Math.floor(roll("start") * 2)]!];
  // From higher up, the way to Pa is too short to show the raga.
  const top = line[0]! > 0 || roll("top") < 0.6 ? 12 : 7;
  while (line.at(-1)! < top) {
    const from = line.at(-1)!;
    // Now and then a step back before going on.
    if (line.length > 1 && line.length < 6 && roll(`back${line.length}`) < 0.25) line.push(stepFrom(raga.down, from, -1));
    line.push(stepFrom(raga.up, line.at(-1)!, 1));
  }
  const end = raga.rests[Math.floor(roll("end") * 2)]!;
  while (line.at(-1)! > end) line.push(stepFrom(raga.down, line.at(-1)!, -1));
  return line.map((semitones, i) =>
    shape(raga, semitones, i === line.length - 1 ? 6 : lengths[Math.floor(roll(`length${i}`) * lengths.length)]!));
}
