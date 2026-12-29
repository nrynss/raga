import { describe, expect, test } from "bun:test";
import { piecesOf, wholePiece } from "../src/ahead";
import { chance } from "../src/chance";
import { RAGAS, tuned } from "../src/raga";
import { PAIRS, recital, shuffled, STEP_SECONDS } from "../src/recital";
import { wavOf } from "../src/wav";
import kept from "./fingerprints.json";

describe("a recital", () => {
  test("every raga is played before any comes again, and never one twice in a row", () => {
    let n = 0;
    const order = shuffled(RAGAS, () => chance("order", n++));
    const played = Array.from({ length: RAGAS.length * 40 }, () => order.next().value.id);
    for (let i = 0; i < played.length; i += RAGAS.length) expect(new Set(played.slice(i, i + RAGAS.length)).size).toBe(RAGAS.length);
    expect(played.some((id, i) => id === played[i - 1])).toBe(false);
    expect(played.slice(0, RAGAS.length)).not.toEqual(played.slice(RAGAS.length, 2 * RAGAS.length));
  });

  test("opens with the raga's own scale, keeps to its notes, and lasts about a minute", () => {
    for (const raga of RAGAS) {
      for (let seed = 0; seed < 40; seed++) {
        const { notes, length } = recital(raga, seed, PAIRS[seed % PAIRS.length]!);
        const tune = notes.filter((n) => n.layer === "moments");
        expect(new Set(tune.map((n) => n.sound))).toEqual(new Set(PAIRS[seed % PAIRS.length]!));
        for (const n of tune) expect((n.roll?.length ?? 0) > 0).toBe(n.sound === "bowl" && n.length > 3);
        const sa = tune[0]!.sound === "bowl" ? 72 : 60;
        const scale = [...raga.up, 12, 12, ...[...raga.down].reverse()];
        expect(tune.slice(0, scale.length).map((n) => n.midi)).toEqual(scale.map((s) => sa + tuned(s)));
        const allowed = new Set([...raga.up, ...raga.down].map((s) => tuned(s).toFixed(6)));
        for (const n of tune) expect(allowed).toContain((((n.midi % 12) + 12) % 12).toFixed(6));
        expect(notes.every((n, i) => i === 0 || n.at >= notes[i - 1]!.at)).toBe(true);
        expect(length * STEP_SECONDS).toBeGreaterThan(40);
        expect(length * STEP_SECONDS).toBeLessThan(110);
      }
      expect(recital(raga, 1, PAIRS[0]!).notes).not.toEqual(recital(raga, 2, PAIRS[0]!).notes);
    }
  });

  test("is still the one Kindread played", () => {
    // Made with Kindread's own code at commit 94bbf3e. Pitches are rounded, as engines may differ in the last digit.
    for (const { raga, pair, seed, notes, print } of kept) {
      const made = recital(RAGAS.find((r) => r.id === raga)!, seed, PAIRS[pair]!);
      const text = JSON.stringify([made.length, made.notes], (_, value) => (typeof value === "number" ? Number(value.toFixed(6)) : value));
      expect([raga, pair, seed, made.notes.length, chance(text)]).toEqual([raga, pair, seed, notes, print]);
    }
  });
});

describe("music for a given time", () => {
  test("the same plan gets the same music, with the raga it names", () => {
    const plan = { title: "A test", music: "revati" };
    expect(piecesOf(plan, 40)).toEqual(piecesOf(plan, 40));
    expect(piecesOf(plan, 40)[0]!.recital.raga.id).toBe("revati");
    expect(piecesOf({ title: "A test" }, 40).length).toBe(1);
    expect(piecesOf({ title: "A test", music: "none" }, 40)).toEqual([]);
  });

  test("lasts exactly as long as asked, and never plays a raga twice in a row", () => {
    for (const music of ["revati", "kalyani", "mohanam", undefined]) {
      for (const seconds of [2, 33, 289, 5000]) {
        const pieces = piecesOf({ title: "A test", music }, seconds);
        expect(pieces.reduce((n, p) => n + p.seconds, 0)).toBeCloseTo(seconds, 6);
        pieces.forEach((p, i) => {
          expect(p.fadeIn + p.fadeOut).toBeLessThanOrEqual(p.seconds);
          expect(p.recital.leads).toContain("guitar");
          expect(p.recital.raga).not.toBe(pieces[i - 1]?.recital.raga);
        });
      }
    }
  });

  test("does not end on a few seconds of a new raga", () => {
    for (let i = 0; i < 40; i++) {
      for (const seconds of [50, 55, 60]) {
        const pieces = piecesOf({ title: `Film ${i}` }, seconds);
        expect(pieces.length === 1 || pieces.at(-1)!.seconds >= 10).toBe(true);
      }
    }
  });

  test("up to a minute is one raga as long as asked, and another length keeps the raga", () => {
    for (const seconds of [2, 18.7, 45, 60]) {
      for (const day of [1, 9, 39]) {
        const pieces = piecesOf({ title: `a run ${day}` }, seconds);
        expect(pieces.length).toBe(1);
        expect(pieces[0]!.seconds).toBeCloseTo(seconds, 6);
      }
    }
    for (let i = 0; i < 400; i++) expect(piecesOf({ title: `run ${i}` }, 60)[0]!.seconds).toBe(60);
    expect(piecesOf({ title: "a run 9" }, 20)[0]!.recital.raga).toBe(piecesOf({ title: "a run 9" }, 55)[0]!.recital.raga);
  });

  test("a whole piece is the recital and the pause after it", () => {
    const made = recital(RAGAS[0]!, 1, PAIRS[0]!);
    expect(wholePiece(made)).toEqual({ recital: made, seconds: made.length * STEP_SECONDS, fadeIn: 0, fadeOut: 0.5 });
  });
});

test("a WAV has a right header, and both channels in turn", () => {
  const view = new DataView(wavOf([Float32Array.of(0, 1, -2), Float32Array.of(0.5, -1, 0)], 48_000));
  const text = (at: number): string => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(at + i)));
  expect([text(0), text(8), text(12), text(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
  expect([view.byteLength, view.getUint32(4, true), view.getUint32(40, true)]).toEqual([56, 48, 12]);
  expect([view.getUint16(22, true), view.getUint32(24, true), view.getUint32(28, true)]).toEqual([2, 48_000, 192_000]);
  // Too loud a sample is held at the loudest there is.
  expect([0, 1, 2, 3, 4, 5].map((i) => view.getInt16(44 + 2 * i, true))).toEqual([0, 16384, 32767, -32767, -32767, 0]);
});
