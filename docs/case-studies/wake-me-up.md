# Case study: WAKE ME UP BEFORE I CHANGE AGAIN

**WAKE ME UP BEFORE I CHANGE AGAIN** · Sep The Concept · October 2026 · 9:14 · canvas 2D made of
one film photograph

The sixteenth release and the eighth canvas piece. A dark, psychedelic track at a flat level with a
70-second fade, and an idea from the artist: falling again and again, a billion times, for a light
that is only an illusion. The cover — his own film photograph of a slit of light, with a light-leak
italic title — was loved at once. The first videos were not.

What it proves for the framework: the medium is a choice the artist makes, and no review seat can
make it for him. The four kinds of checks caught real bugs in both versions; none of them caught that
v1's whole visual language was wrong for this song. v2 built the film out of the photograph, and the
photograph engine is now `canvas/lib/photo.js` with a template that runs its three engines
(`canvas/pieces/template-photo`).

**What's scrubbed and why:** no lyrics, no words of his about the night the song was made, no file
name of the scan. The piece itself is not in the repository: it was built on a small lib of its own
(the release session couldn't install the repository's), and its page holds the photograph. What it
taught is in `canvas/lib/photo.js` and the photo template, which run on a synthetic negative.
Numbers are **measured on the release**.

## v1: the line-art droste (rejected)

A 9:16 shaft of nested photo prints with cream paper borders, a figure falling through them, a count
to a billion, and a 30-second hook reel with captions under an edit timeline
([#77](../TECHNIQUES.md#77-an-edit-timeline)). The border passing the frame's edges was the "through
the paper" moment, on the seam; the light never moved, everything else fell. His answer: try again
with completely different versions.

## v2: the photograph as the material

Three directions, each built from the scan alone — every picture a print of it, cropped and
developed at init in a darkroom version ([#72](../TECHNIQUES.md#72-the-photograph-printed)):

- **THE STRIP** — the photograph on a roll of 35 mm film through a projector gate: the same frame
  printed differently a billion times, the claw pulling down on the beat, running free and burning
  when the song is hot ([#74](../TECHNIQUES.md#74-the-claw)), cut on the falls between a close-up, the
  gate and a wall of five rolls.
- **THE MELT** — pixel sorting as a pure function of time: the light sinks through the picture every
  four bars ([#75](../TECHNIQUES.md#75-pixel-sorting-as-a-pure-function-of-time)).
- **THE WINDOW** — a photographic droste into the light
  ([#76](../TECHNIQUES.md#76-a-photographic-droste)).

He picked the strip ("the roll camera one, cook it more"); the cooked strip shipped. The song's rms
is flat, so everything that answers the music reads song-relative heat
([#73](../TECHNIQUES.md#73-song-relative-heat)). The ending: the roll settles onto a whole frame over
the fade, the billionth frame scorches and burns through to the bulb, and the bulb goes out.

## Render and delivery

Built in the cloud as base64 heredocs through a shell on the artist's Mac (the folder grant and the
repository install were both refused in that session), rendered there in about 420 s with six
workers (32 fps), delivered by stream copy with the Mac's AAC encoder. A loop cut from the film by
stream copy came out 14 frames short — `-ss` seeks to the keyframe before the time — so loops render
on their own.

## What went wrong

- v1's one review seat caught a print's black fill erasing the deeper levels, a counter off the top
  of a square cover, a one-frame count flicker, an orbit not closing at the loop's seam, and captions
  drawn under the ending's black overlay. What no seat caught, the artist did: the medium.
- v2's seat caught the final burn invisible (the picture's lamp also lit the bulb behind the burn),
  the roll stopping mid-pull-down and a frame above the gate, the short loop above, and a
  `set -o pipefail` script killed silently by `awk … exit` on an `ffprobe` pipe.

## What it contributed

[#72](../TECHNIQUES.md#72-the-photograph-printed)–[#77](../TECHNIQUES.md#77-an-edit-timeline): the
photograph printed, song-relative heat, the claw, pixel sorting as a pure function of time, a
photographic droste, an edit timeline. And a rule for the next release: when he loves a photograph,
build the video out of the photograph.
