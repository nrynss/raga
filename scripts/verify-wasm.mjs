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

function callHash(text) {
  const bytes = enc.encode(text);
  const p = e.blood_alloc(Math.max(bytes.length, 1), 16) >>> 0;
  try {
    if (bytes.length > 0) new Uint8Array(e.memory.buffer).set(bytes, p);
    return e.raga_chance_hash(p, bytes.length) >>> 0;
  } finally {
    e.blood_free(p, Math.max(bytes.length, 1));
  }
}

// Hashes measured from the TypeScript original.
assert.equal(e.raga_probe() >>> 0, 0x811c9dc5);
assert.equal(callHash("order|0"), 2577589944);
assert.equal(callHash("human|0"), 1741042678);
assert.equal(callHash("pan|flute|61.296011"), 1024027659);

console.log(`ok: ${wasmPath} (probe + ${3} hashes)`);