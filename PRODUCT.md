# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A listener who opens the page to hear Carnatic ragas — typically casually, in a quiet moment, wanting music to play without managing it. They press play once and let pieces follow one another, or pick a raga and lead instruments deliberately. A second, on-demand need is the curious listener: what does this raga's scale look like, which instruments open it, can I keep this piece? The original context was background music for Kindread's home page and video clips; it is now its own listening room.

## Product Purpose

Raga writes and plays Carnatic music made entirely in Blood: the raga rules, the composition of each piece, and the synthesis all come from the same `raga` Blood library, compiled to WebAssembly for the browser and linked natively into a small HTTP server that serves the page and a JSON/WAV API. There are no samples, no AI models and no music libraries. Success is that a visitor presses play and hears music quickly, lets a continuous stream of pieces run without friction, can choose a raga and lead pair, and can keep or share a piece by the values that reproduce it.

## Positioning

The whole music engine — writing, synthesis and WAV encoding — is one dependency-free Blood library: pure logic and DSP with no host access, built for wasm32 and used identically by the native server. A piece is fully determined by raga, seed and two lead ids, so every piece is reproducible and shareable, and the same seed gives the same notes and samples. The server's API contract is discovered from the Blood routes by Nasca and citation-verified (`openapi.yaml`, `evidence.json`). None of it rests on recorded audio, browser audio nodes or a client framework.

## Operating Context

- The page and its assets (`web/index.html`, `web/page.js`, `web/raga.wasm`) are served by the native Blood server (`server/`, `pkg/http`) at `/`, alongside `/healthz`, `/api/ragas`, `/api/pairs`, `/api/piece`, `/api/notes` and `/api/wav`.
- The browser page is a thin shell: it loads the wasm in the page for piece descriptions, note scores, lists and WAV encoding, and renders whole pieces in a Web Worker. The current piece tunes in while the page is read; the next piece is pre-rendered during playback so pieces hand over without a gap. Changing raga or leads preempts the worker's current render and is debounced (only the last choice renders); while playing, the old piece fades out, a generated tuning static covers the wait, and the quarter-circle tuning meter under the raga's name (neutral labels Off air, Tuning, On air; red jewel lamp at Off air, green at On air) vibrates its single accent-red needle in the middle while the two lamps flicker between each other until the new piece fades in; the needle rests at the Off air end with the red lamp lit when ready or paused, and at the On air end with the green lamp lit while playing. The meter carries the state, replacing the old top-right status label entirely. The large knob is Play/Pause (pause holds the position for resume), Stop returns to the start, Next advances. While a piece plays, the swara ladder lights the sounding melody note (amber lamp behind the swara): rising notes on the arohana line, falling notes on the avarohana line; lights follow seek, pause holds the current note, and stopped/tuning/error show none.
- `raga.wasm` is built with `blood build raga.wasm --target wasm32-unknown-unknown --emit cdylib -o web/raga.wasm`; the wasm ABI is stateless and answers through caller-allocated buffers (`raga_*` exports: probe, chance hash, ragas/pairs JSON, piece meta/notes/frames/render, WAV bytes).
- Work on the page follows the Blood project workflow: `blood check`, `blood lint`, `blood test` (54 tests incl. the Kindread fingerprint gate), `node scripts/verify-wasm.mjs`, and `nasca discover`/`submit`/`assemble` when routes change.

## Capabilities and Constraints

Confirmed and binding:

- **Listening room first:** press play and shuffled ragas run continuously, auto-dealing the next piece when one ends; the page recedes and sound is the product. Depth — raga structure, scales, instruments — is available on demand.
- **Presentation + worker:** UI/UX work may rework `web/` thoroughly, including moving rendering into a Web Worker for gapless pre-render, seek, volume and URL deep links. Additive Blood API work (the note score behind the swara lights and `/api/notes`) is in scope; the music and existing wasm/API contract stay intact.
- **No frameworks, no build step:** plain HTML/CSS/JS served by the Blood server; no bundler, no npm dependencies, no CDN.
- **Same music, same ABI:** the pieces and the existing wasm exports stay as they are (additive `raga_piece_notes*` exports and `/api/notes` are allowed); the same seed gives the same piece and samples.
- **One small single page:** calm, fast to load; not an app shell or multi-screen dashboard. Plain HTML/CSS/JS with inline SVG for the instrument graphics (swara ladder, magic eye, tuning meter, cane-weave grille) and no build step.
- **Seamless change:** preempt stale renders; debounce rapid tuning; crossfade pieces with a soft generated tuning static; show state with the quarter-circle meter — needle at the Off air end with red lamp lit when stopped/paused, vibrating in the middle with flickering red/green lamps while tuning, at the On air end with green lamp lit while playing — not a "Ready" word or status lamp. Transport is Play/Pause plus a separate Stop and Next.

