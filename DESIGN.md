---
name: Raga — The Valve Set
description: "A 1960s All India Radio home receiver for listening to Carnatic ragas in the browser."
colors:
  signal-amber: "#f0a94a"
  signal-red: "#c13a22"
  error-red: "#8f2a17"
  focus-amber: "#ffe0a8"
  focus-oxblood: "#7c2b17"
  emerald-eye: "#2fae6d"
  brass-leaf: "#d9b377"
  room-umber: "#120b08"
  oxblood-cabinet: "#381813"
  dial-cream: "#f1e2c2"
  manual-paper: "#f4e8cd"
  sepia-ink: "#2a170d"
  sepia-ink-soft: "#5c3f27"
  sepia-ink-faint: "#7b5b3d"
  cream-print: "#f1e3c4"
  cream-dim: "#cbb594"
typography:
  display:
    fontFamily: '"Rozha One", "Bodoni 72", Didot, "Times New Roman", serif'
    fontSize: "92px"
    fontWeight: 400
    lineHeight: 0.94
    letterSpacing: "0.005em"
  wordmark:
    fontFamily: '"Rozha One", "Bodoni 72", Didot, "Times New Roman", serif'
    fontSize: "clamp(19px, 2vw, 24px)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.18em"
  body:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  reading:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.58
    letterSpacing: "normal"
  label:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "10px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.13em"
  caption:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "9.5px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.2em"
  station:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "clamp(10px, 0.92vw, 10.5px)"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.1em"
  swara:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.01em"
  tuner-label:
    fontFamily: '"Yantramanav", "Helvetica Neue", Arial, sans-serif'
    fontSize: "9px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.07em"
rounded:
  badge: "2px"
  key: "4px"
  panel: "10px"
  grille: "12px"
  glass: "clamp(10px, 1.3vw, 16px)"
  cabinet: "clamp(18px, 2.6vw, 30px)"
  round: "50%"
components:
  play-knob:
    backgroundColor: "{colors.oxblood-cabinet}"
    textColor: "{colors.cream-print}"
    rounded: "{rounded.round}"
    width: "clamp(70px, 7vw, 88px)"
    height: "clamp(70px, 7vw, 88px)"
  small-knob:
    backgroundColor: "{colors.oxblood-cabinet}"
    textColor: "{colors.cream-print}"
    rounded: "{rounded.round}"
    width: "clamp(44px, 4.4vw, 54px)"
    height: "clamp(44px, 4.4vw, 54px)"
  toggle-ink:
    backgroundColor: "rgba(255, 250, 236, 0.28)"
    textColor: "{colors.sepia-ink-soft}"
    rounded: "{rounded.key}"
    padding: "6px 9px"
    typography: "{typography.label}"
  toggle-dark:
    backgroundColor: "transparent"
    textColor: "{colors.cream-dim}"
    rounded: "{rounded.key}"
    padding: "6px 9px"
    typography: "{typography.label}"
  preset-key:
    backgroundColor: "transparent"
    textColor: "{colors.cream-dim}"
    rounded: "{rounded.key}"
    padding: "6px 8px"
    typography: "{typography.label}"
  preset-key-selected:
    backgroundColor: "{colors.brass-leaf}"
    textColor: "{colors.sepia-ink}"
    rounded: "{rounded.key}"
    padding: "6px 8px"
    typography: "{typography.label}"
  dial-station:
    backgroundColor: "transparent"
    textColor: "{colors.sepia-ink-soft}"
    typography: "{typography.station}"
    padding: "26px 0 8px"
    width: "clamp(112px, 11.5vw, 138px)"
  dial-station-selected:
    backgroundColor: "transparent"
    textColor: "{colors.sepia-ink}"
    typography: "{typography.station}"
    padding: "26px 0 8px"
    width: "clamp(112px, 11.5vw, 138px)"
  plate-button:
    backgroundColor: "transparent"
    textColor: "{colors.cream-dim}"
    rounded: "{rounded.key}"
    padding: "8px 11px"
    typography: "{typography.label}"
  dial-glass:
    backgroundColor: "{colors.dial-cream}"
    textColor: "{colors.sepia-ink}"
    rounded: "{rounded.glass}"
    padding: "clamp(12px, 1.5vw, 18px) clamp(14px, 1.9vw, 24px) clamp(10px, 1.2vw, 13px)"
  tuning-meter:
    textColor: "{colors.sepia-ink-soft}"
    typography: "{typography.tuner-label}"
    width: "min(196px, 68%)"
  magic-eye:
    textColor: "{colors.cream-dim}"
    typography: "{typography.caption}"
    rounded: "{rounded.round}"
    width: "clamp(56px, 5.6vw, 68px)"
  manual-sheet:
    backgroundColor: "{colors.manual-paper}"
    textColor: "{colors.sepia-ink}"
    rounded: "{rounded.panel}"
    padding: "clamp(18px, 2.2vw, 28px) clamp(18px, 2.4vw, 32px)"
    typography: "{typography.reading}"
