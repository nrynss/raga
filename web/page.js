// The Valve Set: the receiver's brain.
//
// Loads the main wasm for lists, piece descriptions and WAV encoding. Whole
// pieces are rendered in a Web Worker (the script lives in index.html) so the
// page never blocks: while one piece plays, the next is already being tuned in.
//
// The wasm is stateless: a piece is named by raga, seed and two lead ids.

const SAMPLE_RATE = 48000;
// Eighth note, matching STEP_SECONDS in lib/recital.blood.
const STEP = 0.37;
// Adi tala, as lib/raga.blood writes it: B both hands, T low, N ringing, t dry, . silence.
const TALA = "B.tNT.N.T.tNT.tN";
const TALA_LEVEL = { B: 1, N: 0.82, T: 0.62, t: 0.44, ".": 0.07 };
// Semitone above Sa (0..12) for each swara name the notation uses.
const SEMI = {
  "S": 0, "R₁": 1, "R₂": 2, "G₂": 3, "G₃": 4, "M₁": 5, "M₂": 6,
  "P": 7, "D₁": 8, "D₂": 9, "N₂": 10, "N₃": 11, "Ṡ": 12,
};
const STORE_VOLUME = "raga.volume.v1";
const SWITCH_DEBOUNCE = 130;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const enc = new TextEncoder();
const dec = new TextDecoder();

const $ = (id) => document.getElementById(id);
const dom = {
  receiver: $("receiver"),
  status: $("status"),
  statusLive: $("status-live"),
  tuner: $("tuner"),
  tunerNeedle: $("tuner-needle"),
  name: $("raga-name"),
  leads: $("leads"),
  duration: $("duration"),
  ladder: $("ladder"),
  band: $("band"),
  pointer: document.querySelector(".band__pointer"),
  autoRaga: $("auto-raga"),
  play: $("play"),
  playCaption: $("play-caption"),
  stop: $("stop"),
  next: $("next"),
  eye: $("eye"),
  eyeWedge: $("eye-wedge"),
  mute: $("mute"),
  volume: $("volume"),
  seek: $("seek"),
  elapsed: $("elapsed"),
  total: $("total"),
  autoPair: $("auto-pair"),
  presets: $("presets"),
  copy: $("copy"),
  wav: $("wav"),
  notice: $("notice"),
  live: $("live"),
};

const WASM_URL = new URL("./raga.wasm", location.href).href;

// ---------------------------------------------------------------------------
// State

let wasm = null;
let ragas = [];
let pairs = [];
let ragaById = new Map();

let worker = null;
let workerBusy = false;
let workerKey = "";
let workerSeq = 0;

// Tuning state: are the raga and the leads wandering (auto) or held?
let autoRaga = true;
let autoPair = true;
let pinnedRaga = null;
let pinnedPair = null;
let ragaBag = [];
let pairBag = [];
let lastDrawnRaga = null;
let lastDrawnPair = null;

let currentSpec = null;
let currentKey = "";
let currentMeta = null;
let currentAudio = null; // { key, buffer }
let currentFailed = false;
let nextSpec = null;
let nextAudio = null;
let nextFailed = false; // the prefetch failed: leave it until the piece is asked for
let firstPresent = true;
let currentNotes = [];
let melody = [];
let swaraEls = [];
let laneSets = { up: new Set(), down: new Set() };
let litGroups = [];
let litIndex = -1;
let lastLane = "up";

// Transport state
let wantPlay = false; // the knob says Stop (playing, or tuning in to play)
let playing = false; // a source is running
let position = 0; // seconds, when not playing
let scrubbing = false;
let ctx = null;
let master = null;
let source = null;
let sourceGain = null;
let staticSource = null;
let staticGain = null;
let beganAt = 0;
let volume = 0.9;
let muted = false;

let statusKind = "loading";
let needleTuning = false;
let switchTimer = 0;
let raf = 0;
let bandSyncing = false;
let bandSyncTimer = 0;
let bandTimer = 0;
let drag = null;
let suppressClick = false;
let noticeTimer = 0;

const stationEls = new Map();
const presetEls = new Map();

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const keyOf = (spec) => `${spec.raga}|${spec.seed}|${spec.a}|${spec.b}`;
const randomSeed = () => Math.floor(Math.random() * 0x7fffffff);
const fmtTime = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

// ---------------------------------------------------------------------------
// Shuffling: every raga before any comes again, and never twice in a row.

