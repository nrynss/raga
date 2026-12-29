# Raga

Carnatic ragas made in the browser. Everything is written in [Blood](https://github.com/anomalyco/blood): the
ragas, the notation, the writing of pieces, the synthesis, and the server that hands them out. There are no
samples, no AI models and no music libraries.

The notes and the sound run as WebAssembly in the page. The same `raga` package is linked into a native server
that serves the page and answers a JSON API, whose contract is `openapi.yaml`, written and checked by
[nasca](https://github.com/noemaforge/nasca) ([docs](https://vimanam.dev/nasca/)) from the server's routes.
The full note score of every piece is also available as JSON, from the wasm and at `/api/notes`.

It was made for [Kindread](https://kindread.nryn.dev), where it was the music of the home page and of video
clips. The TypeScript original came from the repository `ai-ville`, commit `94bbf3e`, folder
`web/src/music/`. It was ported to Blood in December 2026; `lib/testdata/fingerprints.json` was made with
Kindread's own code and the tests hold the Blood writing to it, so with the same seed it still writes the same
notes.

## Build, test and run

You need Blood 0.0.23 (`blood`), and `node` for the wasm check script.

```bash
blood pkg lock     # fetch pkg/http from the package store

blood check
blood lint
blood test         # the ported tests, including the Kindread fingerprints

# the browser half: the ragas and the sound as WebAssembly
blood build raga.wasm --target wasm32-unknown-unknown --emit cdylib -o web/raga.wasm
node scripts/verify-wasm.mjs

# the native half: the page and the API (run from the repository root)
blood build server -o bin/raga-server
PORT=8080 ./bin/raga-server
```

Open `http://localhost:8080/`. The page is **The Valve Set**, a listening room drawn as a 1960s home receiver:
the lit dial glass holds the raga's name, its arohana and avarohana drawn as a two-lane swara ladder, and a
fifteen-station tuning band. Turn the dial (click a name, drag or scroll it, or use the arrow keys) to choose a
raga, or leave **Auto tune** on to let it wander; the six keys under the glass pick who leads, or leave **Auto
leads** on to shuffle them. The large knob plays and pauses (resuming from the paused spot); **Stop** stops and
returns to the start; **Next** moves to the next piece. Beside them are the Tala magic eye (it pulses with the
sixteen eighths of Adi tala while a piece plays), volume, and a seek line. As a piece plays, the swara ladder
lights the note being heard: a rising note lights on the arohana line and a falling note on the avarohana line,
driven by the same note score the renderer plays (and served at `/api/notes`).

Pieces are rendered in a Web Worker: the current piece is tuned in while the page is read, and the next piece is
pre-rendered during playback so the end of one piece hands over to the next without a gap. Changing raga or
leads preempts whatever the worker is doing and is debounced, so rapid changes only render the last choice.
While playing, a change fades the old piece out, plays a soft generated tuning static, and vibrates the
needle in the middle of the quarter-circle tuning meter under the raga's name until the new piece is ready and
fades in. The meter's labels — Off air, Tuning, On air — keep one neutral style; a red jewel lamp at the Off air
end and a green jewel lamp at the On air end show the state. When a piece is ready or paused the needle rests at
the Off air end with the red lamp lit; when a piece is on air it rests at the On air end with the green lamp lit;
while tuning the needle vibrates in the middle and the two lamps flicker between each other. There is no
separate status lamp or "on air" label. **Copy link** keeps the piece in the address bar
(`?raga=&seed=&a=&b=`), and opening the link returns to exactly that piece.
**Save WAV** writes the 16-bit stereo 48 kHz file of the current piece; its name holds the raga, the players and
the seed, which is all it takes to make it again. Two full-width dropdowns under the receiver hold the manual:
**Player help** (how to listen, keep and share, and the keys) and **About Raga** (the music, the engine, the
contract, the source and its Apache-2.0 licence). The page needs no framework and no build step: one HTML file
with inline CSS, base64 fonts and inline SVG (the swara ladder, the magic eye, the quarter-circle tuning meter, the cane-weave grille) and a
small ES module, both served by the Blood server.

## Deploy

The live receiver is at [raga.nryn.dev](https://raga.nryn.dev). It runs in Docker on a Hetzner VPS, behind Traefik with a Cloudflare-proxied DNS record. Build the binary and wasm, then the image:

```bash
blood build raga.wasm --target wasm32-unknown-unknown --emit cdylib -o web/raga.wasm
blood build server -o bin/raga-server
docker build --platform linux/amd64 -t raga:<tag> .
```

On the host, copy the build context to `/srv/raga`, build the image there, and run `IMAGE=raga:<tag> /srv/raga/deploy/docker-run.sh`. The script caps memory at 256 MiB, runs as uid 65532 with a read-only root and no capabilities, and joins the `proxy` network behind Traefik. The server listens on all interfaces inside the container. After replacing the container, purge Cloudflare's cache for the host so the new page and script are served at once:

```bash
cf cache purge -z nryn.dev --body '{"hosts":["raga.nryn.dev"]}' -f
```

The script URL carries a version query (`page.js?v=...`); bump it when `web/page.js` changes to bypass stale browser caches too.

`evidence.json` and `openapi.yaml` are the nasca contract of the server. Regenerate them after changing a route:

```bash
nasca init         # once per checkout
nasca discover
nasca assemble
```

## The server's API

| Route | What it answers |
| --- | --- |
| `GET /` | The listening page |
| `GET /page.js` | The page's script, which loads the wasm and drives it |
| `GET /raga.wasm` | The ragas, the writing and the sound as WebAssembly |
| `GET /healthz` | `{"status":"ok"}` |
| `GET /api/ragas` | All 15 ragas with their arohana and avarohana in notation |
| `GET /api/pairs` | The lead instruments, in either order they can play |
| `GET /api/piece?raga=&seed=&a=&b=` | One piece: its raga, leads, notation, length and fades |
| `GET /api/notes?raga=&seed=&a=&b=` | The same piece's whole note score, in time order |
| `GET /api/wav?raga=&seed=&a=&b=` | The same piece rendered to a 16-bit stereo 48 kHz WAV |

`a` and `b` are lead ids (`flute`, `bowl`, `guitar`), and `seed` is an integer. An unknown raga or pair gives
404. A missing or malformed query gives 400.

## Files

| File | What it does |
| --- | --- |
| `workspace.blood` | The workspace of the three packages: `lib`, `wasm`, `server` |
| `lib/raga.blood` | The ragas and talas, the tuning, and how a phrase moves in a raga (`sing`, `climb`, `wander`) |
| `lib/carnatic.blood` | The tanpura, the mridangam, a wandering flute, and gamaka (slides and swings) |
| `lib/recital.blood` | Writes a piece of about a minute, from a raga, a seed and a pair of leads |
| `lib/ahead.blood` | Music for a given time, and one whole piece with its fades |
| `lib/notation.blood` | Writes a scale as S R₂ G₃ … |
| `lib/notes.blood` | The `Note`, `Layer` and `Sound` types shared by the writing and the playing half |
| `lib/chance.blood` | A number from 0 to 1 that depends only on what it is given |
| `lib/wav.blood` | Writes a WAV file |
| `lib/api.blood` | Deals a piece from ids and a seed, and describes it and its notes (`PieceView`, `NoteView`, `RagaView`, `PairView`) |
| `lib/dsp.blood` | Oscillators, filters, noise, envelopes, panning, the limiter and the waveshapers |
| `lib/strings.blood` | The guitar's plucked string |
| `lib/synth.blood` | The eight voices and the mix: pad, tanpura, flute, guitar, bowl, thom, nam, tap |
| `lib/render.blood` | Renders notes to stereo samples: the room echo, the tone and the fade |
| `lib/testdata/fingerprints.json` | Prints made with Kindread's own code, held as a test |
| `wasm/` | The `@export` shims the page calls; built to `web/raga.wasm` |
| `server/` | The HTTP API, `@derive(http.Api)` over `pkg/http`; nasca reads its routes |
| `web/index.html` | **The Valve Set**: the receiver's markup, inline CSS, inline SVG instrument graphics, base64 fonts (Rozha One, Yantramanav, OFL) and inline worker script |
| `web/page.js` | The receiver's logic: wasm loading, worker render queue and gapless pre-render, tuning dial, transport, seek, tala eye, URL and WAV |
| `PRODUCT.md`, `DESIGN.md` | The product truth and the visual system of The Valve Set |
| `scripts/verify-wasm.mjs` | Checks the built wasm from Node: lists, a whole piece, its notes, its WAV |
| `Dockerfile`, `deploy/docker-run.sh` | Container image and host run script for raga.nryn.dev |
| `openapi.yaml`, `evidence.json` | The API contract and its source evidence, written by nasca |

The wasm is stateless: every call carries the raga id, seed and two lead ids, and answers through a buffer the
page allocates. `raga_piece_render` fills interleaved stereo f32 samples, and the page plays them from an
`AudioBuffer`.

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

Recitals use only Adi. The other three work with `mridangam()` in `lib/carnatic.blood`.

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
  `web/src/music/`, for example: `git show 94bbf3e:web/src/music/composer.ts`. `sing`, `climb` and `flute` were
  written for that mode, and are kept here because they stand on their own.
- The Western chords, the instruments of the tribes, the wind of the hard seasons, and the test page.
- `clipPiece`, which named a clip's music after its run and day. `pieces_of("<run> <day>", .None, seconds)` (in
  `lib/ahead.blood`) gives the same piece.

## Known limits

- The phrases come from simple rules and chance. They are not compositions, and the rules know nothing of a
  raga's own characteristic phrases.
- Each raga has one set of notes, resting notes and swings. A swing has the same speed in every raga.
- The page deals the pieces; the server only answers one piece or its WAV at a time.
- A piece is rendered whole before it plays: the first takes a second or two in the worker (the page says
  "Tuning in…" and stays usable), and later pieces are pre-rendered while the current one plays. One minute of
  WAV is about 11.5 MB; the desktop app's in-app browser caps downloads at 5 MB, so its capture of a WAV fails
  there, while a normal browser saves the file or `/api/wav` serves it directly.
- The oscillators are band-limited saw and triangle waves and the filters are recomputed by hand, not the
  browser's PeriodicWave tables and k-rate AudioParams; the echo is an overlap-save FFT convolution of an
  impulse response generated the same way, and the limiter is a feed-forward approximation of
  `DynamicsCompressorNode`. The notes and their timing are identical to the TypeScript's; the samples are close,
  not bit-identical.
- The four static and WAV responses declare their media type but no JSON schema, so `nasca check` reports
  `missing-response-schema` for them.

## Licence

Raga is released under the [Apache License 2.0](LICENSE) — see `LICENSE`. The repository is public at
[github.com/nrynss/raga](https://github.com/nrynss/raga).

Kindread's own documents say that its source code has none; the notes and their prints come from there and are
kept here under this repository's licence.
