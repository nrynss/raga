import { describe, expect, test } from "bun:test";
import { drone, flute, mridangam } from "../src/carnatic";
import { chance } from "../src/chance";
import { downLine, upLine } from "../src/notation";
import type { Note, Scene } from "../src/notes";
import { climb, RAGAS, restAt, sing, TALAS, tuned, wander, type Raga } from "../src/raga";
import { motifOf } from "./motifs";

const day: Scene = { night: false, hard: false, alive: 12 };
const full = { density: 1, gamaka: 0.6 };
const within = (n: number): number => ((n % 12) + 12) % 12;
const follows = (raga: Raga, line: number[]): void => {
  line.forEach((n, i) => {
    const before = line[i - 1];
    if (before === undefined || n === before) return;
    expect(n > before ? raga.up : raga.down).toContain(within(n));
  });
};

describe("raga", () => {
  test("resting notes are in the raga both ways, and so is the drone's", () => {
    for (const raga of RAGAS) for (const n of [...raga.rests, raga.drone]) expect(raga.up.includes(n) && raga.down.includes(n)).toBe(true);
  });

  test("a tune rises by the arohana, falls by the avarohana, and ends on a resting note", () => {
    for (const raga of RAGAS) {
      for (let seed = 0; seed < 60; seed++) {
        for (const id of ["a", "b", "c"]) {
          const motif = motifOf(seed, id);
          const line = sing(raga, motif).map((n) => n.semitones);
          follows(raga, line);
          if (line.length >= 4) expect(new Set(line).size).toBeGreaterThan(2);
          const rising = climb(raga, motif).map((n) => n.semitones);
          expect(rising.every((n, i) => i === 0 || n > rising[i - 1]!)).toBe(true);
          follows(raga, rising);
          expect(raga.rests.map(Number)).toContain(within(line.at(-1)!));
          expect(line.every((n) => n >= -8 && n <= 19)).toBe(true);
        }
        const phrase = wander(raga, (what) => chance(seed, what)).map((n) => n.semitones);
        follows(raga, phrase);
        expect(phrase.length).toBeLessThan(30);
      }
    }
  });

  test("Sa and Pa are never shaken, and are tuned pure", () => {
    for (const raga of RAGAS) {
      for (const n of wander(raga, (what) => chance(5, what))) if ([0, 7].includes(within(n.semitones))) expect(n.steady).toBe(true);
    }
    expect(2 ** (tuned(7) / 12)).toBeCloseTo(1.5, 6);
    expect(tuned(-12)).toBeCloseTo(-12, 6);
  });

  test("a tune can rest on Sa, the raga's other two resting notes and the next Sa", () => {
    for (const raga of RAGAS) expect([0, 2, 4, 7].map((degree) => restAt(raga, degree))).toEqual([...raga.rests, 12]);
  });

  test("the scales are written by their usual names", () => {
    const raga = (id: string) => RAGAS.find((r) => r.id === id)!;
    expect(upLine(raga("abheri").up)).toBe("S G₂ M₁ P N₂ Ṡ");
    expect(downLine(raga("abheri").down)).toBe("Ṡ N₂ D₂ P M₁ G₂ R₂ S");
    expect(upLine(raga("charukesi").up)).toBe("S R₂ G₃ M₁ P D₁ N₂ Ṡ");
  });

  test("the readme lists every raga with its scales, and every tala", async () => {
    const readme = await Bun.file(new URL("../README.md", import.meta.url)).text();
    for (const { name, up, down } of RAGAS) expect(readme).toContain(`| ${name} | ${upLine(up)} | ${downLine(down)} |`);
    for (const { name, strokes } of TALAS) expect(readme).toContain(`| ${name} | ${strokes.length} | \`${strokes}\` |`);
  });
});

describe("tanpura, flute and mridangam", () => {
  const SA = 48;
  const over = (steps: number, write: (step: number) => Note[]): Note[][] => Array.from({ length: steps }, (_, step) => write(step));

  test("the drone and the flute keep to the raga", () => {
    for (const raga of RAGAS) {
      const carnatic = { raga, tala: TALAS[0]! };
      const allowed = [...new Set([...raga.up, ...raga.down])].map(tuned);
      const notes = over(256, (step) => [...drone(carnatic, SA, step, day), ...flute(carnatic, SA, 3, step, day, full)]).flat();
      expect(new Set(notes.map((n) => n.sound))).toEqual(new Set(["tanpura", "pad", "flute"]));
      for (const n of notes) {
        const above = within(n.midi - SA);
        expect(allowed.some((a) => Math.min(Math.abs(a - above), 12 - Math.abs(a - above)) < 1e-6)).toBe(true);
      }
    }
  });

  test("a slide starts from the note that was heard before it", () => {
    let slides = 0;
    for (const raga of RAGAS) {
      for (let seed = 0; seed < 60; seed++) {
        const line = flute({ raga, tala: TALAS[0]! }, SA, seed, 16, day, full);
        line.forEach((n, i) => {
          if (n.slide === undefined) return;
          slides++;
          expect(n.midi + n.slide).toBeCloseTo(line[i - 1]!.midi, 6);
        });
      }
    }
    expect(slides).toBeGreaterThan(1000);
  });

  test("the flute rests in troubled times and when there is nobody to play for", () => {
    const flutes = (scene: Scene): number => over(640, (step) => flute({ raga: RAGAS[0]!, tala: TALAS[0]! }, SA, 3, step, scene, full)).flat().length;
    expect(flutes(day)).toBeGreaterThan(0);
    expect(flutes({ ...day, hard: true })).toBe(0);
    expect(flutes({ ...day, alive: 0 })).toBe(0);
  });

  test("the first beat of every cycle but the first is struck, in each tala", () => {
    for (const tala of TALAS) {
      const cycle = tala.strokes.length;
      const written = over(cycle * 8, (step) => mridangam({ raga: RAGAS[0]!, tala }, SA, 3, step, day, 0.5));
      expect(written.slice(0, cycle).flat()).toEqual([]);
      for (let i = cycle; i < written.length; i += cycle) {
        const struck = written[i]!.map((n) => n.sound);
        expect(struck).toContain("thom");
        expect(struck).toContain("nam");
      }
    }
  });

  test("the drum is thinner at night", () => {
    const strokes = (scene: Scene): Note[] => over(160, (step) => mridangam({ raga: RAGAS[0]!, tala: TALAS[0]! }, SA, 3, step, scene, 0.5)).flat();
    expect(strokes({ ...day, night: true }).length).toBeGreaterThan(0);
    expect(strokes({ ...day, night: true }).some((n) => n.sound === "tap")).toBe(false);
    expect(strokes(day).length).toBeGreaterThan(strokes({ ...day, night: true }).length * 1.5);
  });
});