function shuffled(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function drawFrom(bag, all, avoid) {
  if (bag.length === 0) bag.push(...shuffled(all));
  if (bag.length > 1 && avoid != null && bag[bag.length - 1] === avoid) {
    const j = Math.floor(Math.random() * (bag.length - 1));
    [bag[j], bag[bag.length - 1]] = [bag[bag.length - 1], bag[j]];
  }
  return bag.pop();
}

function drawRaga(avoid) {
  const id = drawFrom(ragaBag, ragas.map((r) => r.id), avoid);
  lastDrawnRaga = id;
  return id;
}

function drawPair(avoid) {
  const idx = drawFrom(pairBag, pairs.map((_, i) => i), avoid);
  lastDrawnPair = idx;
  return idx;
}

function pairIndexFor(spec) {
  const id = `${spec.a}-${spec.b}`;
  return pairs.findIndex((p) => p.id === id);
}

/** A new piece from the current tuning state, avoiding a raga/pair if a reference is given. */
function makeSpec(avoidRaga = null, avoidPair = null) {
  const raga = pinnedRaga ?? drawRaga(avoidRaga);
  const pairIdx = pinnedPair ?? drawPair(avoidPair);
  const pair = pairs[pairIdx];
  const [a, b] = pair.id.split("-");
  return { raga, seed: randomSeed(), a, b };
}

// ---------------------------------------------------------------------------
// Main wasm: lists, piece descriptions, WAV encoding.

function alloc(n) {
  const ptr = wasm.blood_alloc(Math.max(n, 1), 16) >>> 0;
  if (!ptr) throw new Error("the wasm could not allocate");
  return ptr;
}

function release(ptr, n) {
  wasm.blood_free(ptr, Math.max(n, 1));
}

function putStr(text) {
  const bytes = enc.encode(text);
  const ptr = alloc(bytes.length);
  if (bytes.length) new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
  return { ptr, len: bytes.length };
}

function dropStr(s) {
  release(s.ptr, s.len);
}

async function loadMainWasm() {
  const res = await fetch(WASM_URL);
  if (!res.ok) throw new Error(`raga.wasm: ${res.status}`);
  const buf = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(buf, {});
  const e = instance.exports;
  e.__wasm_call_ctors?.();
  if ((e.raga_probe() >>> 0) !== 0x811c9dc5) throw new Error("the wasm did not answer its probe");
  wasm = e;
}

function wasmOut(lenFn, fillFn) {
  const cap = lenFn() >>> 0;
  if (!cap) throw new Error("the wasm gave no length");
  const ptr = alloc(cap);
  try {
    const got = fillFn(ptr, cap) >>> 0;
    if (!got || got > cap) throw new Error("the wasm gave no answer");
    return dec.decode(new Uint8Array(wasm.memory.buffer, ptr, got));
  } finally {
    release(ptr, cap);
  }
}

function metaFor(spec) {
  const r = putStr(spec.raga);
  const a = putStr(spec.a);
  const b = putStr(spec.b);
  try {
    const args = [r.ptr, r.len, spec.seed >>> 0, a.ptr, a.len, b.ptr, b.len];
    const cap = wasm.raga_piece_meta_len(...args) >>> 0;
    if (!cap) return null;
    const ptr = alloc(cap);
    try {
      const got = wasm.raga_piece_meta(...args, ptr, cap) >>> 0;
      if (!got || got > cap) return null;
      return JSON.parse(dec.decode(new Uint8Array(wasm.memory.buffer, ptr, got)));
    } finally {
      release(ptr, cap);
    }
  } finally {
    dropStr(r);
    dropStr(a);
    dropStr(b);
  }
}

/** The note script of one piece from the wasm, or an empty list if the export is absent. */
function notesFor(spec) {
  if (!wasm || typeof wasm.raga_piece_notes_len !== "function" || typeof wasm.raga_piece_notes !== "function") return [];
  const r = putStr(spec.raga);
  const a = putStr(spec.a);
  const b = putStr(spec.b);
  try {
    const args = [r.ptr, r.len, spec.seed >>> 0, a.ptr, a.len, b.ptr, b.len];
    const cap = wasm.raga_piece_notes_len(...args) >>> 0;
    if (!cap) return [];
    const ptr = alloc(cap);
    try {
      const got = wasm.raga_piece_notes(...args, ptr, cap) >>> 0;
      if (!got || got > cap) return [];
      return JSON.parse(dec.decode(new Uint8Array(wasm.memory.buffer, ptr, got)));
    } finally {
      release(ptr, cap);
    }
  } catch (err) {
    console.error("notes:", err);
    return [];
  } finally {
    dropStr(r);
    dropStr(a);
    dropStr(b);
  }
}

/** Interleaves the channel data into wasm memory and returns the WAV bytes. */
function buildWav(buffer) {
  const frames = buffer.length;
  const pcmBytes = frames * 8;
  const cap = 44 + frames * 4;
  const pcmPtr = alloc(pcmBytes);
  const outPtr = alloc(cap);
  try {
    const pcm = new Float32Array(wasm.memory.buffer, pcmPtr, frames * 2);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < frames; i++) {
      pcm[i * 2] = left[i];
      pcm[i * 2 + 1] = right[i];
    }
    const got = wasm.raga_wav_bytes(pcmPtr, frames * 2, outPtr, cap) >>> 0;
    if (got !== cap) throw new Error(`the wasm wrote ${got} of ${cap} bytes`);
    return new Uint8Array(wasm.memory.buffer.slice(outPtr, outPtr + got));
  } finally {
    release(pcmPtr, pcmBytes);
    release(outPtr, cap);
  }
}

// ---------------------------------------------------------------------------
// Worker: renders a piece's samples off the main thread.

function startWorker() {
  if (worker) return true;
  try {
    const text = $("render-worker").textContent;
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
    worker = new Worker(url);
  } catch (err) {
    console.error("render worker:", err);
    worker = null;
    return false;
  }
  worker.onmessage = onWorkerMessage;
  worker.onerror = (ev) => {
    console.error("render worker:", ev.message);
    worker = null;
    workerBusy = false;
    workerKey = "";
    if (!currentAudio && currentSpec) {
      currentFailed = true;
      failTuning();
    }
  };
  return true;
}

/** Drops whatever the worker is rendering (a prefetch or a stale tune). */
function killWorker() {
  if (worker) {
    worker.onmessage = null;
    worker.onerror = null;
    try { worker.terminate(); } catch { /* already gone */ }
  }
  worker = null;
  workerBusy = false;
  workerKey = "";
}

function toAudioBuffer(pcm, frames) {
  const buffer = new AudioBuffer({ length: frames, numberOfChannels: 2, sampleRate: SAMPLE_RATE });
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  for (let i = 0, n = frames * 2; i < n; i += 2) {
    left[i >> 1] = pcm[i];
    right[i >> 1] = pcm[i + 1];
  }
  return buffer;
}

function pump() {
  if (!wasm || !currentSpec) return;
  const needsCurrent = (!currentAudio || currentAudio.key !== currentKey) && !currentFailed;
  if (workerBusy) {
    if (needsCurrent && workerKey !== currentKey) {
      // the worker is on a prefetch or an older tune: preempt it for the listener
      killWorker();
    } else {
      return;
    }
  }
  let req = null;
  if (needsCurrent) req = { key: currentKey, spec: currentSpec };
  if (!req && nextSpec && !nextFailed) {
    const nk = keyOf(nextSpec);
    if (!nextAudio || nextAudio.key !== nk) req = { key: nk, spec: nextSpec };
  }
  if (!req) return;
  if (!worker && !startWorker()) {
    if (!currentAudio) {
      currentFailed = true;
      failTuning();
    }
    return;
  }
  workerBusy = true;
  workerKey = req.key;
  const id = ++workerSeq;
  worker.postMessage({ type: "render", id, wasmUrl: WASM_URL, key: req.key, spec: req.spec });
}

