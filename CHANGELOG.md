# Changelog

All notable changes to this project are documented here. Format loosely
follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Changed

- **The gallery draws only what is new or has changed.** Everything else is taken over from the published site, checked by
  its sha256 (`canvas/tools/lib/last.mjs`; `--last <folder|url>`, `--fresh`). A push that adds one piece takes minutes
  instead of the better part of an hour, which was close to the job's limit.

## [0.7.0] — 2026-12-30

**A piece that listens.** PAKHSH, the sixth song of S(EP), is a man whose head is a dandelion, and every word
takes seeds with it. The words are the hits of the song, or, on the live page, yours. With it come the parts it is
made of, for any scene to use, and two checks on finished films. Techniques
[#111–#119](docs/TECHNIQUES.md#111-hairs-exactly-as-wide-as-they-are).

### Added — a piece that listens (PAKHSH)

- **`canvas/pieces/pakhsh-seeds`**, frozen, with an invented song as its twin: some twenty thousand hairs in soft
  focus, a pigeon, and a word written across the sky, from right to left. `--flags '{"word": "…", "hour": 21}'` writes any other word
  or name, a Latin one from the left, in the light of any hour: dawn, gold, dusk, or a night with stars, a moon and lit
  windows. [The case study](docs/case-studies/s-ep.md#the-sixth-song) has the sixth song.
- **`canvas/lib/listen.js`** and **`hears: true`** in `lib/scene.js`: a scene that can be spoken to. Held, it speaks
  for you; with M, the microphone. The ear learns what is loud for this room and this voice and writes the words
  down as a song pack has its hits. Nothing is recorded and no request is made.
  [canvas/README.md, "A piece that listens"](canvas/README.md#a-piece-that-listens). In render mode
  `__hear(t, i, n, ear)` draws the same story again at any size.
- **`canvas/lib/chip.js`**: the WebGL2 calls every scene needs, once: programs, textures, float targets, many small
  things in one draw, a blur, and noise from whole-number hashing that is the same on every graphics chip.
- **`canvas/lib/hairs.js`**: soft lines that cover exactly their share of a pixel, in any order.
- **`canvas/lib/letters.js`**: any word, Persian or Latin, as evenly thrown points, and the end it begins at.
- The lib is pinned as `lib/versions/0.7.0/`.
- **`"waits"`** in a gallery entry: a piece can be here before its song's film is out, and be shown after it. PAKHSH
  does that until its reel.

### Added — checks on a finished film

- **`kaleidophone one-piece FILM… --song SONG`**: is the song under a film one uncut piece of the song? Finds every
  two seconds of its sound in the master and says where they stop lying one after the other. Exit code 3 on a cut.
- **`kaleidophone phone-check FILM…`**: what is left of a film on a phone network. Presses it to a small rung, measures
  every second against the original (VMAF, or SSIM where ffmpeg has no libvmaf) and names the weakest ones;
  `--sheet` puts them beside the film.

### Changed

- The live page of a scene that listens starts and stops on the release of the button, so that holding it can mean
  something else. Every other scene works as before.
- The templates come after the works in the gallery again (order 14 to 17).

## [0.6.0] — 2026-12-29

**Whole scenes, on the graphics chip.** The canvas engine gets a second stage: a piece can draw its whole
picture on the GPU, from many looks per picture, and stay what every piece is, one HTML file that is a pure
function of time and a song pack. With it come the five films of S(EP), a template to start from, and what
rendering several of them at once on one Mac taught. Techniques
[#99–#110](docs/TECHNIQUES.md#99-a-score-clock).

### Added — scene pieces (S(EP))

- **`canvas/lib/scene.js`** and **`"scene": {"bar", "bars"}`** in `piece.json`: a loop of whole bars, its song
  baked in by the build, one call (`scene({ init, frame })`) and no driver. A score clock (`beat`) that
  stretches the piece's own round tempo onto the song's grid; the points of n looks (`sceneLook`) for the
  shutter, the pixel, the lens and the lamp; a longer shutter for the beats `calm` lists; the drums of a song
  without MIDI from its flux; a live page that plays the loop to the pack's own hits.
  [canvas/README.md, "Scene pieces"](canvas/README.md#scene-pieces).
- **Five pieces**, frozen: EMROOZ, (NA)BOODAM, FARDA, SHAYAD and (NA)BASHAM, with invented songs at invented
  tempos as their twins, and [a case study](docs/case-studies/s-ep.md).
- **`canvas/pieces/sep-mix`**: the mix of all five, one page and no cut, and **`"uses"`** in `piece.json`, which
  puts scene pieces into another one whole (`scenePart` in `lib/scene.js` opens them).
- **`canvas/pieces/template-scene`**: four balls, each in the air before the kick it lands on.
- **`--samples n`** on `render.mjs` and `still.mjs`: looks per picture, the one quality dial. Without `--t0` and
  `--dur`, a scene piece renders its loop, with a keyframe at every bar line.
- **`canvas/tools/film.mjs`**: a long film in parts. Stop it, run it again and it goes on; `--redo 40-60` draws
  those seconds again and keeps the rest; parts of another version of the piece are never mixed in unasked.
- **`canvas/tools/doors.mjs`**: every bar line of a finished loop measured as an opening, and the film written
  from another one by stream copy.
- **A line for the graphics chip** (`canvas/tools/lib/gpu.mjs`): three pages draw at a time, across every render
  of this user on this machine (`KALEIDOPHONE_GPU_SLOTS`, `KALEIDOPHONE_GPU_FIRST`).
- **Golden thumbs** (`tools/golden.mjs`, `test/golden/*.thumbs`): a scene's stills as cells of mean colour,
  compared within one level of sixteen on any graphics chip or none.

### Fixed — scene pieces

- A WebGL render survives the system taking the graphics chip back: the picture is drawn again on a fresh
  page (and browser, if that went too), and the sidecar's `tools.resets` counts it. Before, `template-shader`
  and pieces like it would have written blank frames without an error.
- `still.mjs --sheet` with many full-size stills no longer closes the browser: they went to it in one message
  of over 100 MB.
- A scene's film begins with its loop's first picture at any tempo. On about half of all song grids the first
  frame was the loop's last picture: in the mix, the five closing words before the calendar.
- A live scene plays the hit on its loop's first beat on every lap. In four of the five films it was silent
  from the second lap on.
- `film.mjs` never mixes versions, the older pieces' films included: beside the page, it now asks about the song,
  piece.json's settings, the driver and the size. The same command given again while a film is being drawn can't
  change the parts still to come.
- `film.mjs` takes `--variant` more than once, as `render.mjs` does (only the last one counted), and refuses a
  `--redo` past the film's end instead of drawing nothing.
- A render waits for the graphics chip no longer than it has to: not for ever when the line's folder was tidied
  away, and not for a render from before the machine was last started.

### Changed — scene pieces

- The gallery's link preview shows the six newest works instead of all of them.
- The rule that covers are at least 3000 px a side is about release art; a scene's covers are pictures of its
  film, at the film's size.

### Added — lyric lines, no model (M11a)

- **`kaleidophone lyrics check | tap | snap | propose | cards | proof`** ([docs/LYRICS.md](docs/LYRICS.md)):
  a private `lyrics/1` file on the song's clock; a local tapping page; taps snapped to vocal-stem
  onsets; a balanced two-line breaker; fading overlay cards; timing lanes and a 360x640 animatic.
  No command prints a word of a lyric.
- **Overlays:** `fade`, in seconds.
- **One Persian normaliser** (`kaleidophone/text/persian.py`), used by the deny-list check too.
- **The lyric guard also refuses** `*lyrics*.{txt,html,yaml,yml}`, the names these commands write.

### Changed — safe by default

- **The strobe flashes once at a beat-aligned cut, never more than three times a second**
  (WCAG 2.3.1), instead of an 8 Hz brightness sine, and runs after `freeze_on_peak`, which had
  been holding one of its frames for the whole cut. A brief that uses `strobe` renders
  differently; its edit (`edl.json`) does not.
- **`deliver` counts every video's flashes.** More than three in a second warns; a Spotify
  Canvas or Apple motion art with any flash, or a file carrying a C2PA manifest, is refused.
- **Overlays:** a font that can't draw a line is swapped for `persian`, or refused (the default
  `mono` drew empty boxes); `dir` per line, by default the script most letters are in; on 9:16
  the width warning uses the safe frame, and it names a line's number, never its words.
- **Covers and kit:** the procedural cover passes the edge check and writes a
  `<name>.master.png`; a flat-bordered master is padded with its colour (#96); a distributor
  cover whose title is in two scripts warns (#97); over-long captions are noted.

### Added — safe by default

- **Lyric files stay out:** `*.lrc *.ttml *.srt *.vtt *.ass *lyrics*.json` are ignored, and
  refused by `check_no_lyrics.py` in CI, the pre-push hook and the media guard.

### Added — the agent's front door (M12)

- **`--json`** on the run verbs (and a bare `--json` on `master-check`): one line of at most 1000
  characters, everything else in a log file outside the release folder.
- **`kaleidophone status <release dir>`**, **`pack-info`** and **`techniques [--kind K] [N ...]`**,
  the last over a generated `docs/techniques.json`.
- **`still.mjs --sheet`**: the stills on one labelled picture.
- **`scripts/preflight.sh`**: what CI runs, one line a check.
- **`router/SKILL.md`**: the small claude.ai-synced skill, generated from the code's own facts.
  It names no one and assumes no particular machine, so anyone can sync it.
- Tests that hold the flags and paths in `skills/` and `commands/` to the code, and every ffmpeg
  launch to `-loglevel error`.
- AGENTS.md, "Spending tokens". `best` is described as what it resolves to now.

### Added — the Mac is the studio (M1)

- **`KALEIDOPHONE_FFMPEG`** for the canvas tools. Without it, a Mac whose
  PATH puts an x86_64-only ffmpeg first now encodes with a native arm64 one
  further down it. The render sidecar records `ffmpeg_path`, `ffmpeg_arch`
  and `node_arch`.
- **`"render": {"workers"}`** in every `piece.json`, recorded in the sidecar as
  `workers_setting`; `--workers` still overrides it. AUTUMN LEAF pins 6, the
  count its release was rendered with, so its default re-render changes from
  2 workers to 6. The rest keep 2 (HAMECHI MANZOR DARE, stateful: 1).
- `render.mjs --profile` times rasterising apart from capture and reports the
  encoder's CPU. The benchmarks gain CPU seconds, every canvas piece
  including `template-shader` and `template-photo`, and
  `benchmarks/tokens.py`, a developer's token meter.

### Changed

- The canvas sink runs its filters on one thread (same bytes) and decodes the
  captures with `-idct simple`, so lossless frames match between the Intel and
  the arm64 ffmpeg.

### Fixed

- `kaleidophone doctor` called an x86_64 Python on an Apple Silicon Mac "ok"
  when `sysctl.proc_translated` could not be read (a sandbox refuses it).
- The gallery renders again: `pages.yml`'s render job ran on `ubuntu-latest`, which is now
  Ubuntu 26.04, where playwright-core 1.56.1 has no Chromium. It is pinned to `ubuntu-24.04`, like
  CI's canvas jobs.

## [0.5.0] — 2026-11-30

**The studio, every engine.** Everything the releases of October and November
taught, in the repository: two more pieces frozen as they shipped (SETAREH,
AUTUMN LEAF), the shader engine and the photograph engine as canvas lib modules
with a template each, a layer compositor and lip-sync for clips, a loop check
for every Canvas, the Canvas spec Spotify's uploader actually takes, and every
render tagged with the colour it is in. Techniques
[#63–#98](docs/TECHNIQUES.md#63-colour-tagged-render) and four case studies.

### Added — the shader engine (DIR SHODE)

- **`canvas/lib/gl.js`**: WebGL2 pieces under the same contract. The GL canvas is
  offscreen and blitted onto live.js's stage, so live, render and cover mode, the
  safe frame and the capture are every piece's. Programs compiled with `#define`s
  (one source, two passes), MRT targets, sub-frame motion blur (`glAccumulate`),
  the droste remapped before the march (`GLSL_DROSTE`), a camera basis that
  survives looking straight up or down (`glLookAt`), a C1 spline in time
  (`glSpline`), integer hashes that agree across GPUs.
- **`"render": {"webgl": true}`** in `piece.json`, and `--browser gpu|cpu|auto` on
  `render.mjs` and `still.mjs`: new headless Chromium on ANGLE/Metal on a Mac (the
  default there; ~20× SwiftShader for a raymarched frame, measured on DIR SHODE),
  SwiftShader elsewhere and in CI. The WebGL renderer goes in the sidecar; a GPU
  run that lands on a software renderer warns. 2D pieces keep the switches they
  shipped with.
- **`canvas/pieces/template-shader`**: a raymarched night street in two passes —
  windows dark on the downbeat, lamps on the snare, the street curling up every
  two bars — with two endings, `droste` and `lightsout`.

### Added — the photograph engine (WAKE ME UP BEFORE I CHANGE AGAIN)

- **`canvas/lib/photo.js`**: one scan as the material. Crops about its light
  (measured once), darkroom versions as per-channel LUTs made once at init,
  `photoVersion` (the song's heat deals them), song-relative heat.
- **`--photo scan.jpg`** on `build.mjs`, `render.mjs` and `still.mjs` bakes the scan
  into a photo piece (`"photo": true`); without it, a synthetic negative. The built
  page holds the photograph: a render, never committed.
- **`canvas/pieces/template-photo`**: the three engines of the release as the
  variant `engine`: `strip` (the claw on the beat), `melt` (pixel sorting as a pure
  function of time), `window` (a photographic droste).
- `boot({ ready })` in `live.js`: `__ready` also waits for the piece's own loading.

### Added — AUTUMN LEAF, the seventh canvas piece

- **`canvas/pieces/autumn-leaf/`**: the release of 2026-10-13, frozen as it
  shipped but for two comments that named a real city. Pinned to
  `"libVersion": "0.4.0"`, which gained v0.4.0's own `ink.js` and `rig.js` (from
  the tag, byte for byte): the piece shipped built on them.
- **`schedule` in a synthetic twin** (`tools/synth.mjs`): a piece's choreography
  as hand-written timing windows, copied into `events.<group>.<key>` as written.
  AUTUMN LEAF's twin carries its looks, locks, peek and final note, with the piano
  generated.
- A gallery entry, the six seconds of the second lock, and
  [docs/case-studies/autumn-leaf.md](docs/case-studies/autumn-leaf.md).

### Added — clips, loops and lip-sync

- **`kaleidophone loop-check FILE... [--platform ID] [--hard-cut] [--json]`**: a
  loop's seam against its own steps, the biggest brightness jump, and the
  platform's rules, the colour tags and square pixels (exit 3 on a failure). From
  the kit every Canvas of 2026-10-31 was checked with. `render/loop.py` also has
  `crossfade_loop()` and `rebound()`.
- **`kaleidophone lipsync --mouth take.csv --rate R --master M --instrumental I`**
  and `audio/lipsync.py`: where a sung take sits in the song from its mouth, when
  its sound can't say (sung on headphones). The voice is the vocal master minus the
  instrumental; coarse activity, then a fine search, robust z-scores.
- **`frames/layers.py`**: a per-frame layer compositor for clips (placement about a
  focus point, grades, slit-scan of a clip's own past, a temporal RGB split,
  echoes, blends; a kaleidoscope, a breathing warp, an RGB shift over the frame),
  an LRU windowed frame cache, and a BT.709 encode. numpy and scipy, no OpenCV.

### Changed

- **The Spotify Canvas is 576x1024**, exactly 9:16, at most 7.96 s
  (`render/platforms.py`, `docs/PLATFORMS.md`). The registry read Spotify's
  "between 720px - 1080px tall" as the short edge and delivered 1080x1920; read as
  written, 576x1024 is the one exact 9:16 inside it whose sides are multiples of
  16. A new field, `aspect_exact`, refuses a ratio that is close but not exact
  (608x1080 is 76:135: refused as "the wrong ratio", inferred from one upload).
- **Every canvas render is limited-range BT.709, tagged**, the ICC profile dropped,
  and checked after the join; the sidecar's `encode.color` says so. FFmpeg 7.1+ had
  kept Chromium's full-range BT.601 frames and its ICC profile in the MP4 (measured
  on AUTUMN LEAF's Mac renders); FFmpeg 6.1 had converted silently.
- `_ffmpeg_util.read_bytes()`: the new readers go through the one module allowed
  to start a process.
- **The cover matrix checks the master's edges** (`cover/matrix.py`, `edge_problems`):
  a picture that wraps around (an ink layer shifted with wrap, a tile) or a uniform
  strip along an edge warns on every cover drawn from it — what a distributor
  refused as "uneven borders" on one release.

### Docs

- Techniques [#63–#98](docs/TECHNIQUES.md#63-colour-tagged-render), by kind. The
  numbers once held for a release that isn't out yet moved on: techniques are
  numbered in the order they land, with no gaps.
- Case studies: [autumn-leaf.md](docs/case-studies/autumn-leaf.md),
  [wake-me-up.md](docs/case-studies/wake-me-up.md),
  [covers-and-canvases.md](docs/case-studies/covers-and-canvases.md) (NEMIKHAM KE
  NABASHI, NATHANIEL, BEMON, SEKANS-E BA'D and the Canvases),
  [dir-shode.md](docs/case-studies/dir-shode.md).

### Added — the Mac is the studio, part one: measure first

- **`kaleidophone doctor`** says what each tool on this machine is and what it
  runs as: python, ffmpeg, ffprobe and node by version, architecture (read
  from the binary's own header) and install prefix, and whether Rosetta 2 is
  translating them. Also the PATH order of `/usr/local/bin` and
  `/opt/homebrew/bin`, the encoders (libx264, aac, aac_at), the Chromium
  revision `canvas/`'s playwright-core launches, free disk, a write test, `?`
  in file names, a master that is still being written (`--wav`), AC power and
  load. `--json` holds no path or host name. `--bench-gate` exits 8 unless the
  machine is quiet and on AC power.
- **`benchmarks/`**: `run.py --suite quick|canvas-knee|footage|deliver|aac-vs-aac_at|loop-seam|long-form|all`,
  the median of N runs, written as `kp-bench/1` JSON with the toolchain and
  no host, user or path (checked before writing). The method and the empty
  tables are in [docs/BENCHMARKS.md](docs/BENCHMARKS.md). No number goes in
  them until a gated run measures it.
- **Profiling hooks.** `KALEIDOPHONE_PROFILE=<file.jsonl>` records every
  ffmpeg run's kind, wall time and exit. `render.mjs --profile` puts every
  frame's draw, capture and encoder-wait ms in the sidecar. The frame
  engine's run log and `RenderResult` split each part into read, program and
  write time.

### Added — the Mac is the studio, part two: frozen means frozen

- **The frozen-piece contract.** `canvas/test/contract.test.mjs` builds every
  frozen piece from its synthetic twin, as the gallery and the release zip ship
  it, and holds the page to its release's size and sha256: for the pieces
  released in 0.4.0, the pages in `kaleidophone-pieces-0.4.0.zip`, which the
  artist site vendors. It pins each twin (its `synthetic.json` and the pack
  `synth.mjs` makes from it), and every piece is frozen there or a template.
- **Golden frames.** `canvas/tools/golden.mjs --check|--update`: 6 frames and 2
  covers of each frozen page, as the sha256 of their decoded pixels, in
  `canvas/test/golden/`. Exact on CI only, where the new `frozen` job pins the
  environment (`ubuntu-24.04`, Chromium by playwright-core's version, the
  fallback monospace font) and Skia's baseline code path, so the pixels don't
  depend on which CPU the runner has (measured: the same 32 hashes on AMD and
  Intel runners); elsewhere `--check` checks the pages and skips the frames. A `golden-update` job (CI → Run workflow, *golden_update*) re-records
  them there and uploads them for a reviewed PR to commit.
- **The lib pin.** `"libVersion": "0.4.0"` in `piece.json` builds a piece's lib
  from `canvas/lib/versions/0.4.0/`, byte copies of v0.4.0's `core.js` and
  `live.js`, so lib work can't move the bytes of a piece that shipped on it.
- **Worker identity.** `canvas/test/workers.test.mjs` renders each stateless
  piece losslessly with 2, 4 and 8 workers and compares the frames by
  framemd5, never the MP4s (lossy, 24 of 24 frames differ between 2 and 4
  workers: measured).
- **The demo's edit is pinned.** `tests/test_golden_edl.py` runs
  `kaleidophone run --preview-only` on the demo's generated fixtures and holds
  its `edl.json` byte for byte to `tests/golden/demo_edl.json` (ADR-0001: same
  brief, same edit).
- **Faster CI.** pip caches on every Python job, and a Chromium cache keyed on
  playwright-core's version (`.github/actions/canvas-env`, shared by every job
  that renders a canvas piece).

### Added — privacy first

- **The deny list.** A `deny-list` CI job and a pre-push hook
  (`git config core.hooksPath .githooks`) refuse any name on a private list (the
  `KP_DENY_LIST` secret, or `~/.kaleidophone-private/deny-list.txt`) in the
  commits being pushed: messages, paths and files, as committed, and the whole
  tree at the tip. They print `file:line` and a keyed hash of the term, never the
  term. Fail closed: no list is an error, except on a fork's or Dependabot's pull
  request, which GitHub gives no secrets to and which is skipped with a notice.
  The list format is the artist site's, so one list serves both
  ([CONTRIBUTING.md](CONTRIBUTING.md#the-deny-list)).
- **No session URLs.** CI and the hook refuse a `claude.ai/code/session_` URL in
  the message of a commit being pushed. The three on `main` from before the rule
  stay: history isn't rewritten.
- **Docs that can't drift.** `tests/test_doc_drift.py` holds every count of the
  techniques, the shipped pieces and the ADRs to the files they count, and the
  piece tables to `canvas/pieces/`; `tests/test_doc_links.py` checks that every
  relative link and `#anchor` in the docs resolves. The counts that were going
  stale are gone from the prose.
- **[docs/NIGHT-CLOCK.md](docs/NIGHT-CLOCK.md):** how long the last six releases
  took to land on the Mac, from their folders' file times (measured, rough).
- **Private pieces**, documented: `KALEIDOPHONE_PIECES` points the canvas tools at
  a folder of pieces outside the repository ([canvas/README.md](canvas/README.md#private-pieces-kaleidophone_pieces)).

### Added — SETAREH, the fifth canvas piece

- **`canvas/pieces/setareh/`**: the release of 2026-10-03, landed frozen as it
  shipped. Each 60 s cut is one long exposure developing live: the sky turns a
  step on every snare, 32 to a turn, so the star trails close into rings on the
  beat the shutter closes; every sung line leaves a shooting star that stays; and
  a figure is kept as much as it stayed. Only `core.js` and `live.js` of the lib.
  Built with the real events pack and the pinned fonts, the page is byte-identical
  to the one that shipped; the copy here differs in 14 comment lines (the story
  the picture was made for is not published, only what it does). 12 of 12 test
  frames and 6 of 6 square covers are PNG-identical to the unscrubbed build, and 35.2–47.9
  dB PSNR against the delivered films and covers (measured, 2026-10-07; the figures
  are in [canvas/README.md](canvas/README.md#verified-against-what-shipped)).
- **Two fonts pinned**: `@fontsource/cormorant-garamond` and
  `@fontsource/mrs-saint-delafield` 5.3.0, whose woff2 files are byte-identical
  to the shipped page's (older versions are not). Their SIL OFL licences are
  published with the gallery like every inlined font's.
- **Its synthetic twin** (`synthetic.json`): the real tempo, first downbeat and
  five section boundaries with rounded levels, and eight windows for the line
  onsets that make the meteors. No snare windows, on purpose: the twin's windows
  thin a 16th grid at random (gaps up to 12.6 s, over 20 seeds), and the piece
  counts the grid's backbeats instead
  (measured: its cuts close 16.5 ms and 21.5 ms after the real ones). No `vstem`,
  so the pole star's breath reads 0. Pinned by hash in `canvas/test/synth.test.mjs`.
- **A gallery entry**, six seconds from 67.7 s, and `canvas/pieces/setareh/covers.mjs`,
  which draws all six covers in all three formats (`still.mjs` draws only the
  square) with the tools' own launcher, a fresh page for each.
- **Under the frozen contract**: `"libVersion": "0.4.0"` (the build is byte-identical
  to the unpinned one), its page and its twin pinned in `contract.test.mjs`, and
  eight golden stills recorded on Linux CI by the golden-update job (the four
  existing files came out byte-identical). Their list sits inside the two cuts —
  the moon, the shutter curtain, the finished photograph, the figure leaving —
  instead of the default's points across the song, two of which fall outside both.
- **[docs/case-studies/setareh.md](docs/case-studies/setareh.md)** (row 13) and
  techniques [#56–#62](docs/TECHNIQUES.md#56-exposure-as-an-integral): the exposure
  as an integral, the count closes the circle, the occupancy ghost, a deterministic
  accumulation cache, a meteor per sung line, the cut-aware piece, settling grain
  and the shutter curtain.
- **A known flaw, documented and not fixed** (the piece is frozen): two glow
  sprites share the cache key `'hal'`, so a page's first frame decides the colour
  of the pole star's and the moon's halos, up to 2 of 255 apart (14,587 of
  2,073,600 pixels at one frame; the delivered film is not affected, inferred from
  how a render splits a window). Anything
  that hashes this piece's frames has to fix the order or use a fresh page per
  frame ([case study](docs/case-studies/setareh.md#what-went-wrong)).

### Fixed

- **The commands are `/kaleidophone:<name>`.** Claude Code namespaces a plugin's
  commands by the plugin's name; the docs said `/kaleido:` (measured with
  `claude --plugin-dir .`, Claude Code 2.1.289). `tests/test_plugin.py` now pins
  the prefix and that every documented command exists. The entries below keep the
  old spelling as released.
- The Persian sample in the README and the overlay tests was a line of a poem
  recited on a release; it is now a plain sentence.
- Two counts had gone stale: `docs/case-studies/README.md`'s range of
  techniques, and CONTRIBUTING.md's count of the ADRs.
- Dependabot ignores numba: its two PRs for it only rewrote the comment above
  the Intel-Mac pin until it contradicted the pin.

## [0.4.0] — 2026-10-01

**The session, every platform, every ending.** 0.3 gave three engines one
contract. 0.4 feeds the contract from the DAW session instead of guessing from
the mixed master, sends one render to every platform at its current spec, and
makes alternate endings a first-class part of a release. It also says which
model to use, and what still works with no model at all.

### Added — the Session engine (#56)

- **`kaleidophone envelope Song.wav --midi Song.mid --stem drums=… --stem vocals=…`.**
  A Standard MIDI File reader written for this (formats 0 and 1, ticks and
  SMPTE, running status, tempo and meter maps, the sustain pedal), the MIDI
  aligned to the bounce automatically (+1.3 / +1.4 ms on synthetic sessions,
  with a confidence and a warning when it's a guess; `--midi-offset`,
  `--downbeat` to overrule), every note as an event (`events.midi.<track>`),
  chord changes with their names, slash chords included (`events.chords.<track>`),
  the grid from the session (beats counted from each bar line, `pulses` for
  6/8 and 12/8), and per-stem envelopes — each stem aligned to the master
  first (within 3 ms on synthetic cases; `--stem-offset` when it can't be
  trusted) — with `voc` from the real vocal stem. Hostile files are refused in
  one line (tempo outside 10–1000 BPM, over 64 MB, absurd grids).
- **The canvas lib reads events:** `evList`, `evLast`, `evSince`, `evPulse`,
  `evCount`, `evNth`, `evChord`; `EV` in live mode, where the procedural
  fallback pushes its own kicks and snares so a piece reacts the same live;
  `envAt('stems.drums.rms', t)`.
- **Synthetic twins** emit their drums as MIDI events and, on request, stems and
  chord progressions; existing twins are byte-identical apart from the new
  event lists.

### Added — one piece, every platform (#57, folding in #27, #30, #34)

- **`kaleidophone platforms`**: 20 deliverables (Instagram reel, story,
  carousel and grid; TikTok; YouTube video, Short and thumbnails; Spotify Canvas
  and cover; Apple Music cover and motion art; SoundCloud artwork and header;
  and one distributor cover, the 3000 px file DistroKid, TuneCore, CD Baby,
  Amuse, LANDR, UnitedMasters and SoundCloud all take), each with its size,
  length, frame rate, audio rule, file limit, safe area and loudness target,
  its sources, a confidence level and the date it was checked.
  [docs/PLATFORMS.md](docs/PLATFORMS.md) is generated from it.
- **In the delivery sheet:** `platforms: [instagram-reel, tiktok, youtube-short,
  spotify-canvas]` on a cut writes one file per platform — stream-copied when
  the render already fits, scaled or reframed (`reframe: pad-blur | pad-color |
  crop`) when it doesn't, silent where the platform wants silence, and checked
  afterwards for size, length, frame rate, audio, file size and loudness ("YouTube
  will turn this down by ~5 dB"). Files are named one way
  (`<title>.<cut>.<platform>[.<ending>]`), and `<title>.delivery.json` lists
  everything delivered with its spec and measurements.
- **The covers matrix** (`covers:` in the sheet): every cover size from one
  master — squares, a 16:9 thumbnail and a 9:16 reel cover with blurred,
  darkened sides, the Instagram 3:4 grid preview, the SoundCloud header band —
  in sRGB with no embedded profile or EXIF, marked 300 dpi, under each file
  limit, never upscaled.

### Added — endings as variants (#58)

- A piece declares `variants` in `piece.json`; `render.mjs --variant
  ending=lamp` renders one, and `render.mjs --endings ending` renders the body
  once and one file per ending with identical stream parameters, so they join
  by stream copy (proved frame by frame against a whole render, in CI too).
- `deliver` takes `endings:` on a cut and writes one finished file per ending,
  the audio continuous over the join, plus a contact sheet of the endings side
  by side, to choose — or to post them all as trial reels and keep the one
  people watch to the end.
- The template ships three endings: the droste fall, the lamp going out, and
  the exit, where only the chair stays.

### Added — no tokens, another agent, which model

- **[docs/PORTABILITY.md](docs/PORTABILITY.md):** what runs with no AI at all
  (everything but the concept, new piece code and the captions' voice), and how
  other agents use the repository: Codex, Copilot, Cursor and Jules read
  `AGENTS.md`; Gemini CLI does through `.gemini/settings.json`; the skills are
  linked at `.agents/skills`, where Codex, Gemini CLI, Copilot and Cursor look.
- **`kaleidophone kit`** works without a brief (`--song`, `--title`, `--concept`,
  `--lang en,fa`), and `--llm ollama:<model>` drafts each caption with a model
  on your own machine — no tokens, no network, no proxy — labelled as drafts,
  with Persian normalised and rule-breaking lines flagged. ADR-0006 records the
  exception; without `--llm` the pack is the same, byte for byte (measured on
  the demo brief, with and without a `release` block).
- **Which model:** `/kaleido:direct`, `/kaleido:piece` and `/kaleido:release`
  ask Claude Code for `best` (Fable where your plan has it, otherwise Opus, and
  your session's model if neither); README.md says what the rest want.

### Changed

- The 9:16 safe frame (`SAFE_FRAME`, drawn with `?qa=1`) is now the area clear
  of Instagram's, TikTok's and YouTube Shorts' interfaces, from their published
  numbers: x 65–940, y 269–1248 at 1080×1920 (it was an inferred x 54–1026,
  y 220–1480). The template's title fits inside it.
- The template: the lamp's bulb pops on each snare, the figure nods on each
  kick, the droste turns on each chord change, the walker leaves during bar 7,
  and its covers are 3000 px.
- `still.mjs` writes to `out/stills/` by default; `render.mjs` works in a
  private temporary folder.
- The repository-size guardrail measures what git stores (a symlink is a link,
  not the folder it points at).
- Python: 1448 tests at 98 % coverage (0.3.0: 816 at 96 %); the floor rises to
  95. Canvas: 155 tests.

### Reviewed

Reviewed again from the same three seats before release. Fixed: stems that were
never aligned to the master (a mastered file's trimmed head put `voc` 300 ms
late), beats that drifted after an odd-length bar, 6/8 felt in quarters, the
sustain pedal ignored, two MIDI inputs that could exhaust memory, tracebacks
instead of one-line errors, a local-model request that could leave the machine
through a proxy, blurred sides that showed a second copy of the picture, a safe
frame wider than the platforms', and endings that didn't read.

### Known

- SAME AS YOU's title, SHOULD I ?'s frame counter and HAMECHI MANZOR DARE's
  credit line sit outside the new safe frame; the pieces are frozen.
- Stems are aligned in time but not checked for a different tempo.
- A YouTube thumbnail made from a portrait piece has blurred sides; a 16:9
  cover drawn for it is better (the covers matrix takes one as `master`).
- The endings contact sheet samples frames evenly, so a fast change can fall
  between cells.
- Instagram's maximum reel length is disputed between its own pages (3, 15 or
  20 minutes); the table enforces 15 and recommends 3.
- Local models write Persian less well than English: the drafts say so.

## [0.3.0] — 2026-09-29

**Three engines, one contract.** 0.2 cut your footage into a release. The
releases since then drew theirs: four of the last six had no footage at all,
and two needed per-pixel effects no filter graph can say. 0.3 brings both into
the repository as engines, and gives all three one way in (the song pack) and
one way out (`deliver`). See
[ADR-0007](docs/decisions/0007-three-engines-one-contract.md).

Before it shipped, 0.3 was reviewed from three seats — a principal musician, a
visualiser/art director and a staff engineer — and every finding they ranked
P0 or P1 is fixed below, measured before and after.

### Added — the canvas engine (`canvas/`)

- **Four shipped pieces, runnable from the repository**: HAMECHI MANZOR DARE,
  ( - ), SAME AS YOU, SHOULD I ? — each one self-contained HTML file with live,
  render and cover modes. Kept as they shipped and verified against it: SAME AS
  YOU built byte-identical to its release; SHOULD I ? renders 20/20 test frames
  and 8/8 covers PNG-identical; against frames decoded from the delivered
  films, 37.0–44.0 dB PSNR (adjacent frames: 21–25 dB). HAMECHI MANZOR DARE's
  released reel is *not* reproducible — the one-off harness that rendered it
  wasn't kept — and the docs say so.
- **`canvas/lib/`** — what the pieces had in common, for new pieces: `core`
  (math, keyframes, hashes, the grid, the envelope sampler, sprites), `live`
  (the three modes; a live analyser scaled from a pre-scan of the dropped
  track, delayed by the output latency, with the song pack's `voc`; a
  just-tuned fallback pad that goes half-time below 90 BPM; the 9:16 safe frame
  drawn with `?qa=1`), `ink` (boil on twos, the envelope held on twos,
  draw-on and erase, contact QA, a hand-lettered alphabet with per-glyph
  widths and a title fitter), `rig` (rig v2: IK, seated bodies built from the
  floor up, chairs built from the body, planted walks), `recursion` (vector
  droste and kaleidoscope), `viewfinder`.
- **`canvas/pieces/template`** — the starting point for a new piece: an 8-bar
  loop that exercises the lib. Both planted feet at 0 px for all 96 frames of
  its walk at 24 fps, the pose on twos, a title fitted to 78 % of the frame
  and held a full second, a lamp whose light no longer rings dark.
- **Tools**: `build.mjs` (one file, fonts inlined from pinned npm packages with
  a credit comment each — no font binaries in git; refuses a lib listed out of
  order and any piece that redeclares a lib name, naming both lines;
  `--reserved` prints the 146 names), `render.mjs` (deterministic silent
  render from its own build of the piece, parallel workers, forced keyframes by
  frame or `--key-times`, signature cards, stateful warm-up and resume, a JSON
  sidecar with the snapped `t0` and `silent_start`; a page error or any network
  request fails the run), `still.mjs` (QA stills with `--qa`, every cover),
  `synth.mjs` (synthetic twins, `--twin … --piece` to re-measure one in place),
  `gallery.mjs` (the public gallery). Every tool rejects a misspelled flag.
- **Synthetic twins.** Real song packs are private like the audio (ADR-0007);
  each piece ships the spec of a synthetic twin — the real tempo, first
  downbeat and section boundaries, each section's `[mean, p95, max]` per
  envelope rounded to 0.05, every hit generated. Measured against the real
  packs, the worst per-section gap is 0.02–0.05 (was 0.52–0.96 at the p95), so
  HAMECHI MANZOR DARE's masks now crack in the gallery as they do on the song.
- **The gallery**, rendered in CI and published with GitHub Pages
  (`.github/workflows/pages.yml`): animated WebP clips (0.39–1.25 MB each),
  posters for reduced motion, covers, the live pieces, a link preview image and
  the font licences. Nothing is committed. Closes #43.

### Added — frame programs (`kaleidophone.frames`)

- Per-pixel, stateful effects over footage, from two releases: `MemoryCanvas`
  (the video forgets its own footage), `generation_loss` (photocopies of
  photocopies, getting paler), `SlitScan`, `red_thread_grade`, `KaleidoBloom`,
  `GrainBank`, `feedback_echo`, `punch_zoom`, `mean_face`.
- A resumable runner: budgeted calls, checkpoints that resume bit-identically
  (no pickle), parts joined by the concat demuxer, worker planning that snaps
  boundaries to cuts.

### Added — commands

- **`kaleidophone envelope`** — the song pack: 100 Hz band energies, flux,
  centroid, a centre-channel vocal-band envelope, the beat grid, bar 1 and the
  loudest minute (snapped to a bar). It prints the other tempo octave with its
  score and warns when the call is close; fits the grid to the music every
  8 bars and warns when a live take drifts off it; estimates bar 1 from bass
  onsets and harmony changes, with a confidence and a runner-up
  (`--downbeat`, `--beats-per-bar` to overrule it). All of it lands in the
  pack's `grid_check`. numpy only; no librosa on this path.
- **`kaleidophone master-check`** — the remux landmark-drift guard from the
  roadmap (#18). Verdicts `remux` (0), `rerender bars …` (3), `new grid` (4)
  and `offset` (5, with the `silent_start` to deliver at). Within half a frame
  at 24 fps (`--tolerance-ms`) counts as aligned; every envelope a piece reads
  is compared bar by bar, so a master without its hi-hats says which bars and
  which bands; a vocal moved on an unchanged beat, a varispeed master and an
  added outro are each named for what they are; times in mm:ss next to bars.
- **`kaleidophone deliver`** — the delivery sheet: every cut from one silent
  render by stream copy (`-frames:v`, never `-t`), a signature-card segment
  concatenated in front, the master muxed with `loudness`, `fixed` or `auto`
  gain — one gain per master, so a story from a quiet intro stays as quiet as
  the song made it — and loudness and true peak measured on the delivered
  files, with the true-peak guard run after the limiter and the AAC encoder in
  every mode. The ceiling is −1 dBTP, or −2 for masters louder than −14 LUFS
  (Spotify's published guidance). Fades default to 5 ms in / 15 ms out; a
  negative `silent_start` pads the head; `audio: none` makes a silent cut
  (Spotify Canvas); `--dry-run` emits the same thing as a shell script for the
  machine that holds the master, with every path quoted against expansion.

### Added — the plugin

- Skills: `kaleidophone-canvas-piece`, `kaleidophone-release-kit`,
  `kaleidophone-master-swap`, `kaleidophone-footage-effects`; the
  creative-direction skill gains the concept lessons.
- Commands: `/kaleido:piece`, `/kaleido:deliver`, `/kaleido:master`.

### Added — docs

- **`docs/TECHNIQUES.md`** — 54 techniques from real releases, numbered, each
  with where it came from and where it lives in the code.
- **Seven case studies** (`docs/case-studies/`) and an index of all twelve
  releases. Closes #41, #42.
- ADR-0007; ARCHITECTURE §8 "Three engines"; CREATIVE-GUIDE "Drawn pieces: the
  concept is a rule" and "The frame, in numbers" (the 9:16 safe frame, the
  palette, stroke weights, minimum text size, frame rates, cover sizes);
  CONFIG-SCHEMA for the delivery sheet, the song pack and the synthetic twin.

### Changed

- The tagline: *Claude directs. Deterministic code draws every pixel.*
- CI gains a `canvas` job (92 node tests, every piece built from its synthetic
  twin, one second of each rendered in real Chromium with two workers and
  forced keyframes, every cover drawn, a page that reaches for the network
  shown failing) and a guardrail that refuses any tracked song pack not marked
  synthetic (`*songpack*.json` is ignored as well). Python: 816 tests at 96 %
  coverage (0.2.0: 143 at ~89 %); the floor rises from 80 to 92.
- Every ffmpeg call goes through `render/_ffmpeg_util.py` (the only module that
  imports `subprocess`, now a test) with `-nostdin` and no terminal stdin, so a
  `while read` loop around `deliver` no longer loses its input.
- Actions on checkout 7.0.1, upload-artifact 7.0.1 and download-artifact 8.0.1
  (Dependabot #2–#4), with every new workflow pinned the same way. Dependabot's
  numba PR (#5) changed only the comment above the Intel-Mac pin, so that it
  contradicted the pin; the comment is restored. `numba<0.63` is what keeps
  llvmlite below 0.46, the last line with x86_64 macOS wheels, and it stays.
- The PyPI publish job waits for a repository variable, and says so when it
  skips, so a tag no longer produces a red run before the trusted publisher
  exists (v0.2.0's did). The README installs from GitHub until then.
- ( - )'s paper grain is seeded; as shipped it used `Math.random()`, so no two
  renders of a frame matched.
- Live mode in ( - ), SAME AS YOU and SHOULD I ?: the click-to-play beat no
  longer stops after one kick, and the fallback pad stops when a track is
  dropped. Render mode is untouched (29/29 frames and covers PNG-identical
  before and after).

### Known

- `kaleidophone silent` can't force keyframes yet (its concat pass
  re-encodes), so a filter-graph render is cut by `deliver` only after a
  re-encode.
- ffmpeg's native AAC encoder (6.1/7.0, default coder) put short pops 14–20 dB
  above the local level into one heavily limited *synthetic* master;
  `-aac_coder fast` brought them to 4–8 dB. Not changed until it's checked on a
  real master.
- On ffmpeg 4.2, `-frames:v` drops the audio's last AAC frame, and with it the
  15 ms fade-out.
- Bar 1 is an estimate: `kaleidophone envelope` prints its confidence; check
  it by ear and pass `--downbeat` when it's low.
- HAMECHI MANZOR DARE draws its credit line in the system monospace font, so
  its frames differ slightly between machines.

## [0.2.0] — 2026-08-19

**Deliverables, not just a render.** 0.1 produced a 16:9 video. 0.2 produces
the things a release actually needs: vertical cutdowns framed on purpose,
burned-in bilingual text, and the per-platform copy — all from the same brief.

### Added — the plugin

- **kaleidophone installs as a Claude Code plugin.** `/plugin marketplace add
  sep-lab/kaleidophone`, then talk to it. Five commands — `/kaleido:direct`,
  `/kaleido:release`, `/kaleido:caption`, `/kaleido:cover`, `/kaleido:brief` —
  plus a new `kaleidophone-creative-direction` skill carrying the taste the
  per-stage skills don't. `docs/PRIOR-ART.md` named "is comfortable in a
  terminal" as a real limit on who this can serve; this is the answer to it.

### Added — text

- **`overlays`** — timed cards burned into the render: titles, lyric lines,
  credits, end cards. Composited in the single finishing pass rather than baked
  into each segment, so a card spanning a cut doesn't restart at the boundary.
- **Right-to-left shaping via libraqm.** Direction is detected from the text's
  own script. Rendering RTL without raqm raises rather than quietly emitting
  disconnected letterforms — output that looks like text to anyone who can't
  read the script and is plainly broken to anyone who can.
- **Five bundled SIL OFL fonts** (676 KB): Vazirmatn, Space Grotesk, Space
  Mono, Courier Prime. Addressed by role, not filename. A font resolved from a
  system path renders differently on every machine.
- **An overlay proof sheet** in `preview`, because cards are otherwise drawn
  blind and a line that overflows is found by watching the finished render.

### Added — delivery

- **`output.aspect`** — compose natively at `9:16`/`1:1`/`4:5` instead of
  centre-cropping a finished master.
- **`sections[].framing`** — `fill`, `crop` at an `x` in source pixels, or
  `window` (shrink and pad onto black). Which slice of a wide frame survives a
  vertical crop is a creative decision, and there was nowhere to put it.
- **`output.window`** — render a stretch of the song, rebased to zero, so one
  brief produces the master *and* the cutdown instead of two that drift.
- **`output.encode`** — CRF, preset, bitrate ceiling, colour tagging, audio
  bitrate and sample rate.
- **`kaleidophone kit`** and a `release` block — per-platform captions,
  chapters, timed comments, a pinned comment, a posting order. Facts derived,
  voice deliberately left open. See
  [ADR-0006](docs/decisions/0006-the-release-pack.md).
- `kaleidophone auto --aspect`.

### Fixed

- **Colour tags never reached the H.264 SPS.** Measured on ffmpeg 7.1, the
  `-color_primaries`/`-color_trc` flags set the container's `colr` box and
  leave the VUI empty, so `ffprobe` reported primaries and transfer as
  `unknown`. Now also passed via `-x264-params`, with x264's own names per
  standard.
- **A windowed render warned that the audio was longer than the video**, which
  is exactly what a window is for. Only the picture outlasting the song is
  reported now.
- **The release pack suggested pinning "the switch is at 0:00"** from a jump at
  0.53s. That's the track starting, not a moment.
- `SECURITY.md` named OpenCV as a decode path; it was removed in 0.1.0.
- Four issue/PR-template links used `../blob/main/...`, which resolves outside
  the repository.
- `cli.py`'s module docstring — what `--help` prints — listed 6 of 11
  subcommands.
- `_WorkDirectory`'s docstring cited a `--keep` flag that never existed.

### Changed

- `docs/CREATIVE-GUIDE.md`'s "label nothing" rule is now **describe nothing,
  inhabit something**. The original was learned from cutting genuinely cheesy
  data overlays and is right about those, but taken literally it forbids a
  tape readout or a DVD menu — which are not data about the song but a fiction
  the song plays inside.
- Test suite 143 → 281; coverage 89% → 90%.

## [0.1.0] — 2026-08-16

First public release.

### Fixed — correctness

- **Cuts now land on whole frames, and the render no longer drifts against
  its own audio.** `compose()` snaps every boundary onto the `1/fps` grid
  and `render_silent()` bounds each segment with `-frames:v N` instead of a
  duration in seconds. Because segments are concatenated, ffmpeg's
  truncation of a fractional frame accumulated on every cut, always in the
  same direction. Measured on a 300s/129 BPM synthetic track: 640 cuts, none
  on the frame grid, the render finishing **3.25s (78 frames) short** of the
  audio. After: 640/640 on the grid, 0.00s drift. See
  `docs/ARCHITECTURE.md`, "Frame-accurate cuts".
- **`_cut_boundaries()` used a hardcoded `1/24`** as its minimum cut length
  regardless of the brief's own `output.fps`.
- **A section with no detected beats silently became one static shot.**
  librosa returns no beats at all for a quiet passage — none in the first 11
  of 24 seconds on this repo's own demo song — so a section asking for
  `every_2_beats` got a single 8-second still with nothing said about it. It
  now falls back to a grid derived from the detected BPM and prints a note.
  The bundled demo goes from 28 cuts to 37 as a result.
- **`EDL` now refuses gaps and a non-zero start.** Under concatenation those
  don't render as gaps; they slide the entire edit off the audio.
- **`mux_audio()` warns before `-shortest` truncates** a longer stream —
  the first half of ROADMAP's remux landmark-drift guard.
- **16:9 teasers no longer hardcode 1280x720**, which silently downscaled
  the teaser of any brief rendering at 1080p or above.
- **ffmpeg's concat list now escapes apostrophes** in the work-directory
  path (e.g. a TMPDIR under `/Users/me/Dad's scratch`).

### Fixed — interface

- **The CLI reports errors as one actionable line and exits 2**, instead of
  a raw traceback that buried the carefully written message underneath. Add
  `--traceback` (or `KALEIDOPHONE_DEBUG=1`) for the full trace.
- **`kaleidophone --version`.**
- **Stations sharing one `media_dir` are scanned once**, not once per
  station — `kaleidophone auto` writes exactly that brief, so the documented
  next step used to decode every photo four times.

### Changed

- **OpenCV is no longer a dependency.** It was a ~90MB wheel used only to
  average a 64x64 thumbnail and read one video frame; Pillow and the ffmpeg
  already required now do both. Asset hue stays on the 0..180 scale the
  station presets and ADR-0004 are written against.
- **`StationConfig.duotone` is validated as `#RRGGBB`.** Those values are
  interpolated into an ffmpeg `curves=` filter string, and SECURITY.md names
  filter-graph injection as in scope.
- **Packaging is release-ready:** PyPI classifiers and project URLs, PEP 639
  license metadata, a `py.typed` marker, and a single-sourced version read
  from `kaleidophone.__version__`.
- **`numba<0.63` is pinned on x86_64 macOS only.** llvmlite ≥0.46 ships
  arm64-only macOS wheels, so on an x86_64 interpreter (a genuine Intel Mac,
  or an x86_64 Python under Rosetta) pip fell back to building LLVM from
  source and `pip install kaleidophone` failed outright.
- **Test suite: 81 → 143 tests, coverage 61% → 89%**, with the CI floor
  raised from 55 to 80. `cli.py`, `ffmpeg_pipeline.py`, `variants.py`, and
  `_ffmpeg_util.py` were all near 0%; they are now covered by asserting on
  the argv they build. pytest still never invokes ffmpeg.
- **CI actually runs.** It triggered on `main` while the only branch was
  `master`. Also adds Python 3.13 and a macOS leg for the render path.
- **GitHub Actions are pinned to commit SHAs**, with Dependabot to update
  them, plus issue/PR templates and CODEOWNERS.
- Documentation: every measured number re-measured after these changes and
  reported with the machine it was measured on; `docs/PRIOR-ART.md` added.

### Added

- `docs/case-studies/love.md` — "Iteration 2" section documenting the real
  second production round on the reference project: a replacement master
  whose landmarks drifted ~5s (why `remux` alone is unsafe there), the
  data-overlay-reads-as-kitsch lesson, three field-proven effect
  candidates (`scope_overlay`, `feedback_echo`, `punch_zoom`), and
  measured grain/denoise/CRF file-size numbers at 720p. With matching
  ROADMAP Phase 2 items and a CREATIVE-GUIDE "Learned in the field" rule.
- Initial public scaffold: `src/kaleidophone` package (audio analysis, station
  presets + curation, timeline/EDL compose, ffmpeg render pipeline,
  procedural cover art, promo-pack generation, CLI).
- `kaleidophone auto` — zero-config default mode: one song + one media folder to a
  full result, writing out the `CreativeBrief` it generated.
- `kaleidophone preview` — no-ffmpeg contact-sheet sanity check before rendering.
- `kaleidophone silent` / `kaleidophone remux` — split the expensive per-cut render from
  the cheap audio-sync step (see ADR-0001).
- `examples/demo/` — a fully synthetic, zero-personal-data end-to-end demo
  (`run_demo.sh`).
- Five ADRs (`docs/decisions/`), six `skills/` briefs, and the governance
  docs (`AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`).
- `docs/case-studies/love.md` — the reference case study this framework
  generalizes from.
- `tests/` — a pure-logic unit test suite (schema validation, cut-boundary
  and effect-conditional logic, auto-curation's empty-station guard, the
  target-hue curation fix, effect filter-string builders). Synthetic
  fixtures only, built in `tests/factories/` directly from numbers — no
  audio decode, no ffmpeg, no real media, same rule as `examples/demo/`.

### Changed

- Renamed the project from `mvideo` to `kaleidophone` — package directory,
  PyPI/CLI name, imports, and every doc, all lowercase throughout matching
  the original style. `mvideo` undersold the scope (cover art and a promo
  pack, not just a video); `kaleidophone` — Wheatstone's 1827 device that
  made sound vibrations visible — says what the pipeline actually does.
  See [ADR-0005](docs/decisions/0005-project-naming.md) for the full
  naming search, including the first pick (Sideband) turning out to
  already be taken.

### Fixed

- `timeline/compose.py`'s `_cut_boundaries()` could silently drop a
  section's true end when the last beat-derived boundary landed within one
  video frame of it, truncating the section by a fraction of a frame. Found
  writing `tests/test_compose.py`, not in a real render. Now snaps the last
  boundary back onto the section's end instead of dropping it.
- `assets/stations.py`'s `fire-leak` preset had no `duotone`, so it fell
  back to `_target_hue()`'s coarse warm-temperature guess (`15.0`) -- within
  ~2-5 hue units of `amber-room`'s and `gold-hour`'s actual duotone-derived
  hues, i.e. the same starved-station failure mode ADR-0004 already fixed
  once, recurring for a fourth preset the first fix didn't touch. Found
  writing `tests/test_stations.py`. `fire-leak` now has its own hot
  red-orange duotone.

### Known limitations (see ROADMAP.md for planned work)

- Heavy film-grain effects inflate output file size substantially at the
  default CRF (measured: a 24s/720p demo clip with grain on most cuts is
  ~185MB — see `docs/ARCHITECTURE.md`). Worth tuning per-project.
- Auto-mode's section boundaries and station cycling are simple heuristics,
  not a claim of good taste — see ADR-0004.
- Cover art and captions are deterministic/templated; AI-assisted
  alternatives are a documented, not-yet-built extension point (ADR-0002).