---

# Design System: Raga — The Valve Set

## Overview

**Creative North Star: "The Valve Set"**

The page is a 1960s All India Radio home receiver in a dark evening room, not a music-app card. Every surface belongs to the cabinet: oxblood bakelite with a cast shadow, a lit cream dial glass with sepia ink, a cane-weave grille with a brass badge, brass-collared knobs, one emerald magic eye and a quarter-circle tuning meter. The raga is the station on the band; the receiver is the player.

The system is material-first and instrument-led. Depth comes from bevels, inset rims, brass gradients and warm light, never from flat UI cards. Type splits cleanly between Rozha One as the printed station name and Yantramanav as the compact dial print for stations, swaras, labels and manuals. State is shown by the instruments — a moving meter needle and two jewel lamps, a pulsing tala eye, a tick-marked station band — so the chrome stays quiet while sound is the product.

**Key Characteristics:**
- Oxblood bakelite cabinet, lit cream dial glass in sepia ink, warm manual paper, cane weave and brass hardware.
- One emerald magic eye and two tuning-meter jewel lamps; a single signal-red needle and dial pointer; amber as the only live interaction accent on dark.
- Rozha One reserved for wordmark and raga name; Yantramanav carries every label, swara, station and manual paragraph.
- Radio state instrumented on the quarter-circle meter (needle position + lamp illumination), with neutral Off air / Tuning / On air labels and no status lamp.
- Physical control grammar: collared knobs, plate keys, toggle switches with jewel lamps, a draggable station dial, paper dropdowns.
- One fixed dark scheme (`color-scheme: dark`), fluid clamp layout, and reduced-motion-safe instruments.

## Colors

A scene-bound material palette under warm lamp light: near-black umber room, oxblood bakelite cabinet, illuminated cream glass and paper, sepia inks, brass trim, one emerald, with signal amber and red reserved for instruments and interaction.

### Primary
- **Signal Amber** (`#f0a94a`): the only live interaction accent on dark bakelite — text selection, volume/seek fill, latched mute icon. Never a surface fill or dial-glass color.
- **Signal Red** (`#c13a22`): instrument red — tuning-meter needle, pivot, dial pointer and Off air lamp core. Never a button fill, selected-key background or decorative accent.
- **Deep Error Red** (`#8f2a17`): the only visible status copy on glass, used for error text ("Could not tune in" / "Could not load") at 700 10.5px uppercase, 0.16em tracking.
- **Lamp Focus Amber** (`#ffe0a8`): 2px focus outline with 3px offset on dark surfaces (knobs, dark switches, presets, plate buttons, ranges, sheet summaries, footer links).
- **Oxblood Focus** (`#7c2b17`): 2px focus outline on cream glass and paper (stations inset −3px, Auto tune 2px offset, sheet links 2px offset).

### Secondary
- **Emerald Eye** (`#2fae6d`): mid-stop of the On air jewel lamp and the magic eye's emerald glass family — the single cool hue in the world, used nowhere else.
- **Brass Leaf** (`#d9b377`): representative brass tone across the brass gradient hardware — knob collars, RAGA badge, selected preset keys, slider thumbs, cane highlights. Brass is always rendered as a lit gradient, not a flat swatch.