function onWorkerMessage(ev) {
  const m = ev.data;
  workerBusy = false;
  workerKey = "";
  if (m.type === "failed") {
    console.error("render failed:", m.message);
    // A wasm instance that has trapped refuses every later call, so start afresh.
    killWorker();
    if (m.key === currentKey) {
      currentFailed = true;
      failTuning();
    } else if (nextSpec && m.key === keyOf(nextSpec)) {
      nextFailed = true;
    }
    pump();
    return;
  }
  if (m.type !== "rendered") return;
  const nextKey = nextSpec ? keyOf(nextSpec) : "";
  const isCurrent = m.key === currentKey;
  const isNext = m.key === nextKey;
  if (!isCurrent && !isNext) {
    pump(); // stale: the piece it was for is no longer wanted
    return;
  }
  let buffer;
  try {
    buffer = toAudioBuffer(m.pcm, m.frames);
  } catch (err) {
    console.error(err);
    currentFailed = isCurrent;
    failTuning();
    pump();
    return;
  }
  if (isCurrent) {
    currentAudio = { key: m.key, buffer };
    currentFailed = false;
    if (wantPlay && currentMeta) {
      try {
        staticOff(0.25);
        startSourceAt(0, { fadeIn: 0.4 });
      } catch (err) {
        console.error(err);
        failTuning();
      }
    } else if (statusKind === "tuning") {
      staticOff(0.15);
      setStatus("ready");
    }
  } else {
    nextAudio = { key: m.key, buffer };
  }
  pump();
}

function failTuning() {
  if (wantPlay && !playing) {
    wantPlay = false;
    updateTransportUI();
  }
  if (!playing) {
    staticOff(0.2);
    stopSource(0.15);
  }
  setStatus("error");
}

// ---------------------------------------------------------------------------
// Tuning: what is presented, what is planned next.

function presentPiece(spec) {
  // Radio-style handover: the old piece fades while tuning. If the new piece
  // is not already rendered, soft static covers the wait until it starts.
  const onAir = wantPlay && ctx;
  stopSource(onAir ? 0.35 : 0);
  playing = false;
  position = 0;
  scrubbing = false;
  const key = keyOf(spec);
  let adopted = null;
  if (nextAudio && nextAudio.key === key) {
    adopted = nextAudio;
    nextAudio = null;
  }
  currentSpec = spec;
  currentKey = key;
  currentAudio = adopted;
  currentFailed = false;
  currentMeta = metaFor(spec);
  if (!currentMeta) {
    // Should not happen for a validated spec; fall back rather than break.
    console.error("no piece for", spec);
    return;
  }
  currentNotes = notesFor(spec);
  dom.seek.value = "0";
  renderPiece();
  planNext();
  if (currentAudio) {
    if (wantPlay) {
      try {
        staticOff(0.18);
        startSourceAt(0, { fadeIn: 0.35 });
      } catch (err) {
        console.error(err);
        failTuning();
      }
    } else {
      staticOff(0.15);
      setStatus("ready");
    }
  } else {
    setStatus("tuning");
    if (wantPlay && ctx) staticOn(0.25);
  }
  updateTransportUI();
  pump();
}

/** Coalesces rapid tuning changes; only the last choice gets rendered. */
function requestPiece(spec) {
  clearTimeout(switchTimer);
  switchTimer = setTimeout(() => {
    switchTimer = 0;
    presentPiece(spec);
  }, SWITCH_DEBOUNCE);
}

function planNext() {
  const spec = makeSpec(currentSpec ? currentSpec.raga : null, currentSpec ? pairIndexFor(currentSpec) : null);
  nextSpec = spec;
  nextFailed = false;
  const key = keyOf(spec);
  if (nextAudio && nextAudio.key !== key) nextAudio = null;
}

function tuneRaga(id) {
  if (!wasm || !currentSpec || !ragaById.has(id)) return;
  autoRaga = false;
  pinnedRaga = id;
  if (currentSpec.raga === id) {
    planNext();
    syncSelectionUI();
    centerStation(id, true);
    pump();
    return;
  }
  requestPiece(makeSpec(currentSpec.raga, pairIndexFor(currentSpec)));
}

function choosePair(idx) {
  if (!wasm || !currentSpec || idx < 0 || idx >= pairs.length) return;
  autoPair = false;
  pinnedPair = idx;
  if (pairIndexFor(currentSpec) === idx) {
    planNext();
    syncSelectionUI();
    pump();
    return;
  }
  requestPiece(makeSpec(currentSpec.raga, pairIndexFor(currentSpec)));
}

function toggleAutoRaga() {
  if (!wasm || !currentSpec) return;
  if (autoRaga) {
    autoRaga = false;
    pinnedRaga = currentSpec.raga;
    planNext();
    syncSelectionUI();
    pump();
  } else {
    autoRaga = true;
    pinnedRaga = null;
    requestPiece(makeSpec(currentSpec.raga, pairIndexFor(currentSpec)));
  }
}

function toggleAutoPair() {
  if (!wasm || !currentSpec) return;
  if (autoPair) {
    autoPair = false;
    pinnedPair = pairIndexFor(currentSpec);
    planNext();
    syncSelectionUI();
    pump();
  } else {
    autoPair = true;
    pinnedPair = null;
    requestPiece(makeSpec(currentSpec.raga, pairIndexFor(currentSpec)));
  }
}

