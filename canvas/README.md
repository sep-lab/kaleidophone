# kaleidophone · canvas

The canvas engine: music videos with no footage, written as code.

A **piece** is one self-contained HTML file (vanilla canvas 2D, fonts inlined,
no network) that does three things off its URL:

| Mode | Query | What it does |
|---|---|---|
| live | *(none)* | Click it: a procedural pad and beat at the song's tempo. Or drop the track on it: a Web Audio analyser drives it, endlessly. |
| render | `?render=1&w=1080&h=1920` | Deterministic. `window.__frame(p)` draws one frame from time + envelope; `tools/render.mjs` drives it and pipes the frames to ffmpeg — silent. |
| cover | `?cover=1&size=3000` | `window.__cover(name)` draws a still. |

One draw function serves all three, so one file gives you the live piece, the
film, the reel, the stories and the covers
([TECHNIQUES #19](../docs/TECHNIQUES.md#19-three-mode-piece)). Why a second engine
at all: [ADR-0007](../docs/decisions/0007-three-engines-one-contract.md).

A piece draws on a 2D canvas (`lib/live.js` is its stage), or it draws a whole
scene on the graphics chip, a [scene piece](#scene-pieces) (`lib/scene.js`). The
song pack, the tools, the gallery and the files that come out are the same.

**See them:** [the gallery](https://sep-lab.github.io/kaleidophone/) — every piece
rendered in CI from its *synthetic* twin, plus the live pieces themselves.

## The pieces

All by Sep The Concept, 2026. Each folder is the piece as it shipped (comments
and one live-mode fix aside, below) plus a driver and a synthetic song.

| Piece | Medium | Case study |
|---|---|---|
| [HAMECHI MANZOR DARE](pieces/hamechi-manzor-dare/) | live-reactive paranoia piece: sprite fire, a pressure-ring swarm, a mask state machine | [→](../docs/case-studies/hamechi-manzor-dare.md) |
| [( - )](pieces/minus/) | ink-on-paper Flash cartoon; she is never drawn, only the paper where she'd be | [→](../docs/case-studies/minus.md) |
| [SAME AS YOU](pieces/same-as-you/) | the sequel: one page torn in two mirrored half-worlds; rig v2, chromatography, vector droste | [→](../docs/case-studies/same-as-you.md) |
| [SHOULD I ?](pieces/should-i/) | the whole film through his camera's viewfinder: 36 frames on 36 snares, a 37th | [→](../docs/case-studies/should-i.md) |
| [SETAREH](pieces/setareh/) | each cut is one long exposure developing live: the sky turns a step on every snare, 32 to a turn, and a figure is kept as much as it stayed. Six covers in three formats: `node pieces/setareh/covers.mjs <built.html> <pack.json> <outdir>` | [→](../docs/case-studies/setareh.md) |
| [AUTUMN LEAF](pieces/autumn-leaf/) | (Project 5) one building at dusk: a man talking upstairs, a man at the piano downstairs with his eyes closed, and a street that dances only when nobody is looking -- a freeze game on his looks, two locks where it doesn't stop, the cigarette as the clock; 3D two-bone IK drawn in perspective, crowds blended like particles. The synthetic twin carries the choreography as a `schedule` (`tools/synth.mjs`) | [→](../docs/case-studies/autumn-leaf.md) |
| [EMROOZ](pieces/emrooz-pad/) | a scene: a wall calendar on which every page is today. Paper simulated once when the page opens and played back on the hits, an engraved head that comes out of the print and bursts into its own pigeons | [→](../docs/case-studies/s-ep.md) |
| [(NA)BOODAM](pieces/naboodam-salt/) | a scene: some 450,000 grains of salt on the skin of a frame drum; every hit is a figure of standing waves, and somebody is the place where there is no salt | [→](../docs/case-studies/s-ep.md) |
| [FARDA](pieces/farda-carpet/) | a scene: a carpet on its loom, every knot a loop of yarn; the man woven into it walks to the last row that has been tied, and one step further | [→](../docs/case-studies/s-ep.md) |
| [SHAYAD](pieces/shayad-dots/) | a scene: somebody is typing. A ray tracer for thousands of balls inside a chat window; three dots are the kick, the snare and the hat | [→](../docs/case-studies/s-ep.md) |
| [(NA)BASHAM](pieces/nabasham-bulbs/) | a scene: a real pendulum wave of light bulbs in an empty room, eighteen wires and seventeen bulbs | [→](../docs/case-studies/s-ep.md) |
| [PAKHSH](pieces/pakhsh-seeds/) | a scene that [listens](#a-piece-that-listens): a man whose head is a dandelion. Every hit of the song, or every word you say to it, takes seeds with it, the loudest takes them all, and as a pigeon they write the word in the sky. Any other word, in the light of any hour: `--flags '{"word": "…", "hour": 21}'` | [→](../docs/case-studies/s-ep.md) |
| [S(EP), the mix](pieces/sep-mix/) | the five scenes above, whole and untouched, in one page: four joins where one thing turns out to be another, then the five words. All play to one invented song at one tempo, on their score clocks | [→](../docs/case-studies/s-ep.md) |
| [template-scene](pieces/template-scene/) | **start here for a scene** (`lib/scene.js`): four balls, one for each beat of the bar, each in the air two and a half beats before the kick it lands on. A small ray tracer on the graphics chip; motion blur, smooth edges, depth of field and soft shadows out of one loop over the looks | — |
| [template-shader](pieces/template-shader/) | **start here for WebGL** (`lib/gl.js`): a raymarched night street in two passes from one GLSL source — the world writes colour and hit distance (MRT), the effects pass reads both (snow the houses hide, grain, the tone curve); motion blur as sub-frames; windows dark on the downbeat, lamps on the snare, the street curling up every two bars. Endings `droste` (the ray remapped through the levels before it marches) and `lightsout`. `"render": {"webgl": true}`: rendered on the GPU (`--browser gpu`, the default on a Mac), on SwiftShader in CI | — |
| [template-photo](pieces/template-photo/) | **start here for a photograph** (`lib/photo.js`): every picture is a print of one scan (`--photo scan.jpg`; without it, a synthetic negative), in darkroom versions made once at init. Three engines as the variant `engine`: `strip` (a roll of film through a gate, the claw on the beat), `melt` (pixel sorting as a pure function of time), `window` (a photographic droste into the light) | — |
| [template](pieces/template/) | **start here**: the lib in one 8-bar loop — title write-on, a chair built from the body, a planted walk, a droste; a bulb that pops on the snare, a nod on the kick and the droste's turn on the chord change, from the song's events. Variants: three endings from bar 7, `droste` (the default), `lamp` and `exit` (`--variant ending=lamp`; live, `?variant=ending:lamp`) | — |

## Quick start

Node 20+ and ffmpeg. From this folder:

```bash
npm ci                                        # exact versions: fonts are inlined byte-for-byte from these packages
npx playwright-core install chromium          # once (skip in the cloud sandbox: it has /opt/pw-browsers/chromium)
npm test                                      # lib + tools unit tests (no browser)

node tools/build.mjs --all                    # every piece -> dist/<piece>.html, baked with its synthetic twin
open dist/should-i.html                       # live mode: click, or drop a track on it

# a silent, deterministic render from a song pack (synthetic here), and what it was: out/say_heart.mp4.json
node tools/render.mjs same-as-you --song out/songs/same-as-you.songpack.json \
     --t0 62.255 --dur 10 --out out/say_heart.mp4
node tools/still.mjs minus --song out/songs/minus.songpack.json --t 30,90 --w 540    # QA stills (PNG), in out/stills/
node tools/still.mjs should-i --song out/songs/should-i.songpack.json --cover all      # every cover
node tools/render.mjs template --song out/songs/template.songpack.json --t0 12 --dur 4 \
     --endings ending --out out/tpl.mp4     # a body + one file per ending, joinable by stream copy (Variants, below)
node tools/film.mjs emrooz-pad --song out/songs/emrooz-pad.songpack.json --out out/emrooz.mp4   # a scene, drawn in parts
node tools/gallery.mjs --out ../site          # the whole gallery site, as CI builds it
node tools/render.mjs --help                  # every flag (still.mjs and build.mjs too)
```

`render.mjs` and `still.mjs` build the piece from its source with the `--song`
they are given before opening it (into `out/build/`, deleted when they finish);
`dist/` is for opening a piece in a browser. Flags take `--flag value` or
`--flag=value`, and each tool knows its own: a misspelled one (`--worker 2`)
stops the command with the list of valid flags instead of being ignored. A
request that can't be rendered — `--to` past the window, a size H.264 can't
encode, a key time off the frame grid — is refused in one line with exit status
2, before ffmpeg or Chromium start. A render works in a folder made for the run
next to its output (`<out stem>.parts-XXXXXX`, deleted when it ends) and deletes
nothing else; a failure exits 1 and leaves no work folder and no half-written
video behind. Stills go in `--out`, by default this folder's `out/stills/`, which
git ignores wherever the command is run from.

## The piece contract

```
pieces/<id>/
  piece.json       title, artist, medium, the grid, fonts, lib (and libVersion), cuts, keyframes, covers, gallery clip
  template.html    the page; /*__FONTS__*/ and /*__JS__*/ are filled by tools/build.mjs
  src/*.js         the piece, as plain script modules concatenated in name order
  driver.mjs       how the harness talks to it (only what differs from the default)
  synthetic.json   the synthetic twin of its song: tempo, downbeat, sections, rounded levels
```

What the page exposes in render mode:

| | |
|---|---|
| `window.__ready` | `true`, or a promise, once fonts are loaded |
| `window.__init(pack)` | optional: receive the whole song pack once |
| `window.__frame(p)` | draw one frame; `p = { t, bass, mid, high, air, rms, flux, bflux, hflux, cent, voc, …flags }` |
| `window.__cover(name, arg)` | draw a still (cover mode) |

`"fonts"` in `piece.json` lists what is inlined: `{"family", "weight", "file"}`, and `"style": "italic"` for an
italic cut, so two cuts of one family can live on one page.

The default driver samples the pack at `t` (linear, 100 Hz) and calls
`__frame`. A piece's `driver.mjs` overrides only what differs: SHOULD I ? takes
the whole pack through `__init` and draws `__frame(t, {cardT0})`; ( - ) turns
`--card` into its signature card; HAMECHI MANZOR DARE is the one **stateful**
piece (a seeded swarm, fire and masks that carry over), so its driver renders in
order from a 3 s warm-up, snaps `t0` to a beat and schedules the masks.

A pure function of time is the thing to aim for
([#30](../docs/TECHNIQUES.md#30-pure-function-of-time)): any window renders on its
own, workers split it freely, and a new master that keeps the grid is a
constants change.

### Events

A song pack's `events` are what the song *played*, as lists sorted by time:
`events.midi.<track>` = `[[t, velocity 0..1, duration, pitch], ...]` (a Session's MIDI
parts; a synthetic twin's drums, `midi.kick`, `.snare`, `.hat`, `.crash`),
`events.chords.<track>` = `[[t, 1, "Am"], ...]` (a synthetic twin plays a made-up progression
on its bar lines when its spec has `"chords"`: the template's droste turns on the change), and an older pack's onsets,
`events.<name>.<key>` = `[[t, s], ...]` (SHOULD I ?'s stutter). `core.js` reads any of them
by binary search, so a piece that reacts to a hit is still a pure function of time:

```js
const snare = evList(EV, 'midi.snare');      // [] when the song has none: never null
evPulse(snare, tq, 0, 0.1)                   // the hits as an envelope: velocity x attack/decay, the strongest recent one
evNth(snare, tq)                             // how many so far (SHOULD I ?'s frame counter); evLast: the index of the last
evSince(snare, tq)                           // seconds since the last (Infinity before the first)
evCount(snare, G.bt(3), G.bt(4))             // how many in bar 3: [t0, t1)
evChord(evList(EV, 'chords.keys'), tq)       // the chord sounding at tq, or null
envAt('stems.drums.rms', tq)                 // a stem's envelope reads like the master's
```

`EV` (`live.js`) holds the events in every mode: the pack's, from `window.__init` (render and
cover), and live the procedural fallback's own kicks, snares and hats, pushed into
`EV.events.midi.kick` / `.snare` / `.hat` as it schedules them — a piece that reacts to
`midi.kick` reacts when clicked, too. A dropped track has no MIDI: those lists stay empty, so
keep an envelope fallback (the template's lamp follows `env.hflux` then). Read them at the
drawing's time `tq`, like everything drawn on twos, and look a list up in `draw`: `__init`
replaces them.

### Scene pieces

A piece whose whole picture is made on the graphics chip — geometry, shadow maps, a ray tracer, several
looks per picture — has no use for a 2D stage. It lists `"lib": ["core", "scene"]` and its last module
ends in one call:

```js
scene({
  beat: 0.5,                                        // optional: seconds per beat on the piece's own clock
  async init({ canvas, song, dur, W, H, fps, samples, set, live }) { /* programs, textures, a simulation, once */ },
  frame(t, i, n, open) { /* draw the picture of loop time t: frame number i, from n looks */ },
});
```

```json
"lib": ["core", "scene"],
"scene": {"bar": 8, "bars": 8, "env": ["rms"], "calm": [[24, 28, 4]]},
"render": {"webgl": true, "fps": 30, "samples": 24, "workers": 3}
```

- **It is a loop**, `bars` whole bars of the song from bar line `bar`. `t` runs from 0 to `dur`, and the
  picture at `dur` is the picture at 0. `render.mjs` renders that window when it isn't told another.
- **The same `t`, the same picture**: no clock, no `Math.random` (`hashOf` and `rng` are there), nothing
  kept from the frame before. A piece needs no `driver.mjs`.
- **The hits are known ahead.** The build bakes the loop's part of the song pack into the page: `song.kick`,
  `.snare`, `.hat`, `.crash` as `[[time, strength], ...]` in loop time, `song.pulse(song.kick, t)`,
  `song.last(song.snare, t)`, `song.env('rms', t)` for the envelopes `env` lists. So a thing can start to
  fall before the hit it lands on; `song.loop('kick')` repeats the loop's hits before and after it, for what
  falls across the seam. A song without MIDI gets a stand-in: the strong peaks of its flux, on the grid. A
  track dropped on the page can't drive a scene, because its hits aren't known until they are heard.
- **`beat` is a score clock** ([#99](../docs/TECHNIQUES.md#99-a-score-clock)): write every cue on the grid of
  a round beat, and the stage stretches it onto the tempo of whatever song it is given.
- **`n` looks per picture** is the one quality dial (`"samples"`, `--samples`):
  [one loop](../docs/TECHNIQUES.md#100-one-loop-for-the-pixel-the-lens-the-lamp-and-the-shutter) over
  `sceneLook(k, n)` for the shutter, the pixel, the lens and the lamp. 1 to 4 for a draft or CI, 14 to 60
  in the films here.
- **`open`** is 1 except in the beats `calm` lists, where the shutter is open that many times as long, with
  as many more looks: [what to do](../docs/TECHNIQUES.md#102-a-longer-shutter-where-it-flickers) about a
  passage that flashes more than three times a second.

A cover of a scene is a picture of its film: `{"name": "helix", "beat": 19}`, beats into the loop.

**A scene made of scenes.** `"uses": ["emrooz-pad", ...]` puts other scene pieces into the page, whole, each
closed in a function of its own. `scenePart(id, bar, size)` opens one on a canvas of its own, to play from bar
`bar` of this loop on: it gets this song's hits at this song's tempo, and a conductor draws from its pictures.
That is how [`sep-mix`](pieces/sep-mix/src/90_main.js) joins five films
([#110](../docs/TECHNIQUES.md#110-the-last-picture-is-the-first)).

**The calls every scene needs**, once, are in [`lib/chip.js`](lib/chip.js): a program, a texture, a float target,
"draw this over the whole picture", "draw these many small things", a blur, noise that is the same on every chip.
[`lib/hairs.js`](lib/hairs.js) draws soft lines thinner than a pixel
([#111](../docs/TECHNIQUES.md#111-hairs-exactly-as-wide-as-they-are)), and [`lib/letters.js`](lib/letters.js) turns
any word, Persian or Latin, into points for things to gather in
([#113](../docs/TECHNIQUES.md#113-any-word-as-points)). List what a piece uses:
`"lib": ["core", "scene", "chip", "hairs", "letters"]`.

**On a Mac it renders on the GPU** (`--browser gpu`, the default there), and in CI and in the cloud on
Chromium's software WebGL, slowly, with few looks and small pictures; both draw the same picture
([thumbs](#frozen-pieces)). Everybody who renders on one machine stands in one line for the chip, three
pages at a time, and a picture whose chip was taken back is drawn again on a fresh page
([#104](../docs/TECHNIQUES.md#104-a-line-for-the-graphics-chip)): `KALEIDOPHONE_GPU_SLOTS`,
`KALEIDOPHONE_GPU_FIRST=1` to go first, both in [`tools/lib/gpu.mjs`](tools/lib/gpu.mjs).

**A long film, in parts.** `tools/film.mjs` takes `render.mjs`'s own flags and draws ten seconds at a time
into `<out stem>.parts/`. Stop it whenever you like, run it again and it goes on; `--redo 40-60` draws those
seconds again after a change and keeps the rest.

**Two openings.** A loop can be entered at any bar. `render.mjs` forces a keyframe at every bar line of a
scene, so `tools/doors.mjs` can measure each as an opening and write the film from there on without
encoding it again:

```bash
node tools/doors.mjs out/emrooz.mp4                                   # light, movement and change at every bar line
node tools/doors.mjs out/emrooz.mp4 --open 16 --out out/emrooz_b.mp4    # the same pictures, from beat 16
```

### A piece that listens

A scene in which every hit only *begins* something can be played by whoever is in front of it. List `"listen"` in
its lib and say so:

```js
scene({
  hears: true,
  async init({ song }) { story = tell(song.kick); },
  frame(t, i, n, open, ear) {
    const now = ear ? tell(ear.words) : story;      // [[time, strength], ...]: the song's hits, or what was said so far
    /* ... draw the picture of t ... */
    return ear ? t > now.over : false;              // true: the story is told, the ear forgets, it begins again
  },
});
```

On its live page a click still plays the loop. Held, it speaks for you, a word a quarter of a second, and after a
while a shout; with <kbd>M</kbd> the browser asks for the microphone, and then it is you. `ear.words` grows while you
speak, `ear.voice(t)` is how loud it was at `t` (0 to 1), `ear.shout` is the moment somebody shouted, or `Infinity`.
What counts as loud is learned from the room and from the voice
([#115](../docs/TECHNIQUES.md#115-loud-is-relative)). No sound is kept and the page makes no request: a piece
never touches the network, and this one doesn't either.

It is still a function of a time and a score, only the score is written live
([#114](../docs/TECHNIQUES.md#114-the-score-can-be-written-live)). So what somebody said once can be drawn again,
as big as a film: with `?render=1` such a piece has `__hear(t, i, n, ear)` beside `__frame`. PAKHSH is the example
([`src/90_main.js`](pieces/pakhsh-seeds/src/90_main.js), `heardStory`).

### The gallery entry

`piece.json`'s `"gallery"` is what [the gallery](https://sep-lab.github.io/kaleidophone/)
shows of the piece: a clip rendered from its synthetic twin by `tools/gallery.mjs`
(in CI; nothing it writes is committed), a poster and a cover.

| Key | Default | |
|---|---|---|
| `t0` | *(required)* | where the clip starts in the song, in seconds (a stateful piece snaps it to a beat) |
| `dur`, `fps` | 6, 12 | the clip's length (s) and frame rate |
| `poster` | 60 % of `dur` | seconds into the clip for the poster: the still shown for reduced motion, and the piece's tile in the link preview |
| `alt` | the title | what the clip shows, in words: its alt text on the page and in the README. Describe the picture — never a lyric or a name |
| `quality` | 70 | the WebP's `q` (0–100); lower it for a clip whose every pixel moves (fire, grain) |
| `order` | after the ordered ones, by folder | its place on the page (the works go in release order) |
| `listen` | — | an `https://` link to the song, shown as "listen" when set |
| `cover` | — | the `covers` variant shown next to the clip |
| `mode`, `card` | — | passed to `render.mjs` as `--mode` and `--card` |
| `samples` | 4 | a scene piece: looks per picture in the clip (CI draws it on software WebGL) |
| `role` | `piece` | `template` shows it under "Start a piece from this" instead of in the grid |
| `waits` | — | for what: the piece is built, tested and frozen like every other, but neither the page nor the README shows it before the song's own film is out. `--only <id>` renders it anyway, to look at |

The README's table of clips repeats each `alt`: change both together.

A finished piece looks the same every time, so the gallery draws only what is new or has changed and takes the rest over from
the site as it stands: `gallery/manifest.json` says what each piece's pictures were made from and their sha256. On your own
machine `--last <folder|url>` names the gallery to take over from; `--fresh` draws everything. Raise `DRAW` in
`tools/gallery.mjs` when a clip, a poster or a cover is to be made in another way.

## Song packs: real ones stay private

A song pack is the analysed song as JSON: 100 Hz envelopes, the beat grid, and
any events a piece reads (SHOULD I ?'s vocal onsets).

```bash
kaleidophone envelope "Song.wav" -o songpack.json      # the Python package makes real ones
node tools/synth.mjs should-i                          # a synthetic one, from pieces/should-i/synthetic.json
node tools/synth.mjs --twin songpack.json --sections 0,32.26,42.26 > synthetic.json   # a twin's spec from a real pack
node tools/synth.mjs --twin songpack.json --piece should-i                            # re-measure a piece's twin in place
```

A **real** pack is derived from an unreleased master, so it is private like the
audio: keep it next to the release, never in this repository. The repository
only holds **synthetic twins** — the real tempo, first downbeat and section
boundaries, and each section's level per envelope as `[mean, p95, max]` rounded
to 0.05, with every hit generated (SHOULD I ?'s also keeps the hand-placed vocal
and stutter windows it needs). A twin can also play a chord progression on its
bar lines — `"chords": {"track": "keys", "progression": ["Am", "F", "C", "G"],
"every": "bar"}` writes `events.chords.keys` — made up like its drums, never the
song's own harmony (the template's droste turns on it). Enough to run, test and show a piece — the
biggest hit still lands where it should — and nothing about the sound
([ADR-0007](../docs/decisions/0007-three-engines-one-contract.md)). CI refuses any
tracked pack that isn't marked `"synthetic": true`.

To re-render a real release, render with the real pack: `node tools/render.mjs
<piece> --song private/songpack.json …` builds its own copy of the piece with that
pack's events baked in, so it can never pick up a twin left in `dist/`.

### Private pieces: `KALEIDOPHONE_PIECES`

A piece joins this repository only once its song is out, with a synthetic twin,
a gallery entry and a scrubbed case study. Until then it is private, like its
song pack, and lives in a folder of pieces outside the checkout, laid out like
`canvas/pieces/` (`<id>/piece.json`, `src/`, `driver.mjs`). Point the tools at
that folder and they work on it unchanged:

```bash
export KALEIDOPHONE_PIECES=/path/to/private/pieces     # a folder of pieces, outside the repository
node tools/build.mjs my-piece --song /path/to/private/songpack.json --out /path/to/private/my-piece.html
node tools/render.mjs my-piece --song /path/to/private/songpack.json --out /path/to/private/film.mp4
node tools/still.mjs my-piece --song /path/to/private/songpack.json --t 12 --out /path/to/private/stills
```

- **What it swaps:** where pieces are listed and loaded from. Every tool
  (`build`, `render`, `still`, `synth`, `gallery`) sees only that folder, so
  `build.mjs --all` builds the private pieces and none of the public ones.
- **What it keeps:** the lib, the fonts and the tools are this checkout's, so a
  private piece builds with exactly the code a public one does, and it lands
  later as a copy of the folder, not a port.
- **Where output goes:** without `--out`, a build lands in `canvas/dist/`,
  stills in `canvas/out/stills/` and a render in the folder you ran it from;
  the render tools' working builds always go to `canvas/out/build/`. Git
  ignores all of them, but they are inside the checkout, so pass `--out` and
  keep a private build next to its song.
- Unset it (or open a new shell) before working on the repository's own
  pieces. The tests use the same variable for throwaway fixture pieces
  (`canvas/test/render.test.mjs`).

The deny-list check ([CONTRIBUTING.md](../CONTRIBUTING.md#the-deny-list)) is
the backstop for a private name that does reach a commit.

## From render to release

Render the film once, silent, with keyframes forced at every cut you plan
([#41](../docs/TECHNIQUES.md#41-forced-keyframes)), then cut and mux where the WAV
lives:

```bash
node tools/render.mjs same-as-you --song private/songpack.json --t0 0 --dur 138.5 \
     --key-times 0,26.25,42.25,56.25,72.25,80.25,96.25 --out full_silent.mp4
kaleidophone deliver delivery.yaml          # stream-copied cuts, audio muxed, AAC true-peak guard, a report
kaleidophone deliver delivery.yaml --dry-run > mux.sh    # or: the same thing as a script for another machine
```

The render bakes the real pack's events into its own build of the piece, so it
can't pick up the synthetic twin that `build --all` and the gallery leave in
`dist/`; `--html file.html` renders a given file instead. `--key-times` takes
the cut points in song seconds — here the starts and ends of SAME AS YOU's
`cuts`, the same frames as `--keys 0,630,1014,1350,1734,1926,2310`. Each must
sit on the render's frame grid. The `-force_key_frames` list that `kaleidophone
deliver` prints is on the silent file's own clock: song time for a render from
`--t0 0`; for a window, add its `t0`.

Next to every render, `<out>.json` records what it is: the piece, `t0` as asked
and as snapped, `silent_start` (the song time of the file's first frame — the
delivery sheet's `silent_start`), frame rates and counts, every forced keyframe
as a frame and in seconds, size, workers, and the versions of the tool,
Chromium and ffmpeg. It names the song pack by file name only, never a path,
and says whether it was a synthetic twin.

A long render can be split or resumed by frame range: `--from N --to M` renders
frames [N, M) of the window, and the sidecar's `silent_start` is then the song
time of frame N. A stateful piece first replays every frame before N from its
warm-up, so a resumed window matches the whole one (measured on HAMECHI MANZOR
DARE, 1 s at 30 fps resumed at frame 15: 15 of 15 frames PNG-identical).

The delivery sheet format is in [docs/CONFIG-SCHEMA.md](../docs/CONFIG-SCHEMA.md).
A new master for an existing film: `kaleidophone master-check old.wav new.wav`
first — it says re-mux, offset (with the `silent_start` to use), re-render these bars, or new grid
([#49](../docs/TECHNIQUES.md#49-master-drop-in-check)).

### Variants

A piece that can end (or look) more than one way declares each choice as an axis in `piece.json`:

```json
"variants": {"ending": {"at": 14.0, "options": ["droste", "lamp", "exit"], "default": "droste", "note": "..."}}
```

`at` is the song time where the options start to differ (0 for an axis that changes the whole
piece); axis and option names are slugs, because they name files; `default` is one of the options.
`build.mjs` refuses a block the tools couldn't use, in one line naming the piece and the axis. The
page gets the choice on every frame as `p.variant = {ending: "lamp"}`, every axis in it (the
default where none was asked for); live mode reads `?variant=ending:lamp`. Before `at`, every
option must draw exactly the same frames: that is what lets one body serve every ending. (A driver
with its own `draw()` must pass `p.variant` on; the harness adds it after `frame()`.)

**Render one option** with `--variant axis=option` (repeat it, or comma-separate, for several axes;
an axis not given is its default). `still.mjs` takes it too, and puts it in the file name
(`template.ending-lamp_15.000.png`). The sidecar records the choice as `variant`. A piece without
`variants` refuses the flag, and an unknown axis or option is refused with the valid ones (exit 2).

**Render every ending at once** with `--endings <axis>`: the window's body once, with the default,
and one file per option from the join on, all with one encoder setting:

```bash
node tools/render.mjs template --song private/songpack.json --t0 0 --dur 16 --endings ending --out out/tpl.mp4
#   out/tpl.body.mp4            frames 0-335 (0-14 s): the body every ending shares
#   out/tpl.ending-droste.mp4   frames 336-383, one file per option, each starting on a keyframe
#   out/tpl.ending-lamp.mp4
#   out/tpl.ending-exit.mp4
#   out/tpl.variants.json       the manifest: the files, their frames, the join, the stream they share
```

The join is the first frame at or after `at`; the window must start before it and end after it.
`--keys` / `--key-times` are forced in whichever file they fall in, on its own clock; `--png-frames`
saves each file's own; every file gets its sidecar (`part`: body or ending). A stateful piece
renders every file from its warm-up, so an ending continues the body's state exactly. Nothing is
moved into place until the whole set checks out (with ffprobe, which comes with ffmpeg): every
option draws the frame before the join as the default does (a piece whose option starts early is
refused before anything renders, naming the frame), every file has the frames planned and starts
on a keyframe, all of them share one stream (codec, profile, level, pixel format, size, frame rate,
time base, SAR and the SPS/PPS), and body + each ending, joined by the concat demuxer, run one frame
apart with no gap. The manifest goes in last, and a set rendered again loses its old one before
anything renders: whatever a failed run leaves, no manifest sits beside parts that aren't its own.

A render of a piece with `variants` restarts its encoder at every join inside its window, so the
whole window rendered once is the same encodes as body + default ending. With the same flags
(`--workers` included) the two decode to identical frames: measured on the template, 16 s at 24 fps,
384 of 384 decoded frames, and CI checks it on every push.

**Delivery** joins them: a cut whose `endings:` names the manifest gets one file per ending,
`<out stem>.<option>.mp4`, the body and that ending stream-copied together (`-c copy`, no second
encode) and muxed from the manifest's `t0` (its `silent_start`) like any render. Next to them,
`<out stem>.endings.jpg` is the contact sheet: one row per ending, the last body frame and then six
frames of the ending, its first and last included, with a red mark at the join.

## Start a new piece

```bash
cp -r pieces/template pieces/my-piece      # rename it in piece.json and template.html, and set TITLE in src/main.js
node tools/synth.mjs my-piece && node tools/build.mjs my-piece --song out/songs/my-piece.songpack.json
node tools/still.mjs my-piece --song out/songs/my-piece.songpack.json --t 1,4,9 --qa   # into out/stills/
```

For a scene, start from `template-scene` instead.

`piece.json` `"lib"` lists the reusable modules to inline ahead of your own, in order:

| Module | What it gives you |
|---|---|
| `core.js` | math and easing, keyframes (`kf`), deterministic hashes and noise, the grid (`makeGrid`: bars, beats, backbeats, on twos), the envelope sampler (`envAt`, stems too), the song's events (`evList`, `evLast`, `evNth`, `evCount`, `evSince`, `evPulse`, `evChord`: [Events](#events)), sprites and grain tiles, `strokeScale` |
| `live.js` | the stage (a 1080×1920 virtual frame) and `boot()`: the three modes; the live analyser, scaled per band from a pre-scan of the dropped track and delayed by the output latency so picture and sound agree; `voc` measured the way a song pack measures it; the procedural fallback (a just-tuned pad, half-time below 90 BPM); `EV`, the song's events in every mode (live, the fallback's own beat); variants: `boot({ variants })` checks what it is asked for and hands `draw` `flags.variant` (render: `p.variant`, an unknown option stops the render; live: `?variant=axis:option`, an unknown one warns and plays the default); `coverCrop`; the 9:16 safe frame drawn with `?qa=1` (`SAFE_FRAME`, x 65–940, y 269–1248: what Reels, TikTok and Shorts all leave clear, from their margins in `SAFE_MARGINS` — [docs/PLATFORMS.md](../docs/PLATFORMS.md)) |
| `ink.js` | the Flash look: boil on twos, the envelope held on twos (`heldEnv`), stroke-by-stroke draw-on (and erase), a sketchier hand, dry runs, the contact log for `?qa=1`, a hand-lettered alphabet with per-glyph widths and `wordFit` (a title fitted to the frame, one line or two), `glow` |
| `rig.js` | rig v2: two-bone IK, seated bodies built from the floor up, chairs built from the body, planted-feet walks |
| `recursion.js` | vector droste and vector kaleidoscope: recursion by redrawing, crisp at any depth |
| `viewfinder.js` | the viewfinder compositor: split-image focusing, microprism, meter, counter, mirror slap |
| `gl.js` | the shader engine: an offscreen WebGL2 canvas blitted onto the stage; programs with `#define`s (one source, two passes), MRT targets, sub-frame motion blur (`glAccumulate`), the droste before the march (`GLSL_DROSTE`), `glLookAt` with up hints, `glSpline`, GPU-stable hashes and SDFs (`GLSL_LIB`). Needs `"render": {"webgl": true}` |
| `photo.js` | one photograph as the material: the scan baked by `--photo` (a synthetic negative without it), its light measured once, crops about it, darkroom versions as LUTs made once at init (`photoPrint`), `photoVersion`, song-relative heat. `boot({ ready: PHX.ready })` |
| `scene.js` | the other stage, in `live.js`'s place: [scene pieces](#scene-pieces). The loop and its song (`song`: hits, beats, pulses, envelopes in loop time), the score clock, `sceneLook` (the points of n looks), the shutter, `hashOf` / `rng`, four easings, and the live page: click it and the loop plays, with the song pack's drums made by a small synthesiser and as many looks as the machine draws in time |

Everything else a piece can borrow is in the shipped pieces, indexed by technique in
[docs/TECHNIQUES.md](../docs/TECHNIQUES.md). A piece that ships built on the lib pins the version it
shipped with ([the lib pin](#the-lib-pin)); the template doesn't, and grows with the lib.

### Reserved names

A built piece is one `<script>`: the lib files it lists and its own modules
share one scope, so the lib's top-level names are reserved. Declare one again
(`const seed = 42;` in a copy of the template) and Chromium refuses the whole
script; give a function or `var` a lib function's name and it silently replaces
the lib's, for the lib's own callers too. `tools/build.mjs` compiles the
assembled script and refuses both, naming your file and line and the lib file
that owns the name. It also holds `"lib"` to its load order, each file after
what it needs (core → live → ink → rig → recursion → viewfinder; `scene`, `chip`, `letters` and `listen` need only core, `hairs` needs `chip`): listed as
`["ink", "core"]`, the lib would die on load with "Cannot access 'TAU' before
initialization". The names, as `node tools/build.mjs --reserved` prints them
(`npm test` fails when this list falls behind the lib):

<!-- reserved names: generated by `node tools/build.mjs --reserved`; npm test checks this block -->
```text
234 top-level names in canvas/lib, by file (a piece that lists the file in "lib" must not declare them):
core.js (45): TAU rad clamp lerp invLerp remap fract ease easeIn easeOut easeInOut step smooth pulse kf hsh hash HS hash2 vnoise fbm mulberry32 makeGrid ENV envInit envAt envAvg evList evBisect evLast evNth evCount evSince evChord evPulse mkCanvas rrectPath curvePath rgba strokeScale SPR glowSprite drawSprite noiseTile overlayTile
live.js (38): Q MODE QA cv ctx MAINCTX withCtx W H S PXW PXH setSize base coverCrop ENV_KEYS envFrom EV variantParse variantResolve SAFE_MARGINS SAFE_FRAME drawSafeFrame afterDraw boot LIVE_FPS LIVE_FFT LIVE_SMOOTH LIVE_GAIN_KEYS LIVE_VOC liveMeasure liveVocPower liveVocContrast livePercentile LIVE_FFT_TABLES liveFFT livePrescan liveMode
ink.js (49): C seed amp ji J boilFrame heldEnv LW DRAWON revealU noDraw drawOn SKETCH DRY measure ink jit trace stroke poly circPts circ ellPts ell rectPts rect rrPts rrect flat arcPts capsulePts glow withAlpha INK_GRAINS paperGrain CONTACTS contact drawContacts contactReport E_ GLYPH GLYPH_TRACK GLYPH_SPACE GLYPH_NONE glyphSpan GLYPH_MISSING word wordW wordFit
rig.js (15): RG ik hairFrontCap hairBack face headSide hand figure item seated seatedLegs chairFor tableSide standPelvisY walkLegs
recursion.js (3): drosteRedraw KALEIDO_BUF kaleidoRedraw
viewfinder.js (8): VFCFG VFL vfLayers shootScene vfRectPath composeVF vfInfo vfTitle
gl.js (15): GLX glStage GL_VS glProgram glTarget glUniforms glDraw glShutter glAccumulate glBlit glV glLookAt glSpline GLSL_LIB GLSL_DROSTE
photo.js (13): PHX photoSynthetic photoLight photoCrop photoLightIn PHOTO_VERSIONS PHOTO_CURVE photoLut photoPrint photoVersion PHOTO_HEAT photoHeatInit photoHeat
scene.js (15): outBack outCubic inOut outExpo hashOf rng sceneLook sceneSong sceneFind sceneShutter sceneOpen scenePart scene scenePlay sceneDrums
chip.js (21): gl chipOpen CHIP_WHOLE chipProgram chipSet chipTarget chipMips chipPicture chipFloats chipFree chipUse chipNothing chipCorners chipDraw chipClear chipAdd chipRows CHIP_BLUR chipSoft chipBlur CHIP_NOISE
hairs.js (4): HAIR_FRAGMENT HAIR_CORNER HAIR_LINES HAIR_OVER
letters.js (5): letterLayout letterRtl throwDarts dartSpacing letterPoints
listen.js (3): Ear fingerVoice openMicrophone
```

## Verified against what shipped

The ports were checked two ways (measured 2026-09-29, Chromium 141):

- **The code.** Built from this folder before the fix below, SAME AS YOU was
  byte-identical to the HTML that shipped, and HAMECHI MANZOR DARE text-identical
  apart from comments. ( - ) was too, apart from comments and one fix (its paper
  grain is now seeded, below). SHOULD I ? had identifiers and comments scrubbed;
  20 of 20 test frames and 8 of 8 covers render PNG-identical to the shipped
  build. Every build now also opens with a credit comment per inlined font.
- **One live-mode fix, render mode untouched.** Clicked without a track, ( - ) and
  SAME AS YOU played one kick and then only the drone, and ( - ), SAME AS YOU and
  SHOULD I ? kept their fallback pad droning under a dropped track. The fix
  touches only live-mode code (11, 13 and 5 changed lines). Rendered before and
  after, 29 of 29 frames and covers across the three pieces are PNG-identical,
  and all 29 differ from one another, so the check isn't trivial. HAMECHI MANZOR
  DARE didn't have either bug and is unchanged.
- **The drivers.** Against frames decoded from the delivered films (H.264, so
  never bit-exact): ( - ) 37.4 / 42.2 / 44.0 dB PSNR at three timestamps (the
  adjacent drawing scores 21.1 dB), SAME AS YOU 38.5 dB (adjacent frame 24.5 dB),
  SHOULD I ? 37.0 dB.
- **SETAREH** (measured 2026-10-07, Chromium 141). Built from its own source
  with the real events pack and the pinned fonts, the page was byte-identical to
  the one that shipped (188,124 bytes). The copy here differs from it in 14
  comment lines, and the code before any `//` on each is identical; 12 of 12 test
  frames and 6 of 6 square covers render PNG-identical to the unscrubbed build.
  Against frames decoded from the delivered films: 35.2–44.8 dB PSNR over 12
  frames, and 38.2–47.9 dB for all 18 covers against the delivered JPEGs. The
  shutter curtain's two frames pin the alignment: 44.8 and 38.2 dB against their
  own delivered frames, 13–21 dB against their neighbours. One known flaw, left in
  because the piece is frozen: a glow sprite's cache key is used for two colours,
  so a frame's pole-star and moon halos can differ by up to 2 of 255 depending on
  what the page drew first
  ([case study](../docs/case-studies/setareh.md#what-went-wrong)).
- **Not reproduced:** HAMECHI MANZOR DARE's released reel. The piece is stateful
  and seeded, and the one-off harness that rendered the release wasn't kept; the
  driver here is the generalised harness written right after it. It renders the
  same piece — same mask at frame 60 (28.3 dB) — but by frame 450 the mask
  schedule has diverged.
- ( - )'s paper grain used `Math.random()`, so no two renders matched; it is now
  seeded. Everything else was already deterministic.
- Deterministic on one machine is not the same across machines: HAMECHI MANZOR
  DARE draws its credit line in the system `ui-monospace` font, not an inlined
  one, and switching that font from DejaVu Sans Mono to Liberation Mono changed
  454 pixels of a 1080×1920 frame, all in that line
  ([case study](../docs/case-studies/hamechi-manzor-dare.md#the-port-in-this-repository)).

## Frozen pieces

Every piece but the templates is frozen. A released piece's page is a published contract (the artist
site vendors each one by sha256), so CI holds each frozen piece to two things on every push, in the
`frozen` job:

- **Its bytes.** `test/contract.test.mjs` builds the piece from its synthetic twin, titles it
  "TITLE — artist" as the gallery and the release zip do (`build.mjs` `retitle`), and asserts the page's
  size and sha256 equal its release's: for the pieces released in 0.4.0, `kaleidophone-pieces-0.4.0.zip`
  on the v0.4.0 GitHub release. It also pins each twin (its `synthetic.json`, and the pack `synth.mjs`
  makes from it) and the pinned lib (below). Every piece in `pieces/` is frozen there or is a template
  (`"gallery": {"role": "template"}`).
- **Its pixels.** `tools/golden.mjs` renders 6 frames and 2 covers of each frozen page from its twin, at
  the piece's own render size, with `still.mjs`, and compares the sha256 of their decoded RGBA pixels (not
  of the PNGs: an encoder may change where the pixels don't) with `test/golden/<piece>.sha256`.

  A scene piece can't be held to exact pixels, since no two graphics chips round alike: its stills (270x480, two
  looks) are kept as [thumbs](../docs/TECHNIQUES.md#105-thumbs-where-a-hash-cant-hold), 9 x 16 cells of mean
  colour in `test/golden/<piece>.thumbs`, and compared within one level of sixteen, on any machine. Recorded on
  software WebGL and checked on an M1 Pro's GPU, 48 of 48 stills matched, at most 0.08 of a level off on
  average (measured 2026-12-29).

```bash
node tools/golden.mjs --check                  # every frozen piece: its page's sha256, then its frames where they can match
node tools/golden.mjs --check minus --strict   # what CI runs: frames recorded on another environment fail instead of being skipped
```

Exact pixels only repeat on one environment: Chromium's software rasteriser differs between Linux and
macOS, and HAMECHI MANZOR DARE's credit line falls back on the system `monospace` font (below). So the
golden frames are recorded and checked on CI only, on one environment: `ubuntu-24.04`, the Chromium that
`package-lock.json`'s playwright-core pins, and the fallback font pinned
(`.github/actions/canvas-env`). Each file names the environment it was recorded on; anywhere else,
`--check` checks the pages and says it skipped the frames. A failed check leaves the stills it drew in
`out/golden/<piece>/` (CI uploads them as `golden-stills`).

The rasteriser also picks code paths by CPU, and GitHub's runners aren't all one CPU. Measured on CI:
SAME AS YOU's stills came out 1–2 levels apart in 17 to 532 pixels each between an Intel Xeon 6973P-C
runner and AMD EPYC 7763 and 9V74 ones (which agreed with each other). So `golden.mjs` draws every still
on Skia's baseline code path (`--disable-skia-runtime-opts`, the switch Chromium's own pixel tests use,
passed to `still.mjs` through `KALEIDOPHONE_CHROMIUM_ARGS`). With it, six recordings on AMD EPYC 7763
(AVX2), AMD EPYC 9V45 and Intel Xeon Platinum 8573C (both AVX-512) gave the same 32 hashes. A failed
check names the CPU it ran on.

**When the pixels have to change** (a new runner image, a Chromium bump, a measured fix to a frozen
piece), re-record them on that environment: Actions → CI → Run workflow on the branch, with
*golden_update* ticked, or

```bash
gh workflow run ci.yml --ref my-branch -f golden_update=true
```

The golden-update job re-records every frozen piece and uploads `test/golden/` as the `golden-frames`
artifact. Copy it over `canvas/test/golden/`, read the diff, and commit it with a line in the PR saying
why the pixels moved. A newly frozen piece lands the same way: its page's sha256 in
`test/contract.test.mjs` (the marked spot), then its golden frames from the job. A scene piece's thumbs need no
job: `node tools/golden.mjs --update <piece>` writes them on any machine.

Measured on a Mac (macOS, Chromium 149's headless shell: not the CI environment, so a check of the
mechanism, not of the CI hashes): recorded twice, 32 of 32 stills matched. A single extra pixel drawn
after every frame of ( - ) turned 6 of 6 frames red; its 2 covers, drawn by another path, stayed green.
Moving one of its figures 1 px in its source failed `contract.test.mjs` (49,012 B against the release's
49,008) and `--check`, before a frame was drawn.

### The lib pin

`"libVersion": "0.4.0"` in `piece.json` builds the piece's `"lib"` from `lib/versions/0.4.0/`, byte
copies of `core.js` and `live.js` as v0.4.0 had them, instead of `lib/` as it is now. A piece that
shipped built on the lib pins the version it shipped with, so lib work can't move its bytes; the page
still says `// ---- lib/core.js`, so a pinned build is byte for byte the one its release made. A version
folder is written once and never edited (`contract.test.mjs` holds each file's sha256). `build.mjs`
refuses a version that isn't there, a lib file the version doesn't have, and a `libVersion` without a
`"lib"`. The pieces released in 0.4.0 carry their own code and list no lib.

### Workers and ffmpeg

`render.mjs` draws with `"render": {"workers": n}` browser pages, pinned in `piece.json` (2 without
one; `--workers` overrides it for a run). The count is never taken from the machine's cores or load:
each worker's part is its own encode, so a lossy render depends on it. The sidecar's `workers_setting`
says which count was asked for and where it came from. AUTUMN LEAF pins 6, what its release was
rendered with (cited, [its case study](../docs/case-studies/autumn-leaf.md)); the others pin the old
default, and no knee has been measured yet.

The frames are encoded by `KALEIDOPHONE_FFMPEG` if it is set, else the first `ffmpeg` on PATH. On a
Mac where that one is x86_64-only and a native arm64 one is further down PATH, the native one is used.
The sidecar records it: `tools.ffmpeg`, `ffmpeg_path`, `ffmpeg_arch` (and `node_arch`). `ffprobe` is
still PATH's.

The sink decodes the captures with `-idct simple`, so a lossless render's frames match on the Intel and
the native build (measured, [docs/BENCHMARKS.md](../docs/BENCHMARKS.md#the-canvas-sink)). A lossy
encode still differs between ffmpeg builds: don't mix them within one release.

### Worker identity

What a render captures doesn't depend on `--workers`: `test/workers.test.mjs` renders 2 s of each
stateless piece losslessly (`--crf 0`, x264's High 4:4:4 Predictive) with 2, 4 and 8 workers and compares the decoded frames' framemd5, which for a lossless encode are the captures themselves. CI runs it
(`KP_BROWSER_TESTS=1`); `npm test` skips it. Never compare MP4 bytes, or the frames of a lossy encode,
across worker counts or machines: each worker's part is its own encode. Measured on a Mac, 2 s at 12 fps,
2 against 4 workers: at `--crf 28`, 24 of 24 of ( - )'s decoded frames differ; at `--crf 0`, 24 of 24 match,
for every stateless piece.

A scene piece is rendered for half a second by 1 and by 3 workers, and compared as pictures: software WebGL isn't
exact from one run to the next (measured with Chromium 141, EMROOZ rendered eight times: 1 of 48 pictures differed,
in a few pixels, by at most 3 of 255).

## Gotchas that cost time

- In the cloud sandbox Chromium is preinstalled at `/opt/pw-browsers/chromium` —
  the tools find it; never run `playwright install` there. Elsewhere, set
  `KALEIDOPHONE_CHROMIUM` or install Playwright's once.
- JPEG capture (`toDataURL('image/jpeg', 0.92)`) is 1.7–3.8× faster than PNG
  across the five pieces at 1080×1920 (measured over two runs, Chromium 141);
  the harness uses it for video and PNG only for stills.
- A file name with `?` or `#` in it must be opened through `pathToFileURL()`, or
  the `?` starts the query string (the tools do; `npm test` checks `?`, `#`,
  spaces and quotes).
- A page error fails the run: an uncaught exception, a failed request, or any
  request that isn't `file:`, `data:` or `blob:` (those are blocked as well)
  stops the render with exit status 1 and the error. A script Chromium refuses to
  parse used to show up as a 30 s timeout. `--allow-page-errors` renders anyway.
- Stateful pieces render in one worker, and every window, a resumed one too,
  replays its history from the warm-up first; `still.mjs` gives each time its
  own fresh page, so `--t 60,70` and `--t 70` agree. Mux the audio at the
  **snapped** `t0` the harness prints (the sidecar's `silent_start`).
- Before 0 s and after the song pack's last frame, the default driver holds the
  first and last envelope values. It used to carry the edge slope on, so a frame
  past the end could read values far outside 0–1.
- Multiply every line width and font size by `strokeScale()` or a 3000 px cover
  goes hairline.
