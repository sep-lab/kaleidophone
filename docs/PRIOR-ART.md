# Prior art

"A song plus your photos becomes a video" is not a new idea. This document
is an honest look at what already exists, what those tools do that
kaleidophone doesn't, and where the remaining risk to this project's premise
sits. Same template as [Wit](https://github.com/sep-lab/Wit)'s own
`docs/PRIOR-ART.md`.

**How to read the claims here.** Everything below is **cited** (from a
tool's own public documentation or marketing) or **inferred** (a judgement
from its documented feature set). Nothing here is a **measured** side-by-side
benchmark — running one fairly would mean putting the same song and the same
photo library through each tool, and that hasn't been done. Treat this as a
map of the landscape, not a scoreboard. If something here is wrong or out of
date, that's a bug: please open an issue.

---

## The four categories

### 1. Consumer slideshow makers

iMovie, Canva, CapCut, Animoto, Google Photos "Memories", and every
phone-gallery montage feature.

**What they do well:** genuinely zero-friction. Pick photos, pick a song,
get a shareable video in under a minute, on a device you already own, with a
visual editor and no install step. For most people making most montages,
this is the correct tool and kaleidophone is not a serious alternative.

**Where they differ:** the output is a *file*, not a *recipe*. Changing one
decision means going back into a GUI timeline and doing it by hand — and
swapping a draft mix for the mastered one generally means re-exporting the
whole thing. Beat sync, where offered, is usually a fixed "sync to beat"
toggle rather than an addressable structure you can point different
treatments at. There's no equivalent of a `CreativeBrief` you can diff,
version, or hand to someone else.

### 2. Professional NLEs

Premiere Pro, DaVinci Resolve, Final Cut Pro.

**What they do well:** everything, better. Resolve's color tooling alone is
beyond anything in `render/effects.py`, and Premiere has had beat-detection
markers for years.

**Where they differ:** the interaction model. These are hours-long manual
edits by design, and the project file is a proprietary binary that doesn't
diff usefully in git. kaleidophone is not competing on capability here — it's
a different premise: *describe the edit in a small text file, regenerate the
video whenever anything changes.* An NLE is what you graduate to when you
want to place every cut yourself. (Resolve is scriptable via Python, which
narrows this gap considerably for anyone willing to write against its API —
a fair argument that this niche is smaller than it first looks.)

### 3. AI music-video / text-to-video generators

Runway, Pika, Sora, Kaiber, and the "turn your track into a video" services
built on top of them.

**What they do well:** produce imagery that doesn't exist. If you don't have
footage, or want something impossible to shoot, this is the only category
that can help.

**Where they differ:** it's not your material. The reference case study this
framework was extracted from is 400+ photos the artist actually shot, and
the entire point was that it's a real record of a real time — a
plausible-looking substitute would have defeated the purpose. Generation is
also expensive and slow per frame at multi-minute lengths, and typically
non-deterministic, which is incompatible with the cheap-resync workflow in
[ADR-0001](decisions/0001-version-the-brief-not-the-render.md). See
[ADR-0002](decisions/0002-deterministic-edit-engine.md) for the full
argument, including what evidence would overturn it.

### 4. Programmatic / code-driven video

MoviePy, Remotion, FFmpeg scripts people write by hand, Blender's VSE,
`ffmpeg-python`.

**This is the closest neighbourhood, and the honest comparison.**

- **MoviePy** — a Python video library. More general than kaleidophone, and
  the obvious thing to build this on. kaleidophone deliberately doesn't
  (see [ADR-0002](decisions/0002-deterministic-edit-engine.md)): it shells
  out to the `ffmpeg` binary instead. That's a real tradeoff — a Python API
  is nicer to compose against than argv strings.
- **Remotion** — React components as video frames, with a genuinely
  excellent preview story. Closest in spirit to "the video is derived from
  source you version." Different ecosystem (Node/React), and aimed more at
  programmatic/data-driven video than at cutting a photo library to a song.
- **Hand-rolled ffmpeg scripts** — what most people in this space actually
  do, and what kaleidophone effectively is a structured version of. The
  honest framing: this project is one person's ffmpeg pipeline, given a
  schema, a beat-aware timeline model, and privacy guardrails.

---

## What kaleidophone actually claims to add

Narrowly, and only against category 4:

1. **A versionable brief as the single source of truth**, with everything
   else — EDL, video, teasers, thumbnails, cover art, promo pack — derived
   and rebuildable ([ADR-0001](decisions/0001-version-the-brief-not-the-render.md)).
2. **An explicit cheap/expensive split.** Approving the edit and re-syncing
   audio are different operations, and the second doesn't re-run the first.
   This exists because the workflow it serves (draft mp3 → approve edit →
   mastered wave) is the actual working pattern it was extracted from.
3. **Frame-accurate beat sync that is tested rather than asserted** — see
   `docs/ARCHITECTURE.md`, "Frame-accurate cuts", including the drift this
   project shipped with before it was measured.
4. **Cover art and a promo pack from the same audio analysis**, so one
   analysis pass feeds three outputs.
5. **Privacy as an enforced property, not a policy.** No real media or
   personal path can enter the repo; CI refuses it
   ([ADR-0003](decisions/0003-public-framework-private-assets.md)).

## Risks to this project's premise that remain unanswered

Stated plainly, because a prior-art doc that only flatters its own project
is worthless:

- **The niche may be genuinely small.** "Wants a beat-synced video from
  their own photos, is comfortable in a terminal, and wants it reproducible"
  is a narrow intersection. Categories 1 and 2 cover most people.
- **Proven on one project.** Everything here generalizes from a single case
  study. A second independent one is the highest-value contribution on the
  roadmap for exactly this reason.
- **Resolve's Python API is a real alternative** for the scripting-inclined,
  with vastly better rendering behind it.
- **The aesthetic is opinionated by default.** Vintage/grainy/loopish is the
  starting point, not a preset. That's deliberate
  ([docs/CREATIVE-GUIDE.md](CREATIVE-GUIDE.md)) and it will be wrong for
  plenty of songs.
- **No GUI, ever** — a documented boundary
  ([ROADMAP.md](ROADMAP.md), "Explicitly not planned"), and a real ceiling
  on who this can serve.

---

## Visualizers and creative-coding tools (December 2026)

What a December 2026 audit found kaleidophone has no answer to, and where each
gap is planned. Licences are as each project states them (**cited**: the links
below). What to borrow, and how it fits a deterministic render to a file, are
judgements (**inferred**).

| Tool or family | What it does that kaleidophone does not | What to take | Where |
|---|---|---|---|
| MilkDrop presets: [Butterchurn](https://github.com/jberg/butterchurn) (MIT), [projectM](https://github.com/projectM-visualizer/projectm) (LGPL-2.1) | per-frame warp and feedback; a very large preset library | a spike as a stateful canvas piece; preset licences are unknown | M9 |
| [ISF](https://isf.video) and Shadertoy conventions | a shared shader library with image and audio inputs | an ISF loader; refuse NonCommercial shaders | M9 |
| [Hydra](https://github.com/hydra-synth/hydra) (AGPL-3.0) | a chainable video-synth grammar with feedback | our own chain, written fresh | M6 |
| [Synesthesia](https://synesthesia.live) (commercial) | energy-driven clocks, beat oscillators, intensity and presence | the same ideas as `canvas/lib` primitives | M6 |
| TouchDesigner, Notch, Resolume, VDMX, vvvv, Max/Jitter | live node graphs with modulation routing | the routing idea only | M6 |
| [three.js](https://github.com/mrdoob/three.js) (MIT), Blender, Houdini | meshes, instancing, GPU particles, lighting | instancing first, then three.js; Blender would be a new engine | M2, M9 |
| Depth models, such as [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) (small: Apache-2.0; larger: NonCommercial) | parallax through a single photo | the small model, run offline, as an input file | M9 |
| ffmpeg's `showcqt`, `showwaves`, `avectorscope` | spectrum and scope layers | the idea, drawn from a lane in the song pack | M7 |
| Baked-audio systems (Unreal's offline analysis, Blender's sound baking) | analysis done before the render | already here as the song pack; only a spectrum lane is missing | M7 |
| [Remotion](https://www.remotion.dev) (its own licence), Motion Canvas | word-timed caption data and paging, audio helpers | the caption data shape and paging rules, not the engine | M11a |
| Specterr, Renderforest, CapCut auto lyrics, Neural Frames | lyric and spectrum templates; stems driving parameters | the lyric styles and a `modulate:` block | M11, M6 |
| `.cube` colour tables | one look across cover, video and loop | tables generated in code | M2 |
| GPU reaction-diffusion and fluids | simulated growth | only after a determinism spike | M9 |
| Datamosh and optical flow | motion-vector smears | not scheduled | [BACKLOG](BACKLOG.md) |
| Generated video (Veo, Kling, LTX) | footage that never existed | opt-in input assets, disclosed, never the default | M9 |

**The missing categories, by how much they would change the next releases**
(**inferred**): word-timed lyrics; images and colour tables in shaders; one
audio-to-parameter layer; spectrum and scope data; particles and 3D; a shared
shader library; depth parallax; feedback engines.

---

## Looked at and not adopted (December 2026)

Recorded so the same proposals don't come back without new evidence. Each is
**inferred** (a judgement) unless a source is named.

- **Live-first VJ and node tools** (TouchDesigner, Notch, Resolume, VDMX, vvvv,
  Max/Jitter). Built for performance, not for a deterministic file render. The
  idea worth borrowing is routing audio to parameters.
- **Hydra's code.** Licensed AGPL-3.0 (**cited**:
  [LICENSE](https://github.com/hydra-synth/hydra/blob/main/LICENSE)), so only
  the chaining idea is borrowed, written fresh.
- **ffmpeg's audio visualisers** (`showcqt`, `showwaves`) as layers. They read
  the audio stream, and pictures here react to the song pack, never the audio
  ([ADR-0007](decisions/0007-three-engines-one-contract.md)).
- **Speech recognition for lyrics.** Transcription failed on fast Persian
  ([TECHNIQUES #48](TECHNIQUES.md#48-lyric-map-from-stem)); the plan is to
  align text the artist already has.
- **Montreal Forced Aligner** for Persian lyrics: its model list has no Persian
  (**cited**: [MFA acoustic models](https://mfa-models.readthedocs.io/en/latest/acoustic/index.html)).
  **aeneas**: AGPL-3.0 and no release since 2017
  (**cited**: [PyPI](https://pypi.org/project/aeneas/)). **stable-ts**:
  development is paused indefinitely (**cited**:
  [README](https://github.com/jianfch/stable-ts)).
- **Screencast or WebCodecs capture** in the canvas harness. Moving frames out
  of the browser is unlikely to be the bottleneck next to encoding them, so a
  capture redesign waits for a profile that shows it is.
- **Local video generation** on an M1. Too slow to be part of a release night.