function nextPiece() {
  if (!wasm || !currentSpec) return;
  clearTimeout(switchTimer);
  switchTimer = 0;
  if (!nextSpec || keyOf(nextSpec) === keyOf(currentSpec)) planNext();
  const sameRaga = nextSpec.raga === currentSpec.raga;
  const samePair = nextSpec.a === currentSpec.a && nextSpec.b === currentSpec.b;
  if (sameRaga && samePair) notice("Next piece");
  presentPiece(nextSpec);
}

// ---------------------------------------------------------------------------
// Audio

function loadVolume() {
  try {
    const raw = localStorage.getItem(STORE_VOLUME);
    if (raw === null) return;
    const v = Number(raw);
    if (Number.isFinite(v) && v >= 0 && v <= 1) volume = v;
  } catch { /* storage may be blocked */ }
}

function saveVolume() {
  try {
    localStorage.setItem(STORE_VOLUME, String(volume));
  } catch { /* fine */ }
}

function ensureAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("this browser has no Web Audio");
    ctx = new AC({ latencyHint: "playback" });
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    setupStatic();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** The soft tuning static between stations, shaped like band-limited radio hiss. */
function buildStaticBuffer(audio) {
  const sr = audio.sampleRate;
  const len = Math.floor(sr * 2.4);
  const buf = audio.createBuffer(2, len, sr);
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const fade = Math.floor(sr * 0.04);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let hp = 0;
    let prev = 0;
    let lp = 0;
    let am = 0.55;
    let crack = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd() * 2 - 1;
      hp = w - prev + 0.9 * hp;
      prev = w;
      lp += 0.34 * (hp - lp);
      if (rnd() < 0.00055) crack = (rnd() * 2 - 1) * 1.4;
      else crack *= 0.9;
      if (rnd() < 0.00009) am = 0.3 + rnd() * 0.7;
      else am += (0.55 - am) * 0.0005;
      d[i] = (lp * 0.55 + crack * 0.35) * am * 0.2;
    }
    for (let k = 0; k < fade; k++) {
      const a = k / fade;
      d[len - fade + k] = d[len - fade + k] * (1 - a) + d[k] * a;
    }
  }
  return buf;
}

function setupStatic() {
  if (!ctx || staticSource) return;
  try {
    staticSource = ctx.createBufferSource();
    staticSource.buffer = buildStaticBuffer(ctx);
    staticSource.loop = true;
    staticGain = ctx.createGain();
    staticGain.gain.value = 0;
    staticSource.connect(staticGain);
    staticGain.connect(master);
    staticSource.start(0);
  } catch (err) {
    console.error("static noise:", err);
    staticSource = null;
    staticGain = null;
  }
}

function rampParam(param, target, fade) {
  const t = ctx.currentTime;
  if (fade <= 0) {
    param.cancelScheduledValues(t);
    param.setValueAtTime(target, t);
    return;
  }
  if (typeof param.cancelAndHoldAtTime === "function") {
    param.cancelAndHoldAtTime(t);
  } else {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
  }
  param.linearRampToValueAtTime(target, t + fade);
}

function staticOn(fade = 0.22) {
  if (!ctx || !staticGain) return;
  rampParam(staticGain.gain, 1, fade);
}

function staticOff(fade = 0.22) {
  if (!ctx || !staticGain) return;
  rampParam(staticGain.gain, 0, fade);
}

function applyGain() {
  if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02);
}

function stopSource(fade = 0) {
  const s = source;
  const g = sourceGain;
  source = null;
  sourceGain = null;
  playing = false;
  if (!s) return;
  s.onended = null;
  if (fade > 0 && ctx && g) {
    rampParam(g.gain, 0, fade);
    try {
      s.stop(ctx.currentTime + fade + 0.04);
    } catch {
      try { s.stop(); } catch { /* already stopped */ }
    }
    setTimeout(() => {
      try { s.disconnect(); } catch { /* fine */ }
      try { g.disconnect(); } catch { /* fine */ }
    }, (fade + 0.2) * 1000);
  } else {
    try { s.stop(); } catch { /* already stopped */ }
    try { s.disconnect(); } catch { /* already disconnected */ }
    try { g?.disconnect(); } catch { /* fine */ }
  }
}

