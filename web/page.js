/**
 * The listening page. It loads the Blood wasm, asks it for pieces, and plays what
 * the wasm renders. No samples and no libraries: the notes and the sound are both
 * written in Blood.
 *
 * The wasm side is stateless: every call carries raga id, seed and the two leads,
 * and answers through buffers this page allocates with `blood_alloc`.
 */

const SAMPLE_RATE = 48_000;
/** How long after a piece ends the next one is dealt, in seconds (matches the original's timer). */
const TICK_MS = 250;

const enc = new TextEncoder();
const dec = new TextDecoder();

/** The wasm exports, once loaded. */
let wasm = null;

/** What the page has dealt: raga, leads, seed and the wasm's account of it. */
let spec = null; // { ragaId, seed, a, b }
let meta = null; // parsed piece meta JSON
/** The rendered PCM, kept in wasm memory for reuse: { ptr, bytes, frames, audio }. */
let rendered = null;
let renderedFor = null; // the spec it was rendered for

let ragas = [];
let pairs = [];
let shuffleRagas = [];
let shufflePairs = [];
let atRaga = 0;
let atPair = 0;

let ctx = null; // AudioContext, made in a click
let source = null;
let playing = false;
let beganAt = 0;

const byId = (id) => document.getElementById(id);
const [name, leads, status, up, down] = ["name", "leads", "status", "up", "down"].map(byId);
const play = byId("play");
const download = byId("download");
const ragaChoice = byId("raga");
const pairChoice = byId("pair");

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function alloc(bytes) {
  const ptr = wasm.blood_alloc(Math.max(bytes, 1), 16) >>> 0;
  if (ptr === 0) throw new Error(`the wasm could not allocate ${bytes} bytes`);
  return ptr;
}

function free(ptr, bytes) {
  wasm.blood_free(ptr, Math.max(bytes, 1));
}

/** Calls `fn(...args, out, cap)` with a buffer sized by the matching `lenFn`. */
function outCall(lenFn, fn, ...args) {
  const cap = lenFn(...args) >>> 0;
  const ptr = alloc(cap);
  try {
    const got = fn(...args, ptr, cap) >>> 0;
    if (got === 0 || got > cap) throw new Error("the wasm gave no answer");
    return dec.decode(new Uint8Array(wasm.memory.buffer, ptr, got));
  } finally {
    free(ptr, cap);
  }
}

/** Calls `fn` with a string argument as a (ptr, len) pair. */
function strArg(s) {
  const bytes = enc.encode(s);
  const ptr = alloc(bytes.length);
  if (bytes.length > 0) new Uint8Array(wasm.memory.buffer).set(bytes, ptr);
  return [ptr, bytes.length];
}

function withStr(s, fn) {
  const [ptr, len] = strArg(s);
  try {
    return fn(ptr, len);
  } finally {
    free(ptr, len);
  }
}

function loadWasm() {
  return fetch("./raga.wasm").then((res) => {
    if (!res.ok) throw new Error(`raga.wasm: ${res.status}`);
    return WebAssembly.instantiateStreaming(res, {});
  }).then(({ instance }) => {
    const e = instance.exports;
    e.__wasm_call_ctors?.();
    if ((e.raga_probe() >>> 0) !== 0x811c9dc5) throw new Error("the wasm did not answer its probe");
    return e;
  });
}

/**
 * The arguments of one piece call: the raga id as (ptr, len), the seed, then
 * the two lead ids as (ptr, len) each. `free()` releases the three strings.
 */
function pieceArgs(s = spec) {
  const raga = strArg(s.ragaId);
  const a = strArg(s.a);
  const b = strArg(s.b);
  return {
    args: [...raga, s.seed >>> 0, ...a, ...b],
    free() {
      free(raga[0], raga[1]);
      free(a[0], a[1]);
      free(b[0], b[1]);
    },
  };
}

function callPiece(lenFn, fn, s = spec) {
  const call = pieceArgs(s);
  try {
    const cap = lenFn(...call.args) >>> 0;
    const ptr = alloc(cap);
    try {
      const got = fn(...call.args, ptr, cap) >>> 0;
      if (got === 0 || got > cap) throw new Error("the wasm gave no answer");
      return dec.decode(new Uint8Array(wasm.memory.buffer, ptr, got));
    } finally {
      free(ptr, cap);
    }
  } finally {
    call.free();
  }
}

function render(s = spec) {
  const call = pieceArgs(s);
  let ptr = 0;
  let bytes = 0;
  try {
    const frames = wasm.raga_piece_frames(...call.args) >>> 0;
    if (frames === 0) throw new Error("the piece has no length");
    bytes = frames * 8; // stereo f32
    ptr = alloc(bytes);
    // `mut out: [f32]` takes the element count, not the byte count.
    const got = wasm.raga_piece_render(...call.args, ptr, frames * 2) >>> 0;
    if (got !== frames) throw new Error(`the wasm rendered ${got} of ${frames} frames`);
    // De-interleave into an AudioBuffer while the view is fresh.
    const audio = new AudioBuffer({ length: frames, numberOfChannels: 2, sampleRate: SAMPLE_RATE });
    const f32 = new Float32Array(wasm.memory.buffer, ptr, frames * 2);
    const left = audio.getChannelData(0);
    const right = audio.getChannelData(1);
    for (let i = 0; i < frames; i++) {
      left[i] = f32[2 * i];
      right[i] = f32[2 * i + 1];
    }
    if (rendered) free(rendered.ptr, rendered.bytes);
    rendered = { ptr, bytes, frames, audio };
    renderedFor = { ...s };
    ptr = 0; // ownership moved
    return audio;
  } finally {
    if (ptr !== 0) free(ptr, bytes);
    call.free();
  }
}