### Neutral
- **Room Umber** (`#120b08`): fixed evening-room backdrop and `theme-color`; the body carries a fixed radial glow from `#2c1812` through `#1b0f0b` to `#0b0705`.
- **Oxblood Cabinet** (`#381813`): mid-stop of the bakelite cabinet gradient (`#4d1f17` → `#381813` → `#2a110d` → `#1d0b08`), with warm top-left light and dark lower shade; knob faces use related darker oxblood radials.
- **Dial Cream** (`#f1e2c2`): mid-stop of the lit dial glass radial (`#fff3d2` → `#f9eccd` → `#f1e2c2` → `#e6d4ad`) with a bottom paper shade, top highlight border `rgba(255,247,222,.65)` and soft-light sheen; the primary reading surface.
- **Manual Paper** (`#f4e8cd`): top of the manual paper gradient (`#f4e8cd` → `#ead8b4`); key chips use `#ebe0c4`. Never pure white.
- **Sepia Ink** (`#2a170d`): all print and linework on glass and paper — raga name, cast, ladder swaras, selected station, meter arcs and ticks, manual body, links.
- **Soft Sepia Ink** (`#5c3f27`): cast line, station names, meter labels, manual headings and fine print on cream glass and paper.
- **Faint Sepia Ink** (`#7b5b3d`): the middle-dot separator between leads and duration only.
- **Warm Cream Print** (`#f1e3c4`): dark-surface body and hover text, active control labels, footer links, meter/knob icon fills.
- **Dim Cream Print** (`#cbb594`): dark-surface captions, tagline, secondary controls, time readouts, manual summaries and footer copy.

### Named Rules
**The Evening-Room Rule.** One dark scene only: the page declares `color-scheme: dark` and never offers a light theme; light exists only as warm cream glass and manual paper lit inside the oxblood cabinet, never as white UI cards.

**The Meter-Only Rule.** State is carried only by the quarter-circle tuning meter: needle at −40° with red lamp lit = Off air/paused; needle vibrating around 0° with both lamps flickering = Tuning; needle at +40° with green lamp lit = On air. The three labels Off air · Tuning · On air stay one neutral style (Yantramanav 700 9px, Soft Sepia Ink). Never add a status lamp, colored state label or "Ready" text; visible status copy is reserved for errors in Deep Error Red, and live state is announced only in the sr-only status live region.

**The Signal-Red Rule.** Red is an instrument color, not decoration: it appears on the meter needle and pivot, the dial pointer, the Off air lamp and error text; it never fills a button, switch or selected key. Amber is the only warm interaction accent on dark surfaces.

## Typography

**Display Font:** Rozha One (with Bodoni 72, Didot, Times New Roman, serif)  
**Body Font:** Yantramanav 400/500/700 (with Helvetica Neue, Arial, sans-serif)  
**Label/Mono Font:** Yantramanav for labels; system ui-monospace stack only for inline code in the manuals.

**Character:** Rozha One is the Didone voice of a printed station name on glass — high contrast and slightly condensed, used large for the raga and small for the wordmark. Yantramanav's compact grotesk handles dial print, swaras with subscript numerals and tiny tracked uppercase labels.