function startSourceAt(offset, opts = {}) {
  if (!currentAudio) return;
  ensureAudio();
  if (source) stopSource(opts.replaceFade ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = currentAudio.buffer;
  const g = ctx.createGain();
  const now = ctx.currentTime;
  const fadeIn = opts.fadeIn ?? 0;
  if (fadeIn > 0) {
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(1, now + fadeIn);
  } else {
    g.gain.value = 1;
  }
  src.connect(g);
  g.connect(master);
  const dur = currentAudio.buffer.duration;
  const at = clamp(offset, 0, Math.max(0, dur - 0.02));
  source = src;
  sourceGain = g;
  beganAt = now - at;
  position = at;
  playing = true;
  src.onended = () => {
    if (source !== src) return;
    source = null;
    sourceGain = null;
    playing = false;
    try { src.disconnect(); } catch { /* fine */ }
    try { g.disconnect(); } catch { /* fine */ }
    onPieceEnded();
  };
  src.start(0, at);
  setStatus("playing");
  updateTransportUI();
  updateSeekUI(at);
  wake();
}

function onPieceEnded() {
  if (!wantPlay) {
    setStatus(currentAudio ? "ready" : "tuning");
    return;
  }
  if (!nextSpec) planNext();
  presentPiece(nextSpec);
}

/** The large knob: Play starts (or resumes from the paused spot), Pause holds the spot. */
function togglePlayPause() {
  if (!wasm || !currentSpec) return;
  try {
    ensureAudio();
  } catch (err) {
    console.error(err);
    setStatus("error", "Sound unavailable");
    return;
  }
  if (wantPlay) {
    wantPlay = false;
    if (playing) position = currentPosition();
    stopSource(0.1);
    staticOff(0.12);
    updateTransportUI();
    setStatus(currentAudio ? "paused" : "tuning");
    if (currentAudio) {
      updateSeekUI(position);
      updateLights(position);
    } else {
      clearLights();
    }
    return;
  }
  wantPlay = true;
  updateTransportUI();
  if (currentAudio) {
    staticOff(0.1);
    const dur = currentMeta ? currentMeta.seconds : 0;
    const resumeAt = position >= dur - 0.15 ? 0 : position;
    startSourceAt(resumeAt, { fadeIn: 0.06 });
  } else {
    currentFailed = false;
    setStatus("tuning");
    staticOn(0.2);
    pump();
  }
}

/** The Stop knob: stop the sound and go back to the start. */
function stopPlayback() {
  if (!wasm || !currentSpec) return;
  const active = wantPlay || playing || statusKind === "paused";
  wantPlay = false;
  stopSource(0.1);
  staticOff(0.12);
  position = 0;
  scrubbing = false;
  clearLights();
  updateTransportUI();
  updateSeekUI(0);
  if (active) setStatus(currentAudio ? "ready" : "tuning");
}

function currentPosition() {
  if (playing && ctx && currentAudio) {
    return Math.min(currentAudio.buffer.duration, Math.max(0, ctx.currentTime - beganAt));
  }
  return position;
}

function seekTo(sec) {
  if (!currentSpec || !currentMeta) return;
  const target = clamp(sec, 0, currentMeta.seconds);
  if (playing) {
    startSourceAt(target, { replaceFade: 0.02 });
    updateLights(target);
  } else {
    position = target;
    updateSeekUI(target);
    if (statusKind === "paused") updateLights(target);
  }
}

// ---------------------------------------------------------------------------
// Status, tick and the magic eye

const STATUS_TEXT = {
  loading: "",
  tuning: "",
  ready: "",
  paused: "",
  playing: "",
  error: "Could not tune in",
};

const STATUS_SPOKEN = {
  loading: "Loading",
  tuning: "Tuning in…",
  ready: "Ready",
  paused: "Paused",
  playing: "On air",
  error: "Could not tune in",
};

/**
 * The quarter-circle meter carries the radio state:
 * needle at the Off air end (ink) when stopped, vibrating in the middle (red)
 * while tuning, and resting at the On air end (green) while playing.
 */
const NEEDLE_OFF = -40;
const NEEDLE_ON = 40;

function setTunerState(kind) {
  const tuning = kind === "tuning";
  const onAir = kind === "playing";
  dom.tuner.classList.toggle("is-tuning", tuning);
  dom.tuner.classList.toggle("is-onair", onAir);
  if (tuning) {
    needleTuning = true;
    dom.tunerNeedle.style.transform = "rotate(0deg)";
  } else {
    needleTuning = false;
    dom.tunerNeedle.style.transform = `rotate(${onAir ? NEEDLE_ON : NEEDLE_OFF}deg)`;
  }
  dom.tuner.setAttribute(
    "aria-label",
    tuning ? "Tuning meter: tuning in" : onAir ? "Tuning meter: on air" : "Tuning meter: off air"
  );
}

function setStatus(kind, text) {
  statusKind = kind;
  dom.status.textContent = kind === "error" ? text ?? STATUS_TEXT.error : "";
  dom.statusLive.textContent = text ?? STATUS_SPOKEN[kind] ?? kind;
  dom.receiver.dataset.status = kind;
  setTunerState(kind);
  if (kind === "tuning" || kind === "playing") wake();
}

/** Turns the magic eye's dark wedge: 0 is a narrow shadow, 1 a wide one. */
function setEye(pulse) {
  const p = clamp(pulse, 0, 1);
  const w = ((4 + (1 - p) * 52) * Math.PI) / 180;
  const ax = (50 - Math.sin(w) * 62).toFixed(2);
  const ay = (50 - Math.cos(w) * 62).toFixed(2);
  const bx = (50 + Math.sin(w) * 62).toFixed(2);
  const by = (50 - Math.cos(w) * 62).toFixed(2);
  dom.eyeWedge.setAttribute("d", `M50 50 L${ax} ${ay} A62 62 0 0 1 ${bx} ${by} Z`);
  dom.eye.style.setProperty("--pulse", p.toFixed(3));
}

/** Nudges the tuning needle while a piece is tuning in. */
function setPointerScan(px) {
  dom.pointer.style.setProperty("--scan", px ? `${px.toFixed(1)}px` : "0px");
}

function tick() {
  raf = 0;
  let active = false;
  const calm = reduceMotion.matches;
  if (playing && ctx) {
    active = true;
    const pos = currentPosition();
    if (!calm) {
      const stepPos = pos / STEP;
      const idx = Math.floor(stepPos) % TALA.length;
      const phase = stepPos - Math.floor(stepPos);
      const level = TALA_LEVEL[TALA[idx]] ?? 0.07;
      setEye(level * (0.38 + 0.62 * Math.exp(-phase * 3.3)));
    }
    setPointerScan(0);
    if (!scrubbing) updateSeekUI(pos);
    const late = typeof ctx.outputLatency === "number" ? ctx.outputLatency : 0;
    updateLights(Math.max(0, pos - late));
  } else if (statusKind === "tuning") {
    active = true;
    if (litIndex !== -1) clearLights();
    if (!calm) {
      const t = performance.now() / 1000;
      setEye(0.36 + 0.14 * Math.sin(t * 2.2));
      setPointerScan(Math.sin(t * 5.6) * 8);
      const angle = Math.sin(t * 11.2) * 15 + Math.sin(t * 18.7 + 0.7) * 4.5;
      dom.tunerNeedle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    }
  } else {
    if (statusKind !== "paused" && litIndex !== -1) clearLights();
    if (!calm) {
      setEye(0.16);
      setPointerScan(0);
    }
  }
  if (active) raf = requestAnimationFrame(tick);
}

function wake() {
  if (!raf) raf = requestAnimationFrame(tick);
  if (reduceMotion.matches) setEye(0.45);
}

function updateSeekUI(pos) {
  const dur = currentMeta ? currentMeta.seconds : 0;
  dom.elapsed.textContent = fmtTime(pos);
  if (!scrubbing) dom.seek.value = String(Math.min(pos, dur));
  setSeekPct(dur ? Math.min(100, (pos / dur) * 100) : 0);
}

function setSeekPct(pct) {
  dom.seek.style.setProperty("--pct", `${pct}%`);
}

// ---------------------------------------------------------------------------
// Rendering the piece on the glass

const SVG_NS = "http://www.w3.org/2000/svg";

function svgNode(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** Draws both lines as one SVG: the notes rise left to right, then fall. */
function renderLadder(meta) {
  const svg = dom.ladder;
  svg.replaceChildren();
  svg.setAttribute(
    "aria-label",
    `Arohana, going up: ${meta.up}. Avarohana, coming down: ${meta.down}.`
  );
  swaraEls = [];
  laneSets = { up: new Set(), down: new Set() };
  litGroups = [];
  litIndex = -1;
  lastLane = "up";
  const left = 22;
  const right = 318;
  const lanes = [
    { name: "up", tokens: meta.up.split(" "), mid: 34, rising: true },
    { name: "down", tokens: meta.down.split(" "), mid: 92, rising: false },
  ];
  for (const lane of lanes) {
    const yAt = (semi) => lane.mid + 15 - (semi / 12) * 30;
    svg.appendChild(
      svgNode("line", {
        class: "ladder__rule",
        x1: left,
        y1: lane.rising ? yAt(0) : yAt(12),
        x2: right,
        y2: lane.rising ? yAt(12) : yAt(0),
      })
    );
    for (const token of lane.tokens) {
      const semi = SEMI[token];
      if (semi === undefined) continue;
      laneSets[lane.name].add(semi);
      const col = lane.rising ? semi : 12 - semi;
      const x = left + (col / 12) * (right - left);
      const y = yAt(semi);
      const g = svgNode("g", { class: "swara", "data-semi": semi, "data-lane": lane.name });
      g.appendChild(svgNode("circle", { class: "swara__lamp", cx: x.toFixed(1), cy: y.toFixed(1), r: "11.5" }));
      const t = svgNode("text", { x: x.toFixed(1), y: (y + 1).toFixed(1), "text-anchor": "middle", "dominant-baseline": "central" });
      if (token === "Ṡ") {
        t.textContent = "S";
        g.appendChild(t);
        g.appendChild(svgNode("circle", { class: "dot", cx: x.toFixed(1), cy: (y - 11).toFixed(1), r: "1.7" }));
      } else {
        const m = /^([A-Za-z])([₀₁₂₃₄₅₆₇₈₉])$/u.exec(token);
        if (m) {
          t.textContent = m[1];
          const sub = svgNode("tspan", { class: "sub", dy: "4.2" });
          sub.textContent = String(m[2].codePointAt(0) - 0x2080);
          t.appendChild(sub);
        } else {
          t.textContent = token;
        }
        g.appendChild(t);
      }
      svg.appendChild(g);
      swaraEls.push({ semi, lane: lane.name, el: g });
    }
  }
}

/** The lead melody of the piece, in seconds, with each note's ladder degree (0..12). */
function buildMelody() {
  melody = [];
  for (const n of currentNotes) {
    if (n.layer !== "moments") continue;
    const base = 60 + (n.sound === "bowl" ? 12 : 0);
    melody.push({
      at: n.at * STEP,
      end: (n.at + n.length) * STEP,
      degree: Math.round(n.midi - base),
      sound: n.sound,
    });
  }
  melody.sort((a, b) => a.at - b.at);
}

function clearLights() {
  for (const g of litGroups) g.classList.remove("is-lit");
  litGroups = [];
  litIndex = -1;
}

/** Lights the newest sounding melody note: rising notes on the arohana line, falling on the avarohana. */
function updateLights(pos) {
  if (!melody.length) return;
  let idx = -1;
  for (let i = melody.length - 1; i >= 0; i--) {
    if (melody[i].at <= pos) {
      if (pos < melody[i].end) idx = i;
      break;
    }
  }
  if (idx === -1) {
    if (litIndex !== -1) clearLights();
    return;
  }
  if (idx === litIndex) return;
  const note = melody[idx];
  let lane;
  if (idx > 0) {
    const prev = melody[idx - 1].degree;
    if (note.degree > prev) lane = "up";
    else if (note.degree < prev) lane = "down";
    else lane = lastLane;
  } else {
    lane = "up";
  }
  if (!laneSets[lane].has(note.degree)) {
    lane = lane === "up" ? "down" : "up";
  }
  clearLights();
  litIndex = idx;
  lastLane = lane;
  for (const s of swaraEls) {
    if (s.semi === note.degree && s.lane === lane) {
      s.el.classList.add("is-lit");
      litGroups.push(s.el);
    }
  }
}

function fitName() {
  const el = dom.name;
  const avail = el.parentElement.clientWidth;
  if (!avail) return;
  el.style.fontSize = "100px";
  const natural = el.getBoundingClientRect().width || 1;
  const size = clamp(100 * (avail / natural), 28, 116);
  el.style.fontSize = `${size.toFixed(1)}px`;
}

function updateUrl() {
  if (!currentSpec) return;
  try {
    const url = new URL(location.href);
    url.search = new URLSearchParams({
      raga: currentSpec.raga,
      seed: String(currentSpec.seed),
      a: currentSpec.a,
      b: currentSpec.b,
    }).toString();
    history.replaceState(null, "", url);
  } catch { /* history may be unavailable */ }
}

function renderPiece() {
  const meta = currentMeta;
  const spec = currentSpec;
  dom.name.textContent = meta.name;
  fitName();
  requestAnimationFrame(fitName);
  dom.leads.textContent = meta.leads.join(" and ");
  dom.duration.textContent = fmtTime(meta.seconds);
  dom.total.textContent = fmtTime(meta.seconds);
  dom.elapsed.textContent = fmtTime(0);
  dom.seek.max = String(Math.floor(meta.seconds * 10) / 10);
  dom.seek.value = "0";
  setSeekPct(0);
  renderLadder(meta);
  buildMelody();
  syncSelectionUI();
  centerStation(spec.raga, !firstPresent);
  firstPresent = false;
  updateUrl();
  document.title = `${meta.name} · Raga`;
  dom.live.textContent = `${meta.name}, ${meta.leads.join(" and ")}, ${fmtTime(meta.seconds)}.`;
}

function syncSelectionUI() {
  const cur = currentSpec?.raga;
  for (const [id, btn] of stationEls) {
    const on = id === cur;
    btn.setAttribute("aria-checked", on ? "true" : "false");
    btn.tabIndex = on ? 0 : -1;
    btn.classList.toggle("is-on", on);
  }
  dom.autoRaga.setAttribute("aria-pressed", autoRaga ? "true" : "false");
  dom.autoPair.setAttribute("aria-pressed", autoPair ? "true" : "false");
  const curPair = currentSpec ? pairIndexFor(currentSpec) : -1;
  for (const [idx, btn] of presetEls) {
    const on = !autoPair && idx === curPair;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function updateTransportUI() {
  const label = wantPlay ? "Pause" : "Play";
  dom.play.setAttribute("aria-label", label);
  dom.play.classList.toggle("is-active", wantPlay);
  dom.playCaption.textContent = label;
}

function setControlsEnabled(on) {
  for (const el of [dom.play, dom.stop, dom.next, dom.autoRaga, dom.autoPair, dom.seek, dom.volume, dom.mute, dom.wav, dom.copy]) {
    el.disabled = !on;
  }
  for (const btn of presetEls.values()) btn.disabled = !on;
}

function notice(text, ms = 2600) {
  dom.notice.textContent = text;
  clearTimeout(noticeTimer);
  if (text) noticeTimer = setTimeout(() => { dom.notice.textContent = ""; }, ms);
}

// ---------------------------------------------------------------------------
// The tuning dial

function buildBand() {
  for (const raga of ragas) {
    const btn = h("button", "station");
    btn.type = "button";
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", "false");
    btn.dataset.id = raga.id;
    btn.textContent = raga.name;
    btn.addEventListener("click", () => {
      if (suppressClick) return;
      tuneRaga(raga.id);
    });
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      const i = ragas.findIndex((r) => r.id === raga.id);
      let j = i;
      if (e.key === "ArrowLeft") j = (i - 1 + ragas.length) % ragas.length;
      else if (e.key === "ArrowRight") j = (i + 1) % ragas.length;
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = ragas.length - 1;
      const target = ragas[j];
      tuneRaga(target.id);
      stationEls.get(target.id)?.focus();
    });
    stationEls.set(raga.id, btn);
    dom.band.appendChild(btn);
  }
}

function centerStation(id, smooth) {
  const el = stationEls.get(id);
  if (!el) return;
  const target = Math.max(0, el.offsetLeft + el.offsetWidth / 2 - dom.band.clientWidth / 2);
  const animate = smooth && !reduceMotion.matches;
  bandSyncing = true;
  clearTimeout(bandSyncTimer);
  dom.band.scrollTo({ left: target, behavior: animate ? "smooth" : "auto" });
  bandSyncTimer = setTimeout(() => { bandSyncing = false; }, animate ? 850 : 60);
}

function settleBand() {
  if (!currentSpec) return;
  const center = dom.band.scrollLeft + dom.band.clientWidth / 2;
  let best = null;
  let bestDist = Infinity;
  for (const [id, el] of stationEls) {
    const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - center);
    if (d < bestDist) {
      bestDist = d;
      best = id;
    }
  }
  if (!best) return;
  if (best !== currentSpec.raga) {
    tuneRaga(best);
  } else {
    centerStation(best, true);
  }
}

function bindBand() {
  const band = dom.band;
  band.addEventListener("scroll", () => {
    if (bandSyncing || drag) return;
    clearTimeout(bandTimer);
    bandTimer = setTimeout(() => {
      bandTimer = 0;
      settleBand();
    }, 140);
  }, { passive: true });

  band.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: band.scrollLeft, moved: false, id: e.pointerId };
    band.classList.add("is-dragging");
  });
  // Listen on the window, not with pointer capture: capturing on pointerdown
  // retargets the click to the band and swallows station clicks.
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (drag.moved) {
      if (bandSyncing) {
        bandSyncing = false;
        clearTimeout(bandSyncTimer);
      }
      band.scrollLeft = drag.left - dx;
    }
  };
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    band.classList.remove("is-dragging");
    if (moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 80);
      clearTimeout(bandTimer);
      bandTimer = 0;
      settleBand();
    }
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
}

