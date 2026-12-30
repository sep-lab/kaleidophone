# Case study: S(EP)

**EMROOZ** · **(NA)BOODAM** · **FARDA** · **SHAYAD** · **(NA)BASHAM** · **PAKHSH** · Sep The Concept · December 2026 ·
one vertical film for each song of an EP, some twenty seconds each, each a loop, and a mix of the first five · WebGL2

Five songs, five films, and then [a sixth](#the-sixth-song). One rule for the set: **no two share a material, a palette or a light.** A
paper calendar in the sun. Salt on the skin of a drum. A carpet on its loom. A chat window full of balls.
Light bulbs in an empty room. Each is one sentence that a stranger understands without sound: every page
of the calendar is today; the only figure of him is the place without salt; the world ends at the last
row that has been tied; somebody is typing; eighteen wires and seventeen bulbs.

What they prove for the framework: the canvas engine's contract survives without a canvas to draw on.
None of these pictures is drawn in the sense the ink pieces are. Each is a scene on the graphics chip,
with shadow maps or a ray tracer and up to sixty looks per picture, and it is still one HTML file, a pure
function of time and a song pack, rendered silently by the same harness. That became
[scene pieces](../../canvas/README.md#scene-pieces): `canvas/lib/scene.js`, and
`canvas/pieces/template-scene` to start one from.

**What's scrubbed and why:** no lyrics, and nothing measured on the songs. The films were made to the
songs' real hits; here every cue sits on the sixteenth it was aimed at, on a
[score clock](../TECHNIQUES.md#99-a-score-clock), and each piece comes with an invented song at an
invented tempo. So these are the released films on other music, the same pictures at slightly other
moments, and not frame-exact copies of what was posted. Numbers are **measured on the port**.

## The films

- **EMROOZ** — a wall calendar whose every page says today. The hits tear pages off; the engraved head on
  them turns like a flip book, comes out of the paper and bursts into its own pigeons, and the hole shows
  another wall with another calendar. Cloth physics can't be a pure function of time, so fourteen tears are
  simulated once and played back ([#108](../TECHNIQUES.md#108-paper-that-was-simulated-yesterday)).
- **(NA)BOODAM** — some 450,000 grains of salt on a frame drum. Every hit is a figure: the lines where
  the skin stands still, from Bessel functions, or from the wave equation when somebody stands in the way
  ([#107](../TECHNIQUES.md#107-salt-without-a-simulation)).
- **FARDA** — a carpet that is still being knotted. The camera pulls back from one knot until the knots
  are a land, and a small man woven into it gets up and walks to the last row. Its two borders are the drum
  score of the eight bars. A knot in front of the lens is 190 fibres and a knot far away is none
  ([#109](../TECHNIQUES.md#109-wool-near-and-far)).
- **SHAYAD** — the three dots of "typing" are the kick, the snare and the hi-hat, and out of them come a
  tunnel, a sea, a flood, rings of planets and an eye with the same chat in its pupil. The header and the
  input bar never move. That calm is what makes the rest fall.
- **(NA)BASHAM** — a real pendulum wave. Nobody animates it: every wire makes one swing more than its
  neighbour in the same time, the row winds into a helix and comes back to a line, and where the line has a
  gap there is an empty chair ([#106](../TECHNIQUES.md#106-a-pattern-nobody-animates)).

## The mix

All five in one film, and nothing is cut: the last picture of each is the first picture of the next
([#110](../TECHNIQUES.md#110-the-last-picture-is-the-first)). The wall behind the last page is paper too, and
through the hole there is salt. The view falls into the red ink of the title and comes out of a red knot. The light
goes down until three white knots are left, and they are the three dots. The third dot begins to glow and rises, and
is the first bulb. At the end the five words hang side by side, one on every beat.

`canvas/pieces/sep-mix` is this film rebuilt, not the released one: there the joins were laid over finished renders,
and three of the pieces had versions of their own for it. Here one page holds all five pieces as they are, and a
conductor of a hundred lines draws the joins from their pictures. It also shows what the score clock is for: five
films made to five songs at five tempos play, untouched, to a sixth.

## The sixth song

**PAKHSH** came when the other five were done. The word means broadcast, and spread, and played. A man stands over
the roofs with his back to us, and his head is a dandelion. He speaks, and every word takes seeds with it, from the
side of his mouth. On the loudest one all of them go; for the length of a breath they are the pigeon from the first
film, and the pigeon writes the word across the sky, from right to left. Then what he said comes back to him.

The film for the release was drawn on processors by a small renderer of its own, in C, because a picture of twenty thousand
hairs in soft focus had to be right before it could be fast. The piece here is that film carried over to the
graphics chip: each hair a soft line that covers exactly its share of a pixel
([#111](../TECHNIQUES.md#111-hairs-exactly-as-wide-as-they-are)), each flight a formula of the time since a seed let
go ([#112](../TECHNIQUES.md#112-a-flight-is-a-formula)). The coat, the roofs and the clouds are painted by code when
the page opens.

And then it was obvious. If a word is only a time and a strength, it doesn't matter who says it. Press
<kbd>M</kbd>, speak, and he says what you say; shout, and it is all in the air
([#114](../TECHNIQUES.md#114-the-score-can-be-written-live)). The word doesn't have to be his either:
`--flags '{"word": "…", "hour": 21}'` takes any name, and the pigeon writes a Latin one from the left. The hour is the
light it is written in: eleven rows of numbers, from the colours of the sky to what falls on a hair, and everything
between two rows is a mixture of them. After dusk there are stars, a moon, and somebody is at home over there.

## The chip

Several films were rendered on one Mac at the same time, and that taught more than any one of them. Too
many pages at once and macOS takes the graphics chip back; the pages keep running and draw nothing. So
renders stand in line for the chip, long films are drawn in parts, and every picture is checked for the
chip before it is written ([#104](../TECHNIQUES.md#104-a-line-for-the-graphics-chip)).

The same scenes run on Chromium's software WebGL, which is what CI has. Below 900 pixels of height each
builds a smaller world (fewer grains, smaller textures), so a still is a matter of seconds there. Drawn on
software and on an M1 Pro's GPU, 48 stills of the five films and the mix are at most 0.08 of a level of sixteen
apart on average over 9 x 16 cells ([#105](../TECHNIQUES.md#105-thumbs-where-a-hash-cant-hold)).

| 1080×1920, one page | Looks per picture | A picture |
|---|---|---|
| EMROOZ | 60 | 1.4 s |
| (NA)BOODAM | 40 | 1.2 s |
| FARDA | 20 | 0.15 s |
| SHAYAD | 28 | 1.1 s |
| (NA)BASHAM | 14 | 2.4 s |

The median of 15 pictures each on an M1 Pro (`render.mjs --profile`, 2026-12-29), while other films were
being drawn on the same chip: upper bounds, not a benchmark.

## What went wrong

- **A black cover, and no error.** One of the first forty stills came back black from the GPU: the chip had been
  reset while it was drawn, and the page learned of it some milliseconds after the empty picture had been
  read. The tools now wait for that news before they believe a picture.
- **A contact sheet that hung up.** Sixteen full-size stills went to the browser in one message of more than
  100 MB, and it closed the connection. They go one by one now.
- **70 MB of preparation.** The salt's figures were computed in Python before the film was drawn. A piece
  is one file, so that became 24 KB of JavaScript that runs when the page opens: the Bessel sums, the wave
  equation, the silhouettes and the matching of the grains, in a few seconds.
- **A sky that was mirrored.** On a wide screen PAKHSH's clouds repeated as in a mirror, and everybody saw it at once.
  The noise they are made of now begins again after exactly one sky, so there is no edge to hide.
- **Ribs in a coat.** Its cloth was shaded from heights kept in eight bits, and every step of them became a fold.
  Distances are floats now and slopes are taken in the shader, never read from a picture of heights.
- **One word, heard twice.** A long vowel was two words to the first ear. A word has to fall before the next one can
  begin ([#115](../TECHNIQUES.md#115-loud-is-relative)).
- **Doubled pictures at the hits.** A camera that jumped on a kick was in one open shutter twice
  ([#101](../TECHNIQUES.md#101-nothing-jumps-on-a-hit)).

## What it contributed

[#99](../TECHNIQUES.md#99-a-score-clock)–[#110](../TECHNIQUES.md#110-the-last-picture-is-the-first), and in the
canvas engine: `lib/scene.js`, pieces made of pieces (`"uses"`), `template-scene`, `tools/film.mjs`, `tools/doors.mjs`, `tools/lib/gpu.mjs`, thumbs in
`tools/golden.mjs`, and `--samples` on the render and still tools.

PAKHSH and the minute-long reels: [#111](../TECHNIQUES.md#111-hairs-exactly-as-wide-as-they-are)–[#119](../TECHNIQUES.md#119-the-light-of-an-hour),
`lib/chip.js`, `lib/hairs.js`, `lib/letters.js`, `lib/listen.js`, `hears` in `lib/scene.js`, and the commands
`kaleidophone one-piece` and `kaleidophone phone-check`.
