# Case study: DIR SHODE

**DIR SHODE** · a collaboration, credited with Sep The Concept · November 2026 · a reel, a story,
covers and a Spotify Canvas · WebGL2, raymarched

The twenty-first release and the first raymarched one. The brief was a screenshot — a faceless figure
walking away down a night road while the town on both sides curls up and over into a tube — and a
mood: "super sick, dark, an unknown walking on a strange world", a bad trip without colour where
everything stretches, getting out of your body and fighting to stay, too late. And one rule from the
artist: **not AI; a completely animated world.**

What it proves for the framework: the contract holds for a GPU. A WebGL page under the same three
modes, a pure function of time, rendered frame by frame by the harness — only now on the Mac's GPU
through new headless Chromium. The harness is `canvas/lib/gl.js` and `--browser gpu` on the render
and still tools; the template is `canvas/pieces/template-shader`.

**What's scrubbed and why:** no collaborator's name, no lyrics, no reference image. The piece is
not in the repository: its world (a 40 KB scene shader and a 100 KB host) was its own engine, and
the song's other artist hasn't been asked. What generalises is in `lib/gl.js`. Numbers are
**measured on the release**, on an Apple-silicon Mac (M1 Pro).

## The rules

- **The world rolls up.** An SDF raymarcher in bent space: the closed part of the tube creeps toward
  him, and the strip of sky is the time left.
- **It's late.** Windows go dark in batches on every downbeat, one lamp passes per bar, the lamps
  die one per beat in the last two bars, her rose window last.
- **The bad trip.** Every two bars his mind is pulled out — a tether camera with a partial vertigo
  zoom, time smeared and stretched, taffy houses, colour draining, a double rising — and snaps back
  on the downbeat; from bar 97 there is no snap.

The reel is a trailer cut on the snaps; the story is **one take, no cuts** — a spline through 23
keys: a crane, the eye, a tumble, an orbit, a barrel roll, a corkscrew dive
([#90](../TECHNIQUES.md#90-a-one-take-camera)). Then, the same day, after "I love the world, not the
character": **first person** — your own hands with the fingers pulling long, snow and your breath,
blinks as the cuts, time never stopping, and at the end only your shadow walking on to her window
without you. That version shipped, English only, with a title pulled like taffy, one stretch per
beat ([#91](../TECHNIQUES.md#91-a-title-pulled-like-taffy)).

## The GPU

- New headless Chromium on ANGLE/Metal rendered at 0.5–0.85 fps at full quality: about 45 minutes a
  minute of video, 64–70 for the first-person version. The old headless shell falls back to
  SwiftShader, about 20× slower ([#86](../TECHNIQUES.md#86-a-raymarcher-on-the-macs-gpu)).
- `isnan()` in the shader made the whole program 7× slower on ANGLE/Metal (fast-math dropped).
- The hands' and the snow's code, merely reachable from the march, made it 5× slower everywhere,
  bisected; a second pass per sub-frame fixed it — the world writes colour and hit distance, the
  effects pass reads both ([#87](../TECHNIQUES.md#87-two-passes-from-one-source)).
- Motion blur is 12–32 sub-frames per frame ([#88](../TECHNIQUES.md#88-sub-frame-motion-blur)).
- The Canvas, rebuilt in November: into her window forever, an exact droste spiral, the ray remapped
  through the levels before the march so every level is sharp
  ([#89](../TECHNIQUES.md#89-the-droste-before-the-march)).

## Delivery

A grain-heavy picture at CRF 18 made a 566 MB reel; capped at 20 Mb/s it was 151 MB, stories at 12
Mb/s under 100 MB ([#93](../TECHNIQUES.md#93-capped-crf-for-grain)). The cuts were half a frame late
on average (a frame is the first at or after its beat), so the audio starts half a frame earlier. A
looped title overlay dropped its last frame where the window ended within half a frame
([#92](../TECHNIQUES.md#92-a-looped-overlay-keeps-its-last-frame)) — caught only by diffing the titled
delivery against the textless one, frame by frame.

## What went wrong

Three seats on the delivered files (no P0): the figure inside the Reels caption band during a crane
and out of frame in a dive (a probe now prints his head and feet per frame); two-frame flashes that
read as glitches (three frames now); a Persian title whose two words read as one; H.264 level 5.0
from x264's five reference frames (`ref=4`: level 4.1). On v3: the title touching her window,
hairlines vanishing at card size, an S cut that read as a J, a one-pixel jitter between beat states.

## What it contributed

[#86](../TECHNIQUES.md#86-a-raymarcher-on-the-macs-gpu)–[#93](../TECHNIQUES.md#93-capped-crf-for-grain),
and the shader engine: `canvas/lib/gl.js`, `--browser gpu|cpu`, and `canvas/pieces/template-shader`.
