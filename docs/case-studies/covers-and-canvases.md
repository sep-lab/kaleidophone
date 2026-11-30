# Case study: covers and Canvases from a photograph

**NEMIKHAM KE NABASHI**, **NATHANIEL**, **BEMON, ZOGH-E KHOB-E KOODAKI**, **SEKANS-E BA'D**, and a
Spotify Canvas for every release · Sep The Concept · October–November 2026

Four releases in a week, none of them a canvas piece: covers and a Spotify Canvas, each from one of
his film photographs, three of them for tracks that had been on SoundCloud for a year. Then a Canvas
for every release in the catalogue, in one night. Each found its rule in the photograph, not in a
template — and a lot of what a distributor and Spotify will and won't take.

What they prove for the framework: the release pack is more than a video. Covers and loops have
their own failure modes — a cover that wraps, a cover with two scripts, a Canvas in the wrong ratio,
a seam, a flash — and those are now checks (`kaleidophone loop-check`, the Canvas spec in
`render/platforms.py`) or written down ([#78](../TECHNIQUES.md#78-text-out-of-a-photo-without-generative-fill)–[#85](../TECHNIQUES.md#85-letter-dots-as-graphics-and-white-that-isnt-lemon),
[#96](../TECHNIQUES.md#96-a-cover-that-doesnt-wrap)–[#98](../TECHNIQUES.md#98-no-provenance-manifest-in-delivered-media)).

**What's scrubbed and why:** no photographs, no file or roll names of the scans, no captions or
lyrics, nothing about the people in the pictures. The code was numpy, scipy, OpenCV and Pillow run
for each release; none of it is in the repository, because none of it generalised beyond its
photograph — the techniques say what it did. Numbers are **measured on the releases**.

## The rules

- **NEMIKHAM KE NABASHI** — the rose hanging by a thread: his phone photo of a rose on a string in
  front of a shop window, cleaned of the shop's neon without generative fill
  ([#78](../TECHNIQUES.md#78-text-out-of-a-photo-without-generative-fill)), as three covers (the photo,
  only the rose red, a two-ink riso) and a living-cover Canvas
  ([#79](../TECHNIQUES.md#79-the-living-cover)). His dusk-field clip became the reel; v1 — the clip
  letterboxed with grain — "can't see any magic or difference", so v2 printed the clip as a moving
  riso and made the cover photo alive. No captions and no Persian on the videos, at his request.
- **NATHANIEL** — one night, one hand: a fireworks frame in which every light drew the camera's
  tremor. Covers: the name written in light with the same tremor
  ([#80](../TECHNIQUES.md#80-light-painting-as-a-pure-function)), the paper negative, a radial Harris-
  shutter print; a Canvas of three frames of that night held on the tower, changing through colour
  ([#81](../TECHNIQUES.md#81-a-radial-harris-shutter-and-a-chromatic-dissolve)).
- **BEMON, ZOGH-E KHOB-E KOODAKI** — the pink scream: the photo is the silence, the scream is pink
  light getting into the picture from a gap ([#82](../TECHNIQUES.md#82-a-light-leak-as-scene-light)).
  The scan was lost; it was rebuilt from SoundCloud's original upload and a thumbnail
  ([#83](../TECHNIQUES.md#83-a-lost-photo-rebuilt-from-two-copies)).
- **SEKANS-E BA'D** — the changeover: an end-of-roll light leak as the light every sequence ends in,
  and a Canvas that is the last 8 s of a reel, forever ([#84](../TECHNIQUES.md#84-the-changeover)); a
  cover whose Persian title's two dots are the two cue marks
  ([#85](../TECHNIQUES.md#85-letter-dots-as-graphics-and-white-that-isnt-lemon)).

## Every release a Canvas

Twenty Canvases on 2026-10-31, each with a rule of its own (the swarm closing on the burning head,
the two plates under the lamp, the strip at the gate, the record turning at 33⅓), then four rebuilt
on 2026-11-21. Every one was checked the same way, the kit that is now
`src/kaleidophone/render/loop.py` ([#70](../TECHNIQUES.md#70-loop-qa),
[#71](../TECHNIQUES.md#71-closing-a-loop-the-footage-doesnt-close)):

- **576×1024**, not 608×1080 (76:135 — "the wrong ratio") and not 1080×1920 (over the 1080 px
  height Spotify asks for).
- **At most 7.96 s**: Spotify says a file even slightly off can fail.
- **No flash**: an old Canvas's film burn jumped 87/255 in mean brightness; its replacement, a
  window without the burn, 18.7.
- **The seam** against the file's own steps — and once, a flagged seam that was grain against the
  I-frame on a picture exactly periodic in the loop (frame 225 ≡ frame 0, difference 0.003).

## What went to the distributor, and came back

- A riso cover shifted with wrap-around ran a thin line of the opposite edge along every side:
  refused for "uneven borders" ([#96](../TECHNIQUES.md#96-a-cover-that-doesnt-wrap)).
- A cover with the Persian title above the English one: refused for "side-by-side translations"
  ([#97](../TECHNIQUES.md#97-one-script-on-the-artwork)). Rebuilt with one script; then the form
  refused its size — the 1500 px preview from the chat had been uploaded instead of the master.
- Covers and reels copied onto the Mac by a tool that writes a C2PA manifest into media: delivered
  media would read as "AI info" to platforms that read it, on pictures no model drew
  ([#98](../TECHNIQUES.md#98-no-provenance-manifest-in-delivered-media)). Media now crosses as
  non-media parts and is checked for manifest labels.

## What they contributed

[#78](../TECHNIQUES.md#78-text-out-of-a-photo-without-generative-fill)–[#85](../TECHNIQUES.md#85-letter-dots-as-graphics-and-white-that-isnt-lemon),
[#69](../TECHNIQUES.md#69-the-exact-droste-loop)–[#71](../TECHNIQUES.md#71-closing-a-loop-the-footage-doesnt-close),
[#96](../TECHNIQUES.md#96-a-cover-that-doesnt-wrap)–[#98](../TECHNIQUES.md#98-no-provenance-manifest-in-delivered-media);
`kaleidophone loop-check`; and the Canvas entry in the platform registry, corrected to what the
uploader takes.
