/** Tunes to sing in the tests, drawn as Kindread drew those of its creatures. */
import { chance } from "../src/chance";
import type { Motif, MotifNote } from "../src/raga";

const pick = <T>(from: readonly T[], ...parts: ReadonlyArray<string | number>): T => from[Math.floor(chance(...parts) * from.length)]!;
const RESTING = [0, 2, 4] as const;

/** Three to five notes, from -3 to 7, that end on a resting note. */
export function motifOf(seed: number, id: string): Motif {
  const count = 3 + Math.floor(chance(seed, id, "count") * 3);
  const notes: MotifNote[] = [];
  let degree: number = pick(RESTING, seed, id, "start");
  for (let i = 0; i < count; i++) {
    if (i > 0) {
      const leap = pick([-2, -1, 1, 2, 2, 3], seed, id, "leap", i);
      degree += degree + leap > 7 || degree + leap < -3 ? -leap : leap;
    }
    notes.push({ degree, length: pick([1, 1, 2, 2, 3], seed, id, "length", i) });
  }
  const last = notes.at(-1)!;
  const octave = Math.floor(last.degree / 7) * 7;
  const near = [...RESTING, 7].map((d) => octave + d).sort((a, b) => Math.abs(a - last.degree) - Math.abs(b - last.degree) || a - b);
  return [...notes.slice(0, -1), { degree: near[0]!, length: Math.max(3, last.length) }];
}
