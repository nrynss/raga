/** The listening page. */
import { PiecePlayer, recordPiece, wholePiece, type Piece } from "./ahead";
import { downLine, upLine } from "./notation";
import { RAGAS } from "./raga";
import { PAIRS, recital, shuffled, type Pair } from "./recital";
import { wavOfBuffer } from "./wav";

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const [name, leads, status, up, down] = ["name", "leads", "status", "up", "down"].map((id) => byId(id)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
const [play, download] = [byId<HTMLButtonElement>("play"), byId<HTMLButtonElement>("download")];
const [ragaChoice, pairChoice] = [byId<HTMLSelectElement>("raga"), byId<HTMLSelectElement>("pair")];

/** Every pair, either of the two first. */
const ORDERED: readonly Pair[] = PAIRS.flatMap(([a, b]): Pair[] => [[a, b], [b, a]]);
const ragas = shuffled(RAGAS, Math.random);
const pairs = shuffled(ORDERED, Math.random);

let piece: Piece;
/** Names the file, and is enough to make the piece again. */
let file = "";
let player: PiecePlayer | null = null;
let playing = false;

ragaChoice.add(new Option("Shuffle all 15", ""));
for (const { id, name: label } of RAGAS) ragaChoice.add(new Option(label, id));
pairChoice.add(new Option("Shuffle", ""));
ORDERED.forEach((pair, i) => pairChoice.add(new Option(recital(RAGAS[0]!, 0, pair).leads.join(", then "), String(i))));

function deal(): void {
  const raga = RAGAS.find((r) => r.id === ragaChoice.value) ?? ragas.next().value;
  const pair = pairChoice.value === "" ? pairs.next().value : ORDERED[Number(pairChoice.value)]!;
  const seed = Math.floor(Math.random() * 2 ** 31);
  piece = wholePiece(recital(raga, seed, pair));
  file = `${raga.id}-${pair.join("-")}-${seed}.wav`;
  name.textContent = raga.name;
  leads.textContent = piece.recital.leads.join(" and ");
  up.textContent = upLine(raga.up);
  down.textContent = downLine(raga.down);
  if (playing) player!.play(piece, 0);
}

function show(next: boolean): void {
  playing = next;
  play.textContent = playing ? "Stop" : "Play";
  status.textContent = playing ? "Playing" : "Stopped";
}

play.addEventListener("click", () => {
  if (playing) {
    player!.stop();
    show(false);
    return;
  }
  try {
    // Made in the click itself, or the browser may keep it silent.
    player ??= new PiecePlayer();
    player.play(piece, 0);
    show(true);
  } catch {
    status.textContent = "This browser could not start the sound.";
  }
});

for (const choice of [ragaChoice, pairChoice]) choice.addEventListener("change", deal);

setInterval(() => {
  if (playing && (player!.at ?? 0) >= piece.seconds) deal();
}, 250);

download.addEventListener("click", async () => {
  if (download.ariaDisabled === "true") return;
  const as = file;
  download.ariaDisabled = "true";
  download.textContent = "Making the WAV…";
  try {
    const url = URL.createObjectURL(new Blob([wavOfBuffer(await recordPiece(piece))], { type: "audio/wav" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = as;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    status.textContent = "The WAV could not be made.";
  } finally {
    download.ariaDisabled = null;
    download.textContent = "Download WAV";
  }
});

deal();
show(false);
