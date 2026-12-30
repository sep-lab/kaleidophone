# Backlog

What a December 2026 gap audit found, and what is still to do about it. The
[roadmap](ROADMAP.md) says when; this page says what, including work that no
milestone holds yet. Items are judgements (**inferred**) unless a file or
source is named. Speed gains are not quoted here: [BENCHMARKS.md](BENCHMARKS.md)
is where a number gets measured. Tick an item when it ships.

**P0** can hurt a release or leak something · **P1** changes the next releases ·
**P2** worth doing, later · **P3** recorded so it is not lost.

## The goals the audit was asked about

| Goal | Where it is handled |
|---|---|
| Find the gaps | this page |
| Speed, and a faster release night | M1, M3, the draft preset in M2 |
| Use fewer tokens | M12 (mostly landed); measure with `benchmarks/tokens.py` |
| New engines and visualizers for music videos | M2, M6, M7, M9 |
| Cover art | M5 (motion art), M8, footage covers below; M10 fixed the bugs |
| Release notes and the release kit | M8 |
| Persian lyrics on video, matched to the song | M11a, M11b, M11c (M10's safety work has landed) |
| No two releases alike (the 0.5 arc) | M4, M6, M9 |
| Compare with open-source and industry visualizers | [PRIOR-ART.md](PRIOR-ART.md), "Visualizers and creative-coding tools" |

## Top priorities

1. Make `song.bpm` move the beats (M13).
2. Flash-check deliveries made from the `--dry-run` script (M10).
3. Switch to the native toolchain and record both baselines and the worker knee (M1).
4. Line-timed Persian lyrics: tap, snap, proof (M11a).
5. Word highlight by aligning the artist's own text (M11b).
6. A song map with sections and chorus windows (M13).
7. Images and colour tables into shaders (M2).
8. A dated release sheet and a metadata sheet (M8).
9. Not yet scheduled: a GPU path for footage, and the browser update with new golden frames.

## Not in any milestone yet

- [ ] **P1** A GPU path for footage frames. Likely the biggest speed-up for footage reels.
- [ ] **P1** Update the pinned Playwright and Chromium in their own change, re-recording the golden frames.
- [ ] **P2** Filter-graph effects that react inside a cut (the open effect candidates in the roadmap's Phase 2).
- [ ] **P2** Cover candidates for footage releases: a contact sheet of graded frames.
- [ ] **P2** Split the canvas-piece and release-kit skills into a core and reference files.
- [ ] **P2** A release audit command and one shared brief for the three review seats.
- [ ] **P2** Raw pixel capture from the browser, to drop a second lossy encode.
- [ ] **P2** When a task needs files outside the repository (transcripts, sibling repositories, temporary folders), give agents a short digest instead.
- [ ] **P3** Read-ahead and write-behind threads in the frame engine, after measuring.
- [ ] **P3** Notes and pitch from stems (basic-pitch, PESTO or torchcrepe).
- [ ] **P3** Optical-flow smears and datamosh.
- [ ] **P3** Lazy imports to start the command line faster.
- [ ] **P3** Key, chord and mood detection: not now. Strong models carry NonCommercial or AGPL terms, and 12-tone models are likely to misread Persian modes.

## By milestone

### M1 · The Mac is the studio

Ticked items landed in [pull request 96](https://github.com/sep-lab/kaleidophone/pull/96). Also owed: lossless renders match by `framemd5` beyond the one template checked so far, and delivered audio by loudness and true peak, across the two toolchains.

- [x] **P1** `doctor` reports a translated x86_64 Python, ffmpeg or node on an arm64 Mac; the native toolchain unblocks modern audio models.
- [x] **P1** The canvas encoder picks a native ffmpeg (a `KALEIDOPHONE_FFMPEG` override) and records which one in the render sidecar.
- [x] **P1** `-filter_threads 1` in the canvas encoder, after checking the output is identical.
- [x] **P1** Canvas workers pinned per piece, never derived from load; remove the hard-coded count from the command and the skill.
- [ ] **P1** Benchmark baselines on both toolchains, including the shader and photo templates; find the worker knee and whether the single node driver sets it.
- [x] **P2** The profile separates drawing from capture and counts child CPU time.
- [x] **P2** A development script that totals the usage fields of local session transcripts and never reads message text.

### M10 · Safe by default

Ticked items landed in [pull request 97](https://github.com/sep-lab/kaleidophone/pull/97).

- [ ] **P1** A delivery made from the `--dry-run` script on another machine is not flash-checked.
- [ ] **P3** The one-script check reads the title only, not the lettering on the artwork, and warns rather than refuses.
- [x] **P0** The automatic brief's strobe stays at or below three flashes a second; every delivery is flash-checked; Spotify Canvas and Apple motion files are refused if they fail.
- [x] **P0** Lyric files are refused by `.gitignore`, the media guard, CI and the pre-push hook; overlay warnings never print the line.
- [x] **P1** Persian text never draws as empty boxes: switch to the `persian` font or refuse.
- [x] **P1** Each line takes its direction from its majority script.
- [x] **P1** A platform safe box in Python (today only the canvas has one), used by overlay width checks.
- [x] **P1** The procedural cover stops darkening its edges and writes a PNG master; caption lengths are checked; the flat-colour pad is built.
- [x] **P2** One script on the artwork and no provenance manifest become checks.

### M11a · Lyrics, lines (no model)

By default tools and agents see a path and line numbers, never the words. A release may opt in to let the main agent on the artist's own machine read them; subagents, cloud sessions, logs and commits never do.

- [ ] **P1** A private `lyrics/1` file on the song's clock, tied to the master's hash, with display and alignment text kept apart and word records shaped like Remotion captions.
- [ ] **P1** One Persian normaliser, shared with the deny-list check, keeping the half-space inside a word.
- [ ] **P1** `lyrics tap`, `snap` to vocal-stem onsets and `propose` from voice phrases, using the song pack's stem or `lipsync.voice_activity`; the pass is kept so a new master can re-derive timing.
- [ ] **P1** `lyrics check`: text lint, plus reading speed, duration, line length, safe frame and contrast on real frames.
- [ ] **P1** A balanced two-line breaker.
- [ ] **P1** `lyrics cards` and `lyrics proof` (timing image, flagged words, small animatic) on top of the existing timed cards, which already draw Persian; drawn with Pillow, since the native ffmpeg has no subtitle filter.
- [ ] **P1** Invented-Persian fixtures; synthetic twins never carry a real song's line windows or word counts.
- [ ] **P2** One `lyrics:` block in a brief instead of an overlay per line.

### M11b · Lyrics, words

ADR-0008 comes first: model-made timings are analysis. Only Apache, MIT or CC-BY weights decide anything delivered. No published accuracy figure exists for sung Persian, so the bench decides.

- [ ] **P1** Align the artist's own text with `ctc-forced-aligner` (from its git repository, not the PyPI name) and an Apache-2.0 Persian wav2vec2 model, inside each tapped line, on the session's vocal stem; WhisperX's `align()` is the reference.
- [ ] **P1** Latin runs in a Persian line go to an English model; mixed lines are expected to break the span step otherwise.
- [ ] **P1** Word ends from the voice level, onsets refined on the stem, and the aligner's constant early or late bias removed; DAW pitch notes optional.
- [ ] **P1** Each word gets a confidence from agreement between the aligner, the taps and a second model; `lyrics proof` flags the weak ones for the artist to nudge. `events.lyrics` carries time, confidence, line and word number, never text.
- [ ] **P1** Lyric tests: CI runs without models (normaliser, snap, writers, line breaker, safe box, per-word pixel identity, a mixed-direction golden); model tests are opt-in; logs from a path-mode run hold no Persian text; `lyrics bench` reports mean and median error, the 90th percentile and the share within 0.1 s and 0.3 s.
- [ ] **P1** `align`, `shift` after a master swap, `export` (SRT, VTT, TTML, LRC) and times-only `events.lyrics` in the song pack.
- [ ] **P1** A bench on synthetic Persian made sung and on private songs (totals only), where planted errors must be flagged.
- [ ] **P2** Second opinions to test: a second native Persian CTC model, Omnilingual ASR CTC, Whisper alignment to known text; NeMo only if those fail.
- [ ] **P2** NonCommercial models only as a local second opinion.
- [ ] **P2** Ask for a dry lead stem from before reverb, with doubles separate.
- [ ] **P2** Run alignment in an arm64 environment; move to ONNX with a small NumPy decoder only after the spike.
- [ ] **P2** Highlight whole words only; splitting inside a word breaks the joined script.
- [ ] **P2** One lyric layer for all three engines, composited after the reframe.

### M11c · Lyrics, kinetic Persian

- [ ] **P2** `canvas/lib/lyric.js` with the direction set and a mixed-direction golden first: Persian on canvas is less proven than TECHNIQUES #26 suggests.
- [ ] **P2** Kashida stretch on held notes, word pop, right-to-left sweep, weight pulse, dots-first erosion; never prefixes, typewriter reveals or letter tracking.
- [ ] **P2** Persian titles written stroke by stroke (issue 65).

### M12 · The agent front door

Ticked items landed in [pull request 95](https://github.com/sep-lab/kaleidophone/pull/95). `AGENTS.md` ("Spending tokens") records what was measured: agent fan-out cost most, command output next, reading docs little.

- [ ] **P1** Measure token use for a release run before and after, with `benchmarks/tokens.py`.
- [x] **P1** Short `--json` results, logs in files, `pack-info`, and `status <release folder>` saying which stage a release reached and what is next.
- [x] **P1** Budgets in `AGENTS.md`: few agents, lean review seats, model and effort per seat, waited-on commands under about four minutes.
- [ ] **P2** Add the rule not to switch model or effort in the middle of a session; fork instead.
- [x] **P1** Claude Code cannot see the stage skills from a clone (only `.agents/skills` is linked): add a tracked `.claude/skills` link.
- [x] **P1** A short router skill checked against the code, and the doc-versus-code tests extended to `skills/` and `commands/`, so facts are not retyped and cannot drift.
- [x] **P1** A one-command local preflight that mirrors most of CI; `scripts/preflight.sh` names what it leaves out.
- [x] **P2** A technique index; the technique file is close to what one read can hold.
- [ ] **P2** The configuration schema split behind an index; a contents block in `canvas/README.md`.
- [x] **P2** README says `best` can be Fable; the audit read the current model docs as making it the same as `opus`. Re-check and correct.
- [ ] **P2** Link this backlog from `AGENTS.md`.
- [x] **P2** Contact sheets from `still.mjs`, for clearer review more than saving tokens.
- [ ] **P3** Do not spend effort on doc size or local caption drafting to save tokens: neither is a large cost, and tool output caps bound the worst case. When estimating, count fewer than four characters per token.

### M13 · The song map

- [ ] **P0** `song.bpm` changes the number but not the beats the edit is cut on.
- [ ] **P1** Measure beat accuracy (issue 49): librosa, the fixed grid and Beat This!, including librosa's late beats.
- [ ] **P1** Tracked beats in the pack when the fixed grid drifts on a changing tempo; the edit stays on its own beats.
- [ ] **P1** Sections, chorus and loop windows snapped to downbeats, vocal phrase windows, and a one-screen `songmap`.
- [ ] **P2** An analysis cache that records its inputs and model versions.
- [ ] **P2** Optional vocal separation for songs without a DAW session.
- [ ] **P2** The audio-analysis skill documents `envelope` and the song pack.

### M2 · Six pieces and the Lib Lab

- [ ] **P1** The usage example at the top of `canvas/lib/gl.js` does not match `glAccumulate`.
- [ ] **P1** Images and 3D colour tables into shaders, so one `.cube` look serves cover, reel and Canvas; this also moves the photo darkroom to the GPU.
- [ ] **P2** Instancing for particles.
- [ ] **P2** Fewer motion-blur samples when the camera is still.
- [ ] **P2** A draft preset (half size, hardware encoder, marked draft, refused by delivery).
- [ ] **P2** A repeat check that GPU pixel hashes hold.
- [ ] **P3** Before adding texture or colour-table calls to `gl.js`, agree one design with the texture module and post-process pass the 0.5 arc already plans for M5 and M6.

### M3 · deliver v2

- [ ] **P1** Audio encoded and measured once per cut; parallel reframes; unchanged renders reused.
- [ ] **P2** Cuts given in bars, gain detection for float masters, Apple's AAC encoder measured against ffmpeg's.
- [ ] **P2** Filter graph: parallel cuts, forced keyframes, stills decoded once.
- [ ] **P2** A faster layer compositor.

### M4 · Atlas and Deck

- [ ] **P2** Add the droste ending to the house-look ban list and change a template so it no longer uses it (two of the three templates default to it).

### M5 · Loops and editions

- [ ] **P2** Apple motion art from a cover draw, with a first-frame check; `loop-check` accepts ProRes. Canvas loop mode from the song map.

### M6 · Never the same twice

- [ ] **P2** Energy clocks in `canvas/lib` (unfrozen pieces only).
- [ ] **P2** Audio-to-parameter routes with a Python twin and a `modulate:` block.
- [ ] **P2** A feedback and video-synth chain written fresh.

### M7 · One tag

- [ ] **P2** A compact spectrum and waveform lane in the pack, scope layers from it, and a scrub preview page.

### M8 · Kit v2

- [ ] **P1** A dated release sheet from the release date and delivery manifest. Facts it must hold: [Spotify stopped new Clips uploads in June 2026](https://support.spotify.com/us/artists/article/clips/) (**cited**).
- [ ] **P1** A metadata sheet with a lint: ISRC, UPC, explicit flag, languages, credit roles, AI disclosure including Apple's Transparency Tags.
- [ ] **P2** A pitch draft, thumbnail candidates, and an English or Persian title lockup.
- [ ] **P2** Lyric deliverables: subtitles for YouTube, TTML only if the distributor passes it on, Musixmatch for Spotify and Instagram. A Spotify Canvas is not a lyric surface.
- [ ] **P3** A press one-sheet, a release page and liner notes made from the release folder.
- [ ] **P2** Fold the older promo pack into `kit`; rewrite the stale cover-art and promo skills.

### M9 · New worlds

- [ ] **P2** Depth parallax from a photo, after an ADR-0007 amendment; hand-painted depth first, and only the Apache-2.0 small depth model.
- [ ] **P2** Opt-in generated plates as hashed inputs.
- [ ] **P2** An ISF shader host, with existing renderers as reference; refuse NonCommercial shaders.
- [ ] **P3** A Butterchurn (MilkDrop) spike.
- [ ] **P3** Meshes and 3D through three.js.
- [ ] **P3** WebGPU: extend `gl.js` for now; a compute lane only after a two-backend hash spike, with a live fallback; it brings no determinism gain.
- [ ] **P3** Fluid and reaction-diffusion only after a determinism spike.

### Scene pieces (0.6.0)

What the review of [pull request 101](https://github.com/sep-lab/kaleidophone/pull/101) left for later. What could spoil a film is fixed there.

- [ ] **P2** The line for the graphics chip: a machine that sleeps while a page looks for a slot can let one page too many draw; after waking, check that the door is still one's own.
- [ ] **P2** The same line: a slot is given back by its name, so after a tidy-up it can be another render's; remove it only while it names this process.
- [ ] **P2** `film.mjs --redo all`, stopped, starts again from the first part; it should go on with the parts that aren't of this version yet.
- [ ] **P2** `film.mjs --out` with the name of a folder fails after the last part is drawn; refuse it before the first, as `render.mjs` does.
- [ ] **P2** Two `film.mjs` runs on one film draw every part twice and write over each other's `film.json`; one of them should be refused.
- [ ] **P2** `film.mjs` passes on neither `--keys`, `--key-times` nor `--photo`, and its sidecar counts the first part's chip resets only.
- [ ] **P2** `doors.mjs` takes a render as long as the loop for the loop, wherever it starts (`--t0`), and names the wrong `sound` for it; of an `--out-fps` film it measures the wrong pictures. Refuse both.
- [ ] **P2** No command reads the `sound` list of a film opened at another door: `deliver` takes one `silent_start`.
- [ ] **P2** `render.mjs --endings` draws its check pages without standing in line for the graphics chip.

### A piece that listens (0.7.0)

- [ ] **P1** What somebody said, as a film: keep the words an ear heard, not the sound, as a small file, and let `render.mjs` draw the piece from it at full size (`__hear` is the page's half of that).
- [ ] **P2** A name as a film, from one command: the piece, a word and an hour in `--flags`, and a stretch of the song, made and checked on the artist's machine.
- [ ] **P2** `template-listen`: the smallest scene that hears, to start one from.
- [ ] **P2** `pieces/sep-mix` joins five of the six films; the sixth has its own door (a pigeon is in all of them).
- [ ] **P2** `phone-check` knows one rung of one kind of network; measure what a platform really sends and give each its own, dated like `kaleidophone platforms`.
- [ ] **P3** The ear hears how loud, not how high: pitch as a second line of the live score.

## Rules a Persian lyric video must follow

No lyric engine exists yet; these are what it will be checked against. Netflix
publishes no Persian guide that the audit found, so its Arabic one is the
nearest source.

1. **Right to left, shaped, never reversed.** Latin words and digits run left to
   right inside the line. A reveal sweeps a mask over the shaped line, never
   prefixes ([TECHNIQUES #15](TECHNIQUES.md#15-rtl-title-erosion); **cited**:
   W3C Arabic and Persian Layout Requirements).
2. **Break only at spaces**, at most two lines, bottom-heavy, and never between
   adjective and noun, preposition and noun, or number and noun (**cited**:
   Netflix Arabic Timed Text Style Guide).
3. **Keep the half-space (U+200C)** between a prefix or suffix and its stem; a
   plain space splits one word in two (**cited**: W3C, as above).
4. **Stay inside the 9:16 safe box** in [PLATFORMS.md](PLATFORMS.md). Far fewer
   Persian characters fit a line than on a landscape screen. Reading-speed and
   duration limits written for speech will be broken by singing, so treat them
   as warnings.
5. **Contrast against the real footage** on every frame (**cited**: WCAG 1.4.3);
   add a plate, outline or shadow when a frame fails, and no italics.

## Only the artist can do these

- Switch the Mac to the native toolchain and rebuild the Python environment.
- Turn the pre-push hook on in each clone ([CONTRIBUTING.md](../CONTRIBUTING.md)).
- Install this repository's plugin, and update release skills kept elsewhere.
- Choose two or three songs for the private lyric bench; keep text and stems
  outside the repository.
- Ask the distributor whether word-timed lyrics reach Apple, and try one
  Persian line in Musixmatch.
- Approve the GitHub milestones and issues for M10 to M13.

## Risks to keep watching

- Accuracy of alignment on sung Persian is unknown until the bench runs.
- Lossy canvas output depends on the worker count, so a changed count changes
  the film.
- Model licences and weights drift: record each model's hash and licence.
- Lyric text can reach a transcript or a log through any new warning message.