// ---------------------------------------------------------------------------
// Presets

function buildPresets() {
  const chev = () => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("class", "chev");
    s.setAttribute("viewBox", "0 0 8 10");
    s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", "M1.5 1 6.5 5 1.5 9");
    s.appendChild(p);
    return s;
  };
  pairs.forEach((pair, idx) => {
    const [a, b] = pair.id.split("-");
    const btn = h("button", "preset");
    btn.type = "button";
    btn.disabled = true;
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", pair.label);
    btn.append(h("span", "", a), chev(), h("span", "", b));
    btn.addEventListener("click", () => choosePair(idx));
    presetEls.set(idx, btn);
    dom.presets.appendChild(btn);
  });
}

// ---------------------------------------------------------------------------
// Volume, copy link, WAV

function syncVolumeUI() {
  dom.volume.value = String(Math.round(volume * 100));
  dom.volume.style.setProperty("--pct", `${Math.round(volume * 100)}%`);
  dom.mute.setAttribute("aria-pressed", muted ? "true" : "false");
  dom.mute.setAttribute("aria-label", muted ? "Unmute" : "Mute");
}

function bindVolume() {
  dom.volume.addEventListener("input", () => {
    volume = clamp(Number(dom.volume.value) / 100, 0, 1);
    muted = false;
    applyGain();
    syncVolumeUI();
    saveVolume();
  });
  dom.mute.addEventListener("click", () => {
    muted = !muted;
    applyGain();
    syncVolumeUI();
  });
}