function ensureRendered() {
  if (renderedFor && renderedFor.ragaId === spec.ragaId && renderedFor.seed === spec.seed &&
      renderedFor.a === spec.a && renderedFor.b === spec.b && rendered) return rendered.audio;
  return render();
}

function stopSound() {
  if (source) {
    source.onended = null;
    try { source.stop(); } catch { /* already stopped */ }
    source = null;
  }
  playing = false;
}

function startSound(audio, from = 0) {
  stopSound();
  source = ctx.createBufferSource();
  source.buffer = audio;
  source.connect(ctx.destination);
  source.start(0, Math.min(from, audio.duration - 0.01));
  beganAt = ctx.currentTime - from;
  playing = true;
}

function position() {
  return playing && ctx ? ctx.currentTime - beganAt : 0;
}

function show(next) {
  playing = next;
  play.textContent = next ? "Stop" : "Play";
  status.textContent = next ? "Playing" : "Stopped";
}

function nextOf(list, at) {
  return { item: list[at % list.length], at: at + 1 };
}

function deal() {
  let ragaId;
  if (ragaChoice.value === "") {
    const next = nextOf(shuffleRagas, atRaga);
    atRaga = next.at;
    ragaId = next.item;
  } else {
    ragaId = ragaChoice.value;
  }
  let index;
  if (pairChoice.value === "") {
    const next = nextOf(shufflePairs, atPair);
    atPair = next.at;
    index = next.item;
  } else {
    index = Number(pairChoice.value);
  }
  const [a, b] = pairs[index].id.split("-");
  const seed = Math.floor(Math.random() * 2 ** 31);
  spec = { ragaId, seed, a, b };
  meta = JSON.parse(callPiece(wasm.raga_piece_meta_len, wasm.raga_piece_meta));
  name.textContent = meta.name;
  leads.textContent = meta.leads.join(" and ");
  up.textContent = meta.up;
  down.textContent = meta.down;
}

async function inAClick(message, fn) {
  // Paint the waiting message first; the render itself is a long synchronous call.
  status.textContent = message;
  await new Promise((resolve) => setTimeout(resolve, 30));
  try {
    fn();
    return true;
  } catch (err) {
    console.error(err);
    status.textContent = "This browser could not make the piece.";
    return false;
  }
}

play.addEventListener("click", async () => {
  if (playing) {
    stopSound();
    show(false);
    return;
  }
  const ok = await inAClick("Making the piece…", () => {
    ctx ??= new AudioContext({ latencyHint: "playback" });
    ctx.resume().catch(() => undefined);
    const audio = ensureRendered();
    startSound(audio, 0);
    show(true);
  });
  if (!ok && ctx) ctx.suspend().catch(() => undefined);
});

download.addEventListener("click", async () => {
  if (download.getAttribute("aria-disabled") === "true") return;
  const as = `${spec.ragaId}-${spec.a}-${spec.b}-${spec.seed}.wav`;
  download.setAttribute("aria-disabled", "true");
  download.textContent = "Making the WAV…";
  status.textContent = "Making the WAV…";
  try {
    const ok = await inAClick("Making the WAV…", () => {
      ensureRendered();
      const cap = 44 + rendered.frames * 4;
      const out = alloc(cap);
      try {
        // `pcm: [f32]` takes the sample count (two per frame), `out` the byte cap.
        const got = wasm.raga_wav_bytes(rendered.ptr, rendered.frames * 2, out, cap) >>> 0;
        if (got !== cap) throw new Error(`the wasm wrote ${got} of ${cap} bytes`);
        const bytes = new Uint8Array(wasm.memory.buffer.slice(out, out + got));
        const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = as;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } finally {
        free(out, cap);
      }
    });
    if (!ok) return;
    show(playing);
  } finally {
    download.removeAttribute("aria-disabled");
    download.textContent = "Download WAV";
    if (status.textContent === "Making the WAV…") show(playing);
  }
});

for (const choice of [ragaChoice, pairChoice]) choice.addEventListener("change", () => {
  deal();
  if (playing) startSound(ensureRendered(), 0);
});

let dealing = false;

setInterval(() => {
  if (!dealing && playing && meta && position() >= meta.seconds) {
    dealing = true;
    deal();
    inAClick("Making the next piece…", () => {
      startSound(ensureRendered(), 0);
      show(true);
    }).then((ok) => {
      dealing = false;
      if (!ok) show(false);
    });
  }
}, TICK_MS);

async function start() {
  status.textContent = "Loading…";
  try {
    wasm = await loadWasm();
  } catch (err) {
    console.error(err);
    status.textContent = "The sound could not be loaded in this browser.";
    return;
  }
  ragas = JSON.parse(outCall(wasm.raga_ragas_json_len, wasm.raga_ragas_json));
  pairs = JSON.parse(outCall(wasm.raga_pairs_json_len, wasm.raga_pairs_json));
  shuffleRagas = shuffle(ragas.map((r) => r.id));
  shufflePairs = shuffle(pairs.map((_, i) => i));

  ragaChoice.add(new Option("Shuffle all 15", ""));
  for (const { id, name: label } of ragas) ragaChoice.add(new Option(label, id));
  pairChoice.add(new Option("Shuffle", ""));
  pairs.forEach((p, i) => pairChoice.add(new Option(p.label, String(i))));

  deal();
  show(false);
}

start();