// Proves the browser half loads and answers: the wasm path, checked from Node.
//   blood build raga.wasm --target wasm32-unknown-unknown --emit cdylib -o web/raga.wasm
//   node scripts/verify-wasm.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const wasmPath = resolve(process.argv[2] ?? "web/raga.wasm");
const { instance } = await WebAssembly.instantiate(readFileSync(wasmPath), {});
const e = instance.exports;
e.__wasm_call_ctors?.();

const enc = new TextEncoder();
const dec = new TextDecoder();

function alloc(bytes) {
  const p = e.blood_alloc(Math.max(bytes, 1), 16) >>> 0;
  assert.notEqual(p, 0);
  return p;
}

function withStr(s, fn) {
  const b = enc.encode(s);
  const p = alloc(b.length);
  try {
    if (b.length > 0) new Uint8Array(e.memory.buffer).set(b, p);
    return fn(p, b.length);
  } finally {
    e.blood_free(p, Math.max(b.length, 1));
  }
}

function callHash(text) {
  return withStr(text, (p, n) => e.raga_chance_hash(p, n) >>> 0);
}

function outCall(lenFn, fn) {
  const cap = lenFn() >>> 0;
  const p = alloc(cap);
  try {
    const got = fn(p, cap) >>> 0;
    assert.ok(got > 0 && got <= cap, `outCall got ${got} of ${cap}`);
    return dec.decode(new Uint8Array(e.memory.buffer, p, got));
  } finally {
    e.blood_free(p, cap);
  }
}

// 1. The probe and the hash, against hashes measured from the TypeScript original.
assert.equal(e.raga_probe() >>> 0, 0x811c9dc5);
assert.equal(callHash("order|0"), 2577589944);
assert.equal(callHash("human|0"), 1741042678);
assert.equal(callHash("pan|flute|61.296011"), 1024027659);

// 2. The lists the page fills its selects with.
const ragas = JSON.parse(outCall(e.raga_ragas_json_len, e.raga_ragas_json));
assert.equal(ragas.length, 15);
assert.equal(ragas[0].id, "mohanam");
assert.equal(ragas[0].up, "S R₂ G₃ P D₂ Ṡ");
assert.equal(ragas.find((r) => r.id === "hindolam").down, "Ṡ N₂ D₁ M₁ G₂ S");

const pairs = JSON.parse(outCall(e.raga_pairs_json_len, e.raga_pairs_json));
assert.deepEqual(pairs.map((p) => p.id), [
  "flute-bowl", "bowl-flute", "flute-guitar", "guitar-flute", "bowl-guitar", "guitar-bowl",
]);
assert.equal(pairs[0].label, "flute, then jalatharangam");
assert.equal(pairs[1].label, "jalatharangam, then flute");

// 3. A piece: meta, frames, render, WAV.
function pieceCall(spec) {
  const parts = [spec.raga, spec.seed >>> 0, spec.a, spec.b].map((v) =>
    typeof v === "string" ? enc.encode(v) : null);
  // Flatten into (ptr, len, seed, ptr, len, ptr, len).
  const bufs = parts.filter(Boolean);
  const ptrs = bufs.map((b) => { const p = alloc(b.length); new Uint8Array(e.memory.buffer).set(b, p); return p; });
  const args = [ptrs[0], bufs[0].length, spec.seed >>> 0, ptrs[1], bufs[1].length, ptrs[2], bufs[2].length];
  return {
    args,
    free() { ptrs.forEach((p, i) => e.blood_free(p, Math.max(bufs[i].length, 1))); },
  };
}

function callPieceFn(spec, lenFn, fn) {
  const c = pieceCall(spec);
  try {
    const cap = lenFn(...c.args) >>> 0;
    const p = alloc(cap);
    try {
      const got = fn(...c.args, p, cap) >>> 0;
      assert.ok(got > 0 && got <= cap);
      return dec.decode(new Uint8Array(e.memory.buffer, p, got));
    } finally {
      e.blood_free(p, cap);
    }
  } finally {
    c.free();
  }
}