Confirmed capabilities to keep: 15 ragas, 4 talas (recitals use Adi), 3 lead instruments (flute, bowl shown as "jalatharangam", guitar) in both orders (6 ordered pairs), shuffle over all 15 ragas with no repeat until all are played, auto-deal, WAV download of the current piece, URL-addressable pieces by raga/seed/leads, and the JSON/WAV API.

Known constraints and facts:

- A piece lasts about 54–75 s at 81 beats a minute; sa is MIDI 48; WAV is 16-bit stereo 48 kHz and about 10.4 MB for 54 s.
- The in-app browser caps downloads at 5 MB (a browser limit, not the app's); real browsers save the blob or `/api/wav` normally.
- `raga.SAMPLE_RATE = 48000`, `STEP_SECONDS = 0.37`; synthesis settings (`volume`, `background`, `beats`, `moments`, `warmth`, `space`, `odd`) are fixed defaults in `lib/synth.blood` for this pass.
- Stretch/deferred (not in this pass): exposing synth settings ("tune the room") or a composer/editing UI over the note score would need further Blood and API work.

## Brand Commitments

- Product name: **Raga**.
- Credit and link the foundations accurately: Blood (`https://github.com/anomalyco/blood`) and Nasca (`https://github.com/noemaforge/nasca`, `https://vimanam.dev/nasca/`). Do not use unverified URLs.
- The repository is public at `https://github.com/nrynss/raga` under the Apache License 2.0 (`LICENSE`).
- Provenance stays honest: the notes come from rules and chance, not compositions; the music is written and played in Blood, not sampled.
- Licence: Apache License 2.0. Kindread's own documents say its source code has none; the notes and prints taken from it are kept here under this repository's licence.

## Evidence on Hand

- `README.md`: raga table (15 with arohana/avarohana in swara notation) and tala table (4 with 16/12/14/10 eighths), which the test suite checks against the code.
- `lib/testdata/fingerprints.json`: 92 Kindread-made note prints (90 rows used by the gate) — the proof that the writing is faithful.
- `openapi.yaml` + `evidence.json`: 9 routes, 5 schemas, 105 verified evidence elements (Nasca 0.10.0).
- `web/index.html` + `web/page.js`: The Valve Set page — inline SVG instrument graphics, base64 OFL fonts, inline worker, tuning meter, crossfade/static. The whole page payload is about 420 KB; the renderer wasm peaks near 106 MB for a 54 s piece; the native server binary is 1.1 MB.
- `scripts/verify-wasm.mjs` and `lib/*_tests.blood`: executable proof of the wasm ABI and the music rules.
- No photography, illustration, logos or custom fonts are in the repo; the UI has been typographic and asset-free so far.

## Product Principles

1. **Sound first; chrome recedes.** The piece is the product. Controls stay calm and out of the way, and nothing decorative competes with listening.
2. **A room, not a dashboard.** Listening is continuous and effortless: press play once and pieces follow. Detail about a raga is available on demand, never demanded from the listener.
3. **A piece is an object.** Raga, seed and leads fully name a piece; the same inputs give the same music and samples. Make pieces reachable, reproducible and shareable by those parts.
4. **Everything is Blood.** Writing, synthesis, WAV and the API come from one pure Blood library, in wasm and natively. The page only presents what the wasm does; cite the foundations truthfully.
5. **Small, self-contained, unhurried.** No frameworks, no build step, one small page, quiet motion; it should feel finished and load quickly on any phone or desktop.

## Accessibility & Inclusion

- Keyboard operable control of playback and navigation, visible focus, and status changes announced politely (`aria-live`).
- Motion (tala pulse, transitions) respects `prefers-reduced-motion` and is never required to understand state.
- Readable type and contrast (WCAG AA at minimum) in the receiver's dark evening scene, on phone and desktop.
- Audio is the product but every state (ready, rendering, playing, stopped, error) is also legible as text.