### Hierarchy
- **Display** (400, 92px base fitted 28–116px, 0.94, 0.005em, Sepia Ink): raga name on the dial glass; one line, fit to the glass column, letter-spacing 0 below 560px.
- **Wordmark** (400, clamp(19px, 2vw, 24px), 1, 0.18em, uppercase, `#f0dcba`): masthead "RAGA".
- **Reading** (400, 14px, 1.58, Sepia Ink): manual body on paper; headings are 700 11.5px/1.3, 0.16em uppercase in Soft Sepia Ink; strong is 700; inline code is ui-monospace at 0.86em.
- **Body** (400, 16px, 1.45, Warm Cream Print): base dark-surface text; cast line is 500 clamp(13px, 1.25vw, 15px) with 0.015em tracking in Soft Sepia Ink; elapsed/total times are 12.5px 500, 0.03em, tabular numerals.
- **Label** (700, 10px, 1, 0.13em, uppercase): switches; plate buttons use 10px at 0.16em; sheet summaries 10.5px at 0.18em; knob captions 9.5px at 0.2em. Preset keys are 500 10.5px/1 at 0.05em, not uppercase.
- **Station** (500, clamp(10px, 0.92vw, 10.5px), 1.2, 0.1em, uppercase): the fifteen dial names in Soft Sepia Ink; selected station goes 700 Sepia Ink; drops to 9.5px, 0.08em below 560px.
- **Swara** (700, 17px, 0.01em, Sepia Ink): SVG ladder letters; subscript numerals are 10.5px; drops to 15.5px/9.5px below 560px.
- **Tuner label** (700, 9px, 1.2, 0.07em, uppercase, Soft Sepia Ink): Off air · Tuning · On air; 8.5px below 560px.

### Named Rules
**The Two-Face Rule.** Rozha One is reserved for the wordmark and the raga name on the glass; every other word — controls, stations, swaras, labels, manuals — is Yantramanav (system mono only for inline code).

**The Fit-to-Glass Rule.** The raga name never wraps or truncates: the glass sets a 92px display base, then measures at 100px and rescales between 28px and 116px to fill the glass column, with letter-spacing removed below 560px.

## Layout

One centered column in a fixed dark room. The body is a flex column with `min-height: 100svh`; the room is capped at 1160px, centered with auto margins, and padded `clamp(12px, 2vw, 24px) clamp(10px, 2.2vw, 30px) 24px`. A baseline-aligned masthead (wordmark + tagline, gap `clamp(10px, 1.4vw, 18px)`, bottom margin `clamp(8px, 1.4vw, 16px)`) sits above the receiver; the footer is centered 12px Dim Cream Print below the sheets.

The receiver is the dominant object: `clamp(12px, 1.7vw, 20px)` padding (zero bottom), layered oxblood gradients, a 1px warm edge and an inset 6px hairline. Inside it stack the dial glass, the deck, and the bottom action lip.

The glass pads `clamp(12px, 1.5vw, 18px) clamp(14px, 1.9vw, 24px) clamp(10px, 1.2vw, 13px)`. Its hero is a two-column grid — `minmax(0, 1fr)` for name, cast and tuning meter, and `clamp(250px, 37%, 400px)` for the swara ladder — with gap `clamp(14px, 2.2vw, 30px)`. The meter is `min(196px, 68%)` of the name column; the ladder is a 340×126 viewBox at full width. Below, the tuning band is a horizontal scroller: stations are `clamp(112px, 11.5vw, 138px)` wide, side padding `calc(50% - station / 2)` keeps the selected station centered under the red pointer, edge masks fade 8% at both ends, scrollbars are hidden, and a 140ms settle plus pointer drag changes the station. A footer row inside the glass holds the ink Auto tune switch and a 12px hint (hidden below 560px).

The deck is a two-column grid: a `clamp(140px, 21%, 228px)` grille with `min-height: 166px`, and a fluid console, separated by `clamp(16px, 2.4vw, 28px)`. The console stacks with `clamp(9px, 1.3vw, 15px)` gaps and contains, in order: a wrapping top row (transport cluster, tala eye, volume), the seek row, and the presets row. The transport cluster gaps at `clamp(12px, 1.7vw, 18px)`; the top row gaps at `clamp(13px, 2.2vw, 26px)`. The lip sits full-width beneath the deck with Copy link / Save WAV right-aligned and a status notice pushed left. The two manual sheets sit outside the receiver, stacked with 10px gap and `clamp(14px, 2.2vw, 22px)` top margin; each open panel is full-width, 10px radius, with a two-column body (`gap: clamp(20px, 3.2vw, 52px)`). The spacing rhythm is fluid clamp-driven at roughly 2vw: 5–10px within key groups, 9–15px between console rows, 12–20px cabinet padding, 16–30px glass padding.

