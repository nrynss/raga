/** Recording that gives the same samples every time. */
import { SAMPLE_RATE, writePiece, type Piece } from "./ahead";

/** How many sounds share a mixer. Mixers in one long row would be too deep for the browser. */
const ROW = 24;

/**
 * Chrome adds up the sounds that meet in one input in an order that changes from
 * run to run, and rounding makes the sum depend on it. While `build` runs, no
 * input gets more than two: the rest goes through a row of mixers, in a fixed order.
 * Nor are notes let go of as they end, which the page would do at another moment each time.
 */
function inFixedOrder(ctx: BaseAudioContext, build: () => void): void {
  const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode | AudioParam, ...ports: number[]) => AudioNode | undefined;
  type End = { at: AudioNode | AudioParam; taken: number };
  const rows = new Map<AudioNode | AudioParam, { across: End; down: End; more: number }>();
  /** A free input of a row: its last one is kept for the next mixer. */
  const input = (end: End): AudioNode | AudioParam => {
    if (end.taken === 1) {
      const mixer = new GainNode(ctx);
      connect.call(mixer, end.at);
      end.at = mixer;
      end.taken = 0;
    }
    end.taken++;
    return end.at;
  };
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode | AudioParam, ...ports: number[]) {
    const row = rows.get(to);
    // Most inputs have one sound, and need no mixer.
    if (!row) {
      rows.set(to, { across: { at: to, taken: 0 }, down: { at: to, taken: 1 }, more: 0 });
      connect.call(this, to, ...ports);
      return to instanceof AudioNode ? to : undefined;
    }
    if (row.more++ % ROW === 0) {
      const head = new GainNode(ctx);
      connect.call(head, input(row.down));
      row.across = { at: head, taken: 0 };
    }
    connect.call(this, input(row.across), ...ports);
    return to instanceof AudioNode ? to : undefined;
  } as typeof AudioNode.prototype.connect;
  const { onended } = Object.getOwnPropertyDescriptors(AudioScheduledSourceNode.prototype);
  Object.defineProperty(AudioScheduledSourceNode.prototype, "onended", { ...onended, set: () => {} });
  try {
    build();
  } finally {
    Object.defineProperty(AudioScheduledSourceNode.prototype, "onended", onended);
    AudioNode.prototype.connect = connect as typeof AudioNode.prototype.connect;
  }
}

/** Like `recordPiece`, but slower, and the same piece always gives the same samples in the same browser. */
export function recordExactly(piece: Piece): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.round(piece.seconds * SAMPLE_RATE), SAMPLE_RATE);
  inFixedOrder(ctx, () => writePiece(ctx, piece));
  return ctx.startRendering();
}
