# Case study: AUTUMN LEAF

**AUTUMN LEAF** · Project 5 (Sep The Concept with a friend on piano and synth) · October 2026 ·
4:46 · canvas 2D, no source footage

The fifteenth release in the series and the seventh canvas piece, built in two days on this
repository's v0.4.0 lib. A spoken-word track: his voice over a friend's piano. The brief was a
picture, not a plan — a man talking into a microphone, an ashtray with one cigarette still burning,
autumn leaves dancing outside the window, people on a crossing, and on the floor below another man
at a piano; two lonely people talking in their own way while the world dances along. Its source is
at `canvas/pieces/autumn-leaf/`.

What it proves for the framework: a piece can be choreographed to a *schedule* — when he looks out,
when the two parts lock — as data the twin carries ([#64](../TECHNIQUES.md#64-the-freeze-game)), and
still be a pure function of time. And it found the colour bug every Mac render had had since FFmpeg
7.1 ([#63](../TECHNIQUES.md#63-colour-tagged-render)), now fixed in the tools.

**What's scrubbed and why:** no words of the track (the take was transcribed only to time the
looks; the transcript never left the release folder), no name or handle of the piano player, no
description of the real people the two figures were drawn after. Two comments in the source named
the real city the building and the gulls were drawn from; the copy here says "a city". No audio,
stems or real song pack: the repository's copy runs on a synthetic twin whose schedule is the
piece's choreography as timing windows (the looks, the two locks, the peek, the final note), with
the piano's attacks generated, not the song's. Numbers are **measured on the release** unless
marked.

## The rule: nobody's looking

The world dances only when nobody is looking.

- Leaves fly in formations (a halo, a ring, a wave, a spiral, a figure of eight, an eight-point
  star, a storm), the trees sway in time, the gulls loop, the people on the crossing dance in step.
- When he looks out — eleven times while he talks, once before — it snaps to ordinary: leaves fall,
  people walk, gulls glide. It carries on from wherever the dance left things, so each time the
  world is somewhere it couldn't have got to. When he looks away it rushes back (0.9 s).
- The piano player plays with his eyes closed, so the world dances for him.
- **The locks.** Twice their parts lock — the song's one long shared pause, and its tightest
  on-grid run of piano attacks. Both look at once, and the world doesn't stop.
- **The clock.** He lights a cigarette in the first seconds and leaves it on the ashtray; it burns
  down through the song and its ash breaks off on the last note. The ashtray holds fourteen butts,
  one per earlier release.
- **The last look** freezes the street mid-dance — leaves hang, people stop mid-step, gulls stop
  mid-wingbeat — and one red leaf flies on, past the piano window and up to the ashtray.

## How it was built

Eleven modules on `core`, `live`, `ink` and `rig`: the rule and its schedule, a shift-lens pinhole
camera with billboards, the evening's palette (golden hour to night), the facade with its openings
clipped to their own holes, both rooms (arms by 3D two-bone IK drawn in perspective:
[#66](../TECHNIQUES.md#66-two-bone-ik-in-3d-drawn-in-perspective)), the street, 150 leaf dancers, the
troupe and a dog ([#67](../TECHNIQUES.md#67-formations-blended-like-particles)), the gulls, named
camera set-ups per shape, and the frame.

- **The schedule** came from the take: 16 look windows, 2 locks, the peek, the final note, 65
  speech segments, the piano's attacks. The musician seat found half of the attacks under the
  voice were his consonants bleeding into the instrumental estimate and removed 157 of 357
  ([#68](../TECHNIQUES.md#68-gate-an-instruments-onsets-against-the-dry-take)).
- **Drawn on twos**, the music is read a drawing ahead
  ([#65](../TECHNIQUES.md#65-the-music-a-drawing-ahead)): reactions had landed 0–83 ms late.
- **Deterministic:** frames drawn in two orders on fresh pages matched bit for bit (17 frames,
  including a card, a cover and 16:9).
- **Render:** 35–38 fps at 1080×1920 with six workers on the artist's Mac, against ~7 fps on the
  cloud's two cores; everything (films, cards, covers) in about ten minutes.

## Delivery

Four videos — the full film in 9:16 and in 16:9 (its own framing, not a crop), a 59.75 s reel and
a 59.0 s story — and four covers in five formats each, through `kaleidophone deliver` with one gain
for every file (−1.5 dB, the true-peak guard). Every file's audio is 0 samples off the master. The
reel opens in a near-silent gap of the take, 0.45 s before his next line, and its fade ends 0.1 s
before the next chord.

## What went wrong

The four review seats (musician, art director, engineer, UI/UX) found, among others:

- Mac renders were full-range BT.601 with Chromium's ICC profile in the MP4 while the sidecar said
  `yuv420p` — the release rendered with a patched copy of the tools; the fix is now
  `canvas/tools/lib/common.mjs` ([#63](../TECHNIQUES.md#63-colour-tagged-render)).
- Arms scaled in 2D stretched like rubber toward the lens (now 3D IK); walkers and the dog passed
  through each other; dancers teleported between figures; the last look didn't freeze the world.
- A negative-time grain index crashed the first frame of a window that opens before 0 s.
- His mouth closed to 40 % while he looked out mid-sentence (now 15 %); the ash break wasn't visible
  on the note.

## The port in this repository

`canvas/pieces/autumn-leaf/` is the release's source as it shipped, but for the two comments
scrubbed. It pins `"libVersion": "0.4.0"`: the lib it shipped with was v0.4.0's `core`, `live`,
`ink` and `rig`, byte for byte, so `canvas/lib/versions/0.4.0/` gained v0.4.0's own `ink.js` and
`rig.js` (from the tag). The contract test holds its page — built from the twin — to its size and
sha256, and CI holds six frames and two covers to their pixels.

The twin (`synthetic.json`) carries the levels of eleven sections measured with
`tools/synth.mjs --twin`, six coarse stretches of voice (the speech merged over gaps under 1.5 s), a
generated piano, and the choreography as a `schedule` — new in `synth.mjs` for this piece: hand-
written timing windows copied into `events.al` as they are. Without it the gallery clip would show
no looks, no locks and no freeze.

## What it contributed

[#63](../TECHNIQUES.md#63-colour-tagged-render)–[#68](../TECHNIQUES.md#68-gate-an-instruments-onsets-against-the-dry-take):
the colour-tagged render, the freeze game, the music a drawing ahead, two-bone IK in 3D drawn in
perspective, formations blended like particles, and gating an instrument's onsets against the dry
take. And `synth.mjs`'s `schedule`, so a twin can carry a piece's choreography.