Responsive behavior:
- **≤860px:** glass hero becomes one column; ladder capped at 460px; deck becomes one column; grille collapses to a 52px strip with a 5px inner frame; volume pushes right; manual columns become one column.
- **≤560px:** room padding 10px 8px 18px; receiver radius 18px with 4px inner hairline and 9px padding; glass radius 12px, padding 11px 12px 10px; hero name tracking 0; cast 13px; ladder type 15.5/9.5px; station width 116px; play knob 70px, small knob 46px, magic eye 56px; presets stack vertically with keys in a 3-column grid; sheets pad 16px; hint hidden.
- **Coarse pointers:** plate buttons and mute icon at least 38px; presets and switches at least 34px tall; stations get 10px bottom padding.

## Elevation & Depth

Depth is material, not a generic card shadow: the system combines gradients, inset shading, brass collars and soft cast shadows to describe a physical receiver on a dark table. The cabinet floats above the room with a deep soft shadow while its inner edges catch top light and bottom shade; the glass sits recessed inside a 2px dark gasket and 3px brass hairline; the grille is a dark well with an inner brass frame and cane weave; knobs are either seated in the bakelite with inner highlights or lifted by a bright brass collar; the manual sheets are paper lifted slightly off the room. There is no flat elevation scale and no hard offset shadow.

### Shadow Vocabulary
- **Cabinet cast** (`0 46px 84px rgba(0,0,0,.58), 0 16px 30px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,222,184,.3), inset 0 -16px 26px rgba(0,0,0,.36)`): receiver lift and bakelite bevel.
- **Glass bezel** (`inset 0 0 0 1px rgba(86,48,18,.38), 0 0 0 2px #1b0d09, 0 0 0 3px rgba(190,142,80,.6)`): recessed dial glass gasket and brass rim; the glass `::after` adds a soft-light diagonal sheen.
- **Grille inset** (`inset 0 2px 12px rgba(0,0,0,.68), inset 0 0 0 1px rgba(0,0,0,.55), 0 1px 0 rgba(255,214,170,.16)`): recessed speaker well.
- **Knob cast** (`inset 0 2px 3px rgba(255,205,160,.28), inset 0 -8px 12px rgba(0,0,0,.55), 0 8px 14px rgba(0,0,0,.5), 0 0 0 1px #120907`): small knobs. The play knob uses brighter top highlight `rgba(255,230,196,.42)` plus an outer `0 0 0 3px rgba(240,205,150,.14)` halo (`rgba(240,205,150,.28)` when active).
- **Paper lift** (`inset 0 0 0 1px rgba(86,48,18,.28), 0 14px 30px rgba(0,0,0,.38)`): open manual sheets; key chips use `inset 0 0 0 1px rgba(86,48,18,.28), 0 1px 0 rgba(86,48,18,.2)`.
- **Brass badge** (`0 2px 3px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,242,210,.85), inset 0 -1px 0 rgba(90,60,25,.5)`): the RAGA badge; slider thumbs use `0 1px 3px rgba(0,0,0,.6), 0 0 0 1px rgba(20,10,6,.7)`.

### Named Rules
**The Lit-from-Within Rule.** Depth is material, never a drop shadow on a flat card: every surface gets a lit top edge, a shaded lower edge, and an inset or cast shadow that describes the cabinet — glass recessed behind a brass hairline, knobs seated on bakelite, paper lifted above the room.

## Shapes

The silhouette is 1960s receiver hardware: a large rounded-rectangle cabinet (`clamp(18px, 2.6vw, 30px)`) with a second inset hairline at 6px, a rounded dial pane (`clamp(10px, 1.3vw, 16px)`), a 12px grille window, 10px manual sheets, flat 4px plate keys/switches/presets, 2px brass badge, and exact circles (`50%`) for knobs, lamps, slider thumbs and the mute icon. Station focus uses a 6px radius. Cutout labels are tracked uppercase; no pills or large rounded cards.