async function copyLink() {
  const url = location.href;
  try {
    await navigator.clipboard.writeText(url);
    notice("Link copied");
    return;
  } catch { /* try the old way */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = url;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    notice(ok ? "Link copied" : "Could not copy. The address bar holds the link.");
  } catch {
    notice("Could not copy. The address bar holds the link.");
  }
}

function saveWav() {
  if (!currentAudio || !wasm || !currentSpec) {
    notice("Tune in a piece first");
    return;
  }
  dom.wav.disabled = true;
  const spec = currentSpec;
  const name = `${spec.raga}-${spec.a}-${spec.b}-${spec.seed}.wav`;
  notice("Making the WAV…");
  setTimeout(() => {
    try {
      const bytes = buildWav(currentAudio.buffer);
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      notice(`Saved ${name}`);
    } catch (err) {
      console.error(err);
      notice("The WAV could not be saved");
    } finally {
      dom.wav.disabled = false;
    }
  }, 30);
}

// ---------------------------------------------------------------------------
// Inputs

function bindControls() {
  dom.play.addEventListener("click", togglePlayPause);
  dom.stop.addEventListener("click", stopPlayback);
  dom.next.addEventListener("click", nextPiece);
  dom.autoRaga.addEventListener("click", toggleAutoRaga);
  dom.autoPair.addEventListener("click", toggleAutoPair);
  dom.copy.addEventListener("click", copyLink);
  dom.wav.addEventListener("click", saveWav);
  bindBand();
  bindVolume();

  dom.seek.addEventListener("pointerdown", () => {
    scrubbing = true;
  });
  dom.seek.addEventListener("input", () => {
    scrubbing = true;
    const v = Number(dom.seek.value);
    dom.elapsed.textContent = fmtTime(v);
    const dur = currentMeta ? currentMeta.seconds : 0;
    setSeekPct(dur ? Math.min(100, (v / dur) * 100) : 0);
    if (!playing) {
      position = v;
      if (statusKind === "paused") updateLights(position);
    }
  });
  dom.seek.addEventListener("change", () => {
    scrubbing = false;
    const v = Number(dom.seek.value);
    if (playing) {
      startSourceAt(v);
    } else {
      position = clamp(v, 0, currentMeta ? currentMeta.seconds : 0);
      updateSeekUI(position);
      if (statusKind === "paused") updateLights(position);
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    const interactive =
      t instanceof Element && t.closest("button, input, select, textarea, summary, a, [contenteditable='true']");
    if (e.code === "Space" && !interactive) {
      e.preventDefault();
      togglePlayPause();
    } else if ((e.key === "s" || e.key === "S") && !interactive) {
      e.preventDefault();
      stopPlayback();
    } else if (e.key === "ArrowRight" && !interactive) {
      e.preventDefault();
      seekTo(currentPosition() + 5);
    } else if (e.key === "ArrowLeft" && !interactive) {
      e.preventDefault();
      seekTo(currentPosition() - 5);
    } else if ((e.key === "n" || e.key === "N") && !interactive) {
      e.preventDefault();
      nextPiece();
    }
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitName, 80);
  });
  if (document.fonts?.ready) document.fonts.ready.then(fitName);
  reduceMotion.addEventListener?.("change", () => {
    if (reduceMotion.matches) {
      setEye(0.45);
      setPointerScan(0);
      needleTuning = false;
      if (statusKind === "tuning") dom.tunerNeedle.style.transform = "rotate(0deg)";
    } else {
      if (statusKind === "tuning") needleTuning = true;
      wake();
    }
  });
}

