/** A plucked string, worked out sample by sample: one wave runs round a loop, and dulls as it goes. */
import { chance } from "./chance";

/** Seconds until it is a thousandth as loud. */
const RING = 3.4;
/** 0 to 0.5: how fast the high overtones die away. */
const DULL = 0.36;
/** The finger is soft: overtones above this many hertz are weaker from the start. */
const SOFT_ABOVE = 1700;
/** Where along the string it is plucked. */
const PLACE = 0.27;
const SECONDS = 4;
/** One string is worked out for every so many semitones; those between are played faster or slower. */
const APART = 3;

export interface Pluck {
  buffer: AudioBuffer;
  /** The pitch it has when played at its own speed. */
  hertz: number;
}

const made = new WeakMap<BaseAudioContext, Map<number, Pluck>>();

export function pluckOf(ctx: BaseAudioContext, midi: number): Pluck {
  const near = Math.round(midi / APART) * APART;
  let known = made.get(ctx);
  if (!known) made.set(ctx, (known = new Map()));
  let pluck = known.get(near);
  if (!pluck) known.set(near, (pluck = pluckString(ctx, 440 * 2 ** ((near - 69) / 12))));
  return pluck;
}

function pluckString(ctx: BaseAudioContext, wanted: number): Pluck {
  const rate = ctx.sampleRate;
  const loop = Math.round(rate / wanted - DULL);
  // Averaging two samples delays the wave by a part of one.
  const hertz = rate / (loop + DULL);
  const keep = 0.001 ** (1 / (hertz * RING));

  // Every string starts with the same overtones, or neighbouring notes would sound like different guitars.
  const wave = new Float32Array(loop);
  for (let n = 1; n < loop / 2 && n * hertz < 9000; n++) {
    const turn = (2 * Math.PI * n) / loop;
    // A string plucked at one place lacks the overtones that stand still there, and a soft finger leaves out the high ones.
    const level = Math.abs(Math.sin(Math.PI * n * PLACE)) / Math.hypot(1, (n * hertz) / SOFT_ABOVE);
    const phase = 2 * Math.PI * chance("string", n);
    for (let i = 0; i < loop; i++) wave[i]! += level * Math.sin(turn * i + phase);
  }
  const loud = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / loop);
  for (let i = 0; i < loop; i++) wave[i]! *= 0.4 / loud;

  const buffer = ctx.createBuffer(1, Math.floor(SECONDS * rate), rate);
  const out = buffer.getChannelData(0);
  let before = 0;
  for (let i = 0, at = 0; i < out.length; i++) {
    const now = wave[at]!;
    wave[at] = keep * ((1 - DULL) * now + DULL * before);
    before = now;
    at = at + 1 === loop ? 0 : at + 1;
    // Evens out the pluck a little against the ring after it.
    out[i] = Math.tanh(now * 1.5);
  }
  // Ends in silence, and not in a click.
  const tail = Math.floor(rate * 0.3);
  for (let i = 0; i < tail; i++) out[out.length - 1 - i]! *= i / tail;
  return { buffer, hertz };
}