The instruments have exact geometry: the tuning meter is a 150×76 viewBox with a radius-58 quarter arc, nine ticks (three major) stepped 11.25° from −45° to +45°, a needle pivoting at (75, 68) from y=68 to y=20, and two r=4.2 lamps at (24, 33) and (126, 33). The magic eye is a 100×100 viewBox: brass bezel r=47, 16 dashed bezel marks via `pathLength="16"`, glass r=37, clipped dark wedge, and pin r=10. The swara ladder is a 340×126 viewBox with two lanes — rising at mid y=34 and falling at mid y=92, spanning x=22–318 — with a dotted upper Sa. The grille is a 24×24 cane-weave tile behind a brass RAGA badge with 3.4px screw dots.

## Components

### Knobs (Play/Pause, Stop, Next)
- **Shape:** circular bakelite knobs with brass gradient collars. Play/Pause is 70–88px with a 3px collar, 1px dark outline and outer halo; Stop/Next are 44–54px with a 2px collar. Icons are inline SVG solid shapes at 42–48% of the knob (45% for Play/Pause), Warm Cream Print.
- **Colors:** Play face radial `#834834 → #53271c → #2f150f`; small-knob face radial `#6b3425 → #48221a → #2a130e → #1d0d09`; brass collar gradient `#ffe7b8 → #d2a666 → #936b3c → #f6d49d → #a87d45` (play) and `#efcf96 → #a67c46 → #6d4c24 → #d7b171 → #8a6335` (small).
- **States:** hover `brightness(1.14)`; active `translateY(1px) scale(.985)`; Play/Pause swaps the play icon for pause when active and raises its halo; focus 2px Lamp Focus Amber at 3px offset; disabled opacity .45 with hover effects suppressed. Role: Play/Pause resumes from paused position; Stop resets to 0; Next advances. Keyboard: Space toggles, S stops, N advances when focus is outside a control.

### Swara Ladder Lights
- **Shape & light:** each swara on the two-lane ladder is a group holding a 17px-tall lamp disc (radius 11.5) behind the ink letter. The lamp is **Signal Amber** (`#f0a94a`) at .92 opacity when lit and 0 when dark, with a 140ms opacity transition; the swara ink stays Sepia Ink so it reads through the lamp.
- **Behavior:** while a piece plays, the newest sounding melody note lights one lane: a rising note lights on the arohana line and a falling note on the avarohana line, falling back to the other lane if the degree is only written there. Lights follow seek, freeze on the paused note while paused, and clear while tuning, stopped or in error. Driven by the same Blood note score the renderer plays; the ladder is one `role="img"` labelled with both lines, and reduced motion collapses the lamp transition.

### Switches (Auto tune, Auto leads)
- **Shape:** 4px rectangular plate toggles with 1px hairline border and a 7px lamp dot; padding 6px 9px; 700 10px uppercase, 0.13em tracking; `aria-pressed` state.
- **Variants:** **Auto tune** sits on glass (ink variant): Soft Sepia Ink text, `rgba(42,23,13,.35)` border, `rgba(255,250,236,.28)` wash; pressed text Sepia Ink, border `rgba(143,42,23,.65)`, lamp lit in `#f08a64 → #c13a22 → #7c2414` radial. **Auto leads** sits on bakelite: Dim Cream Print text, `rgba(203,181,148,.28)` border, transparent ground; pressed Warm Cream Print text, `rgba(203,165,100,.62)` border, lamp lit in `#fff1cd → #ffc670 → #c78a35` radial. Unlit lamp is `#4a2c1f` (dark) or `rgba(42,23,13,.24)` (ink).
- **States:** 150ms color/border tint; hover warms text and border; focus follows the surface (dark ring on glass, amber ring on bakelite); disabled opacity .45. Auto tune toggles wandering through all fifteen ragas; Auto leads rotates the six lead pairs.

