/** Everything another project may need. The listening page is `page.ts`. */
export { piecesOf, PiecePlayer, recordPiece, SAMPLE_RATE, wholePiece, writePiece, type Piece } from "./ahead";
export { drone, flute, gamaka, mridangam, type Carnatic } from "./carnatic";
export { chance } from "./chance";
export { recordExactly } from "./exact";
export { downLine, upLine } from "./notation";
export type { FluteSettings, Layer, Note, Scene, Sound } from "./notes";
export { climb, RAGAS, restAt, sing, TALAS, tuned, wander, type Motif, type MotifNote, type Raga, type SungNote, type Tala } from "./raga";
export { PAIRS, RagaPlayer, recital, SETTINGS, shuffled, STEP_SECONDS, type Lead, type Pair, type Recital } from "./recital";
export { Synth, type SynthSettings } from "./synth";
export { wavOf, wavOfBuffer } from "./wav";