// ---------------------------------------------------------------------------
// Boot

function findInitialSpec() {
  const p = new URLSearchParams(location.search);
  const raga = p.get("raga");
  const seedRaw = p.get("seed");
  const a = p.get("a");
  const b = p.get("b");
  if (!raga || !a || !b || seedRaw === null) return null;
  if (!ragaById.has(raga)) return null;
  const seed = Number(seedRaw);
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
  const spec = { raga, seed: seed >>> 0, a, b };
  if (pairIndexFor(spec) < 0) return null;
  return metaFor(spec) ? spec : null;
}

function failPage(text) {
  setStatus("error", text);
  setControlsEnabled(false);
  dom.band.classList.add("is-dead");
  dom.name.textContent = "Off the air";
  fitName();
  dom.ladder.replaceChildren();
  clearLights();
  melody = [];
  swaraEls = [];
}

async function boot() {
  setControlsEnabled(false);
  bindControls();
  loadVolume();
  syncVolumeUI();
  setEye(reduceMotion.matches ? 0.45 : 0.16);
  setPointerScan(0);
  setTunerState("loading");
  updateTransportUI();
  startWorker();
  try {
    await loadMainWasm();
  } catch (err) {
    console.error(err);
    failPage("Could not load");
    return;
  }
  try {
    ragas = JSON.parse(wasmOut(wasm.raga_ragas_json_len, wasm.raga_ragas_json));
    pairs = JSON.parse(wasmOut(wasm.raga_pairs_json_len, wasm.raga_pairs_json));
  } catch (err) {
    console.error(err);
    failPage("Could not load");
    return;
  }
  ragaById = new Map(ragas.map((r) => [r.id, r]));
  buildBand();
  buildPresets();
  syncVolumeUI();

  const initial = findInitialSpec();
  if (initial) {
    // Open the linked piece once, then let Auto tune and Auto leads carry on.
    autoRaga = true;
    autoPair = true;
    pinnedRaga = null;
    pinnedPair = null;
    presentPiece(initial);
  } else {
    autoRaga = true;
    autoPair = true;
    pinnedRaga = null;
    pinnedPair = null;
    presentPiece(makeSpec());
  }
  setControlsEnabled(true);
  wake();
}

boot();