### Lead Preset Keys
- **Shape:** six flat 4px keys in a wrapping 5px-gap row; padding 6px 8px; 10.5px 500, 0.05em tracking, not uppercase; 1px `rgba(203,181,148,.22)` border over a subtle dark gradient (`rgba(255,205,150,.05)` → `rgba(0,0,0,.12)`); two lead names separated by an inline 6×8 chevron SVG at 55% opacity.
- **States:** hover warms text and `rgba(203,181,148,.45)` border; selected (`aria-pressed="true"`) is a brass gradient `#eccb8b → #c9995a` with Sepia Ink text, `#e5bd7a` border and inner top highlight; disabled opacity .45. Below 560px the keys form a 3-column grid. Selecting a key turns Auto leads off.

### Dial Stations (tuning band)
- **Shape:** fifteen borderless print stations, each `clamp(112px, 11.5vw, 138px)` wide with 26px top / 8px bottom padding for the printed scale: a 6px band of 12 tick columns (`rgba(42,23,13,.26)` 1px ticks) plus a centered 1px × 11px station tick. No pill or card.
- **Colors & type:** 500 uppercase Station type in Soft Sepia Ink; selected is 700 Sepia Ink with a stronger center tick; hover Sepia Ink.
- **Behavior:** horizontal scroll-snap-free dial with edge masks, hidden scrollbar, grab/grabbing cursor, 140ms scroll settle, click or arrow keys to tune. A fixed 2px × 15px Signal Red pointer with a 6px triangle cap sits at the band's center and shifts via `--scan` only while tuning. Focus is the 2px Oxblood Focus ring inset 3px with 6px radius; disabled/dead state is opacity .45 with pointer events off.

### Tuning Meter (signature)
- **Shape:** quarter-circle meter, 150×76 viewBox, `min(196px, 68%)` wide under the cast line. The ink arc has 34% opacity; nine 11.25° ticks use 42% opacity (major ticks 85%, 1.5px vs 1.1px); needle and pivot are Signal Red. Lamps are r=4.2 with radial gradients: red `#ffd6c9 → #e2543c → #8f2a17`, green `#ccf8e0 → #2fae6d → #135c37`, ringed with `#1d0f0b` 0.8px. Unlit opacity is .18 with 250ms opacity transition.
- **State rules:** **Off air** (ready, paused or stopped): needle −40°, red lamp 1, green .18. **On air** (playing): needle +40°, green lamp 1, red .18. **Tuning:** needle transitions off (`transition: none`) and oscillates around 0° (±15° plus a ±4.5° harmonic at 11.2 / 18.7 rad/s); both lamps run `lampFlicker` `.3s steps(2, jump-none) infinite` between opacity 1 and .18, green delayed .15s. Normal needle transitions use `.65s cubic-bezier(.16, 1, .3, 1)`. Labels are always one neutral style. `aria-label` switches between "Tuning meter: off air", "tuning in" and "on air"; the element is `role="img"`.
- **Reduced motion:** needle holds 0° while tuning, both lamps stop flickering at static opacity .85, and all transitions collapse to `.001ms`. While tuning while playing, the old audio fades 0.35s, generated static covers the wait, and the new piece fades in 0.4s when ready; tuning changes coalesce over 130ms.

### Tala Magic Eye (signature)
- **Shape:** 56–68px circular inline SVG on a 100×100 viewBox: radial brass bezel (`#f2d39c → #bd9154 → #6f4d26 → #2b1b0d`), 16 dashed bezel marks (`#f0d199`, opacity .62, `pathLength="16"`), dark ring `#2a190d`, emerald glass radial (`#d7ffee → #55e7a2 → #1d9d64 → #0a3524`), a clipped `#04100a` wedge at .86 opacity and a dark pin r=10. A 9.5px uppercase caption "Tala" sits below.
- **Behavior:** the wedge and `--pulse` brightness (`calc(.86 + pulse * .22)`) follow the 16 eighths of Adi tala while playing (levels 1, .82, .62, .44, .07 with exponential decay), rest at .16 when stopped, breathe at 0.36 ± 0.14 while tuning, and freeze at .45 under reduced motion.