const spec = { raga: "mohanam", seed: 7, a: "flute", b: "guitar" };
const meta = JSON.parse(callPieceFn(spec, e.raga_piece_meta_len, e.raga_piece_meta));
assert.equal(meta.raga, "mohanam");
assert.equal(meta.name, "Mohanam");
assert.deepEqual(meta.leads, ["flute", "guitar"]);
assert.equal(meta.up, "S R₂ G₃ P D₂ Ṡ");
assert.ok(meta.seconds > 40 && meta.seconds < 110, `seconds ${meta.seconds}`);

const score = JSON.parse(callPieceFn(spec, e.raga_piece_notes_len, e.raga_piece_notes));
assert.ok(score.length > 20, `score notes ${score.length}`);
const firstMelody = score.find((n) => n.layer === "moments");
assert.equal(firstMelody.sound, "flute");
assert.equal(firstMelody.at, 8);
assert.equal(firstMelody.midi, 60);
assert.ok(score.some((n) => n.layer === "beats"));
assert.ok(score.some((n) => n.layer === "background"));
for (let i = 1; i < score.length; i++) {
  assert.ok(score[i].at >= score[i - 1].at, `notes out of order at ${i}`);
}
const bad = pieceCall({ raga: "mohanam", seed: 7, a: "flute", b: "flute" });
try {
  assert.equal(e.raga_piece_notes_len(...bad.args) >>> 0, 0);
} finally {
  bad.free();
}

const c = pieceCall(spec);
let frames;
let pcmPtr;
let pcmBytes;
let pcm;
try {
  frames = e.raga_piece_frames(...c.args) >>> 0;
  assert.ok(frames > 48000 * 10);
  pcmBytes = frames * 8;
  pcmPtr = alloc(pcmBytes);
  const got = e.raga_piece_render(...c.args, pcmPtr, frames * 2) >>> 0;
  assert.equal(got, frames);
  pcm = new Float32Array(e.memory.buffer, pcmPtr, frames * 2).slice();
} finally {
  c.free();
}

let peak = 0;
let energy = 0;
for (let i = 0; i < pcm.length; i++) {
  const v = pcm[i];
  assert.ok(Number.isFinite(v), `non-finite sample at ${i}`);
  peak = Math.max(peak, Math.abs(v));
  energy += v * v;
}
const rms = Math.sqrt(energy / pcm.length);
assert.ok(peak < 1.0 && peak > 0.05, `peak ${peak}`);
assert.ok(rms > 0.005 && rms < 0.5, `rms ${rms}`);
// The fades leave the very start and end near silence.
assert.ok(Math.abs(pcm[0]) < 1e-3 && Math.abs(pcm[pcm.length - 1]) < 1e-3);
console.log(`render: ${frames} frames (${(frames / 48000).toFixed(1)} s), peak ${peak.toFixed(3)}, rms ${rms.toFixed(4)}`);

// 4. The same buffer wrapped as WAV.
const wavCap = 44 + frames * 4;
const wavPtr = alloc(wavCap);
let wav;
try {
  const got = e.raga_wav_bytes(pcmPtr, frames * 2, wavPtr, wavCap) >>> 0;
  assert.equal(got, wavCap);
  wav = new Uint8Array(e.memory.buffer, wavPtr, got).slice();
} finally {
  e.blood_free(wavPtr, wavCap);
  e.blood_free(pcmPtr, pcmBytes);
}
const view = new DataView(wav.buffer);
assert.equal(dec.decode(wav.subarray(0, 4)), "RIFF");
assert.equal(dec.decode(wav.subarray(8, 12)), "WAVE");
assert.equal(view.getUint32(24, true), 48000);
assert.equal(view.getUint16(22, true), 2);
assert.equal(view.getUint16(34, true), 16);
assert.equal(view.getUint32(40, true), frames * 4);

console.log(`ok: ${wasmPath} (probe, 3 hashes, 15 ragas, 6 pair orders, piece meta/notes/render/wav)`);
