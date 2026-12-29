# Raga

Carnatic ragas made in the browser. A program writes the notes, and Web Audio plays them. There are no
samples, no AI models and no music libraries.

It was made for [Kindread](https://kindread.nryn.dev), where it was the music of the home page and of video
clips. This copy was made in December 2026, before Kindread's planned move to electronic music, so that the ragas
are kept. It comes from the repository
`ai-ville`, commit `94bbf3e`, folder `web/src/music/`. With the same seed it writes the same notes as it did
there.

## Run, listen and test

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev        # then open the address it prints
```

On the page, choose a raga or shuffle all 15, choose the two lead instruments, and press Play. It shows the
raga's scale going up and coming down. **Download WAV** saves the piece whose name is shown. The file's name
holds the raga, the instruments and the seed, which is all it takes to make the same piece again.

```bash
bun test
bun run typecheck
bun run build      # writes the page to dist/
bun run preview    # serves dist/
```

The built page must come from a web server. It does not work when opened as a file.

## Use it in another project

Copy `src/` without `page.ts`, or add this folder as a dependency (`bun add ../raga`). It is TypeScript and is
not compiled first, so the other project needs a tool that reads TypeScript, such as Vite or Bun.

Play the ragas one after another, shuffled, until told to stop:

```ts
import { RagaPlayer } from "raga";

let player: RagaPlayer | undefined;

button.addEventListener("click", () => {
  // Browsers allow sound only after a click, so make the context here.
  player ??= new RagaPlayer(new AudioContext({ latencyHint: "playback" }));
  player.onRaga = ({ raga, leads }) => console.log(raga.name, leads);
  void player.on(); // and player.off() to fade out
});
```

Make one piece and save it, or play it from any place:

```ts
import { PiecePlayer, RAGAS, recital, recordPiece, wavOfBuffer, wholePiece } from "raga";

const kalyani = RAGAS.find((r) => r.id === "kalyani")!;
const piece = wholePiece(recital(kalyani, 42, ["flute", "guitar"])); // 42 is the seed

const wav = wavOfBuffer(await recordPiece(piece)); // an ArrayBuffer with the file

const player = new PiecePlayer(); // in a click
player.play(piece, 10); // from 10 seconds in
```

- `piecesOf({ title: "My film", music: "revati" }, 90)` gives music that lasts exactly 90 seconds. Leave
  `music` out to have the title choose the raga. The guitar is always one of the two instruments.
- `recordExactly(piece)` can stand in for `recordPiece(piece)` when the same piece must give the same samples every
  time. It is slower.
- `recital()` needs no browser: it only returns notes, so another synthesiser could play them.
- `sing(raga, tune)` puts a short tune into a raga, and `climb(raga, tune)` turns it into a run upwards.
  A recital uses neither.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `src/page.ts` | The listening page |
| `src/index.ts` | What another project can import |
| `src/raga.ts` | The ragas and talas, the tuning, and how a phrase moves in a raga (`sing`, `climb`, `wander`) |
| `src/carnatic.ts` | The tanpura, the mridangam, a wandering flute, and gamaka (slides and swings) |
| `src/recital.ts` | Writes a piece of about a minute; `RagaPlayer` plays them shuffled, without end |
| `src/ahead.ts` | Music for a given time, recording into memory, and `PiecePlayer` |
| `src/exact.ts` | Recording that gives the same samples every time |
| `src/synth.ts` | Turns notes into sound |
| `src/strings.ts` | The guitar's string |
| `src/notation.ts` | Writes a scale as S R₂ G₃ … |
| `src/notes.ts` | The types shared by the writing and the playing half |
| `src/chance.ts` | A random number that depends only on what it is given |
| `src/wav.ts` | Writes a WAV file |
| `test/` | The tests. `fingerprints.json` was made with Kindread's own code, and shows if the notes ever change |

## Ragas

| Raga | Arohana (going up) | Avarohana (coming down) |
| --- | --- | --- |
| Mohanam | S R₂ G₃ P D₂ Ṡ | Ṡ D₂ P G₃ R₂ S |
| Hamsadhwani | S R₂ G₃ P N₃ Ṡ | Ṡ N₃ P G₃ R₂ S |
| Hindolam | S G₂ M₁ D₁ N₂ Ṡ | Ṡ N₂ D₁ M₁ G₂ S |
| Madhyamavati | S R₂ M₁ P N₂ Ṡ | Ṡ N₂ P M₁ R₂ S |
| Shuddha Saveri | S R₂ M₁ P D₂ Ṡ | Ṡ D₂ P M₁ R₂ S |
| Amritavarshini | S G₃ M₂ P N₃ Ṡ | Ṡ N₃ P M₂ G₃ S |
| Abheri | S G₂ M₁ P N₂ Ṡ | Ṡ N₂ D₂ P M₁ G₂ R₂ S |
| Bilahari | S R₂ G₃ P D₂ Ṡ | Ṡ N₃ D₂ P M₁ G₃ R₂ S |
| Arabhi | S R₂ M₁ P D₂ Ṡ | Ṡ N₃ D₂ P M₁ G₃ R₂ S |
| Kalyani | S R₂ G₃ M₂ P D₂ N₃ Ṡ | Ṡ N₃ D₂ P M₂ G₃ R₂ S |
| Shankarabharanam | S R₂ G₃ M₁ P D₂ N₃ Ṡ | Ṡ N₃ D₂ P M₁ G₃ R₂ S |
| Kharaharapriya | S R₂ G₂ M₁ P D₂ N₂ Ṡ | Ṡ N₂ D₂ P M₁ G₂ R₂ S |
| Mayamalavagowla | S R₁ G₃ M₁ P D₁ N₃ Ṡ | Ṡ N₃ D₁ P M₁ G₃ R₁ S |
| Revati | S R₁ M₁ P N₂ Ṡ | Ṡ N₂ P M₁ R₁ S |
| Charukesi | S R₂ G₃ M₁ P D₁ N₂ Ṡ | Ṡ N₂ D₁ P M₁ G₃ R₂ S |

S is Sa, and Ṡ is the Sa above it.

In the code each raga also has three resting notes and a drone note, which is Pa, or Ma in Hindolam, which has
no Pa. Arabhi has two notes, G₃ and N₃, that phrases only touch on the way down and never hold.

## Talas

One letter is an eighth note: `B` both hands, `T` the low stroke, `N` the ringing one, `t` the dry one, and a
dot is silence.

| Tala | Eighths | Strokes |
| --- | --- | --- |
| Adi | 16 | `B.tNT.N.T.tNT.tN` |
| Rupaka | 12 | `B.tNT.N.T.tN` |
| Misra Chapu | 14 | `B.tN.tT.tNT.N.` |
| Khanda Chapu | 10 | `B.tNT.T.tN` |

Recitals use only Adi. The other three work with `mridangam()` in `src/carnatic.ts`.

## How a piece is built

1. The tanpura starts, and goes on to the end: four strings, one every quarter note.
2. The first lead instrument plays the scale up, then down.
3. The mridangam comes in.
4. Three phrases follow, by the second instrument, the first, and the second again. Each climbs the raga and
   comes down, a little different every time.
5. The drum stops, the last notes die away, and there is a short silence.

A piece takes about 48 to 75 seconds, at 81 beats a minute. The lead instruments are a flute, a guitar and a
jalatharangam (water bowls, called `bowl` in the code). Sa is always the C below middle C (MIDI note 48); the
flute and the guitar play from the C above it, and the bowls from one octave higher still.

## The musical rules it keeps

- A line rises only by the arohana and falls only by the avarohana.
- Phrases start and end on the raga's resting notes. (The scale at the start runs from Sa to Sa.)
- There are no chords, only the drone.
- Notes are tuned as simple ratios to Sa, such as 3/2 for Pa, and not in the piano's equal steps.
- Sa, Pa and the resting notes never swing. Other notes swing when they last a quarter note or more, and a note
  may slide in from the one before. The bowls do neither: they keep a long note going with a soft roll.
- The scale at the start is played with slides but no swings.
- In a shuffle, every raga is played before any comes again, and none comes twice in a row.

## What stayed in Kindread

- **Music that followed a simulation.** Another mode gave each creature its own tune, sung in a raga, and played
  it when something happened to that creature. It depended on Kindread's recorded runs, so it is not here. To
  read it, look in `ai-ville` at commit `94bbf3e`, in `composer.ts`, `carnatic.ts` and `theme.ts` under
  `web/src/music/`, for example:
  `git show 94bbf3e:web/src/music/composer.ts`. `sing`, `climb` and `flute` were written for that mode, and are
  kept here because they stand on their own.
- The Western chords, the instruments of the tribes, the wind of the hard seasons, and the test page.
- `clipPiece`, which named a clip's music after its run and day. `piecesOf({ title: "<run> <day>" }, seconds)[0]`
  gives the same piece.

## Known limits

- The phrases come from simple rules and chance. They are not compositions, and the rules know nothing of a
  raga's own characteristic phrases.
- Each raga has one set of notes, resting notes and swings. A swing has the same speed in every raga.
- `RagaPlayer` cannot be told which raga to play. Use `PiecePlayer` for that, as the page does.
- `recordExactly` was written for Chrome. Another browser, or another version, may give slightly different
  samples, though the notes are the same.
- A recording is made in memory and takes a while: about ten seconds for a piece of a minute on the computer it
  was tested on. One minute of WAV is about 11.5 MB.

## Licence

No licence has been chosen for this folder yet. Kindread's own documents say that its source code has none
either.