### Ranges (Volume and Seek)
- **Shape:** native range inputs, 28px tall, transparent ground; 2px track in `rgba(241,227,196,.26)` with Signal Amber progress read from `--pct`; 13px circular brass thumb (`#ffe2af → #c08a45 → #7a5326`) with `0 1px 3px rgba(0,0,0,.6), 0 0 0 1px rgba(20,10,6,.7)` shadow.
- **Context:** Volume is 72–120px wide beside a 34px circular mute icon button (38px on coarse pointers; 1px `rgba(203,181,148,.26)` border, Dim Cream Print icon; muted state turns icon and border amber). Seek is fluid between tabular elapsed/total time labels. Focus is 2px Lamp Focus Amber at 3px offset; disabled opacity .45. Arrow keys seek 5s when focus is outside a control.

### Dial Glass, Grille and Manual Sheets
- **Dial glass:** the lit cream reading surface with bezel, bottom shade and soft-light sheen; holds raga name, cast, meter, swara ladder, tuning band and footer. Error text sits at the top-right in Deep Error Red; no default status text appears there.
- **Grille:** 12px rounded recess, 24×24 cane tile with gradients `#4c3118 → #a87c46 → #d9b377 → #b48850 → #432a14` over `#170d08`, an 8px-inset brass hairline, vignette overlay and a centered 2px brass RAGA badge (10.5px 700, 0.32em) with screw dots. It collapses to a 52px strip below 860px.
- **Manual sheets:** two full-width `<details>` (`Player help`, `About Raga`). Summaries are 10.5px 700 uppercase, 0.18em tracking, Dim Cream Print with a 5×4px triangle that rotates 90° when open. Open bodies are Manual Paper, 14px/1.58 Sepia Ink, 10px radius, two columns above 860px and one below; headings 11.5px 700 uppercase in Soft Sepia Ink; links underline Sepia Ink at 50%; key chips are 4px `#ebe0c4` chips; inline code uses the system mono stack on `rgba(42,23,13,.08)`.

### Plate Buttons (Copy link, Save WAV)
- **Shape:** transparent 4px rectangular buttons with a 1px `rgba(203,181,148,.24)` border, padding 8px 11px (minimum height 38px on coarse pointers), 700 10px uppercase at 0.16em tracking in Dim Cream Print. Hover warms text and border; focus is 2px Lamp Focus Amber at 3px offset; disabled opacity .45. The 12px notice message sits at the left of the lip and clears after 2.6s.

## Do's and Don'ts

### Do:
- **Do** keep every radio state on the quarter-circle tuning meter: needle −40° plus red lamp for Off air, a vibrating ~0° needle plus alternating lamp flicker for Tuning, and +40° plus green lamp for On air; leave all three labels in neutral Soft Sepia Ink.
- **Do** declare `color-scheme: dark` and keep light surfaces warm Dial Cream or Manual Paper, never pure white.
- **Do** build depth from material gradients, lit top edges, inset rims, brass collars and soft cast shadows.
- **Do** use Rozha One only for the masthead wordmark and the raga name; set everything else in Yantramanav.
- **Do** match focus rings to their surface: Lamp Focus Amber on dark, Oxblood Focus on glass and paper, always 2px.
- **Do** fit the raga name between 28px and 116px so it fills the glass on one line without wrapping or clipping.
- **Do** keep coarse-pointer targets comfortable: 38px plate buttons and mute icon, at least 34px keys and switches.

### Don't:
- **Don't** add a "Ready" status word, a top-right status lamp, colored state labels or another progress indicator; the meter carries state and the live region is sr-only.
- **Don't** use Signal Red as a button fill, selection background or decorative accent; keep it on the needle, pivot, band pointer, Off air lamp and error copy.
- **Don't** substitute flat cards, white panels, generic Material elevation or hard offset shadows for the bakelite, glass, cane and paper materials.
- **Don't** use emoji, icon fonts or external icon packages; use inline SVG with solid/line strokes like the transport and mute icons.
- **Don't** leave motion unguarded: under `prefers-reduced-motion: reduce`, stop transitions and flicker, hold tuning lamps at .85 opacity, freeze the eye at pulse .45 and keep the needle still.
- **Don't** set the raga name in uppercase or in a second display face; Rozha One title case on the glass, with the uppercase wordmark as the only display exception.
