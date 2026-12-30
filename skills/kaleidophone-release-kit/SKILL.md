---
name: kaleidophone-release-kit
description: Cut a release's whole deliverable set (full film, reel, stories, covers, carousel, captions) from one silent render, with a delivery sheet and kaleidophone deliver. Use when a picture is rendered by any engine and the release needs its files, when planning cut points and keyframes before a render, or when writing or debugging a delivery sheet.
---

# kaleidophone: the release kit

A release is one picture and many files. Render the film **once**, silent,
with a keyframe forced at every planned cut. Every deliverable is then a
stream-copied slice of it with its window of the master muxed underneath: no
second encode of the picture, frame-identical to the film (#41). The same
delivery step closes all three engines (ADR-0007), and it runs where the
master lives. `#N` is a technique in `docs/TECHNIQUES.md`.

## The matrix

Agree it with the artist before anything renders — it decides where the
keyframes go.

| Deliverable | Comes from | Get right |
|---|---|---|
| Full film | a cut from 0 to the end | it ends on the song's real ending |
| Reel | a cut; the loudest minute is in the song pack (`loudest`) | its first frame is its cover, so it opens on a signature card, not text over a face (#16). Decide whether it loops (below) |
| Stories | shorter cuts, whole phrases | SAME AS YOU: three 8-bar stories, 16 s each at 120 BPM |
| Spotify Canvas (optional) | a short cut with `platform: spotify-canvas` (3–8 s, delivered with no audio stream) — or its own loop render. **576×1024**, exactly 9:16 (608×1080 is 76:135 and was refused as "the wrong ratio"; 1080×1920 is over the 1080 px height Spotify asks for), **at most 7.96 s**, square pixels, no text, no singing mouth, no flash. Check it before upload: `kaleidophone loop-check file.mp4 --platform canvas` | every release since 2026-10-31 ([covers-and-canvases.md](../../docs/case-studies/covers-and-canvases.md)): a rule per Canvas, a seam under the file's own steps, no brightness jump of 25/255 |
| Covers | the piece's own draw code (`still.mjs --cover all`), a frame-program still (a mean face, a slit-scan with the face held), or `kaleidophone cover` for a brief | square and portrait masters, an avatar, variants (#31, #51, #54); the sheet's `covers` sizes the square master for every platform |
| Carousel | stills from the same draw code | the frame's own aspect, or a crop band in the cover code (#31) |
| Captions | the copy pack, `kaleidophone kit`, then `/kaleidophone:caption` | the facts derived, the voice the artist's (ADR-0006) |

**A reel that loops** ends on its own first frame, and the piece has to be
built for it: SAME AS YOU runs its rain and ink clocks on the reel's end clock
before bar 1, and on the delivered reel frame 0 ≡ frame 1733 (#40). Its audio
wants click guards only — `deliver`'s defaults, 5 ms in and 15 ms out: an
unfaded story ended on a −22 dBFS step, a click on every loop. A reel that
doesn't loop wants a real fade-out: ( - ) and MIKONAMET faded 1.5 s.

**Two openings.** A loop can be entered at any bar, so one render gives two
reels: the one for the people who know the artist starts where the piece starts,
the one for strangers where the film is at its strongest. For a scene piece
`node tools/doors.mjs film.mp4` (in `canvas/`) measures every bar line, and
`--open <beat> --out film_b.mp4` writes the second film losslessly; its sidecar's
`sound` says which two stretches of the song go under it, in order (#103).

**The song is never cut** (#116). Pictures may come from anywhere in the film;
under every reel, trial and Short lies one uncut stretch of the song, whatever
its length. Bars that jump, even on the bar line and without a click, are heard
by everybody who knows it, the artist first. Prove it on the finished files:

```bash
kaleidophone one-piece *_reel.mp4 *_short.mp4 --song Song.wav     # exit 3 and the place, when one was cut
```

**Look at what a phone gets** (#117) before the artist does, for anything with
grain, salt, rain, fur or stars in it: `kaleidophone phone-check reel.mp4 --sheet
weak.jpg` presses it like a platform on a phone network and shows the weakest
seconds beside the film. The number says where to look; the eye decides.

**The signature card** (#16) is 1.6–2.4 s of title over the resting subject.
Instagram takes a reel's first frame as its cover, so the card is the cover.
Render it as its own short segment and let `deliver` put it in front of the
film, so the full film never carries a mid-film title — SHOULD I ?'s was a
48-frame segment (51–53 s) in front of the film from its keyframe at 53 s.

## Cut points: on the bar, on the frame, on a keyframe

- **Bars first.** A cut that starts on a downbeat starts where the music
  does; windows are `downbeat + k × bar` from the song pack.
- **Frames second.** Every `t0` and `video_from` has to be a whole frame at the
  sheet's `fps`. 26.25 s is frame 630 at 24 fps; 26.26 s isn't a frame, and
  `deliver` refuses it and names the two nearest.
- **Keyframes third.** A stream-copied cut can only start on a keyframe, and
  should end on one: `-frames:v` counts packets in decode order, so a cut that
  ends mid-GOP can come out with its last frame out of order.
- **The render has its own clock.** `t0`, `dur` and `video_from` are on it;
  the audio is read from `silent_start + t0`. A render from song time 0
  needs no `silent_start`. A windowed one (a stateful piece's reel, a brief's
  `output.window`) gives the song time of its first frame, and one that
  starts *before* the song gives a negative `silent_start` and gets a silent
  head. When `kaleidophone master-check` finds a new master is the same
  material sitting earlier or later (its `offset` verdict, exit 5), it prints
  the `silent_start` to use instead of re-rendering — negative when the new
  master sits earlier.

Write the sheet before the render. `--dry-run` needs neither the picture nor
the WAV, and its header is the keyframe list:

```bash
kaleidophone deliver delivery.yaml --dry-run | grep force_key_frames
#   -force_key_frames 0,51,53,114,129,182
```

| Engine | How it gets keyframes at those points |
|---|---|
| Canvas | `render.mjs --keys`, in frame numbers of the render window (seconds × fps from `--t0`): 53 s → 1272 at 24 fps. Record them in `piece.json` `keyframes` |
| Frame programs | start a `RenderJob` at each point: every part is its own encode and opens on a keyframe, and `job_parts()` joins jobs that tile |
| Filter graphs | `kaleidophone silent` doesn't force keyframes. Render each vertical as its own windowed brief (`output.window`, as `/kaleidophone:release` does), or re-encode the silent render once with the printed list |

`deliver` checks every keyframe with ffprobe before a minute of encoding is
spent, and prints the list to re-render with if one is missing.

## The delivery sheet

Its own YAML file, not a block in the brief: it describes cuts of a finished
silent render, which may not have come from a brief at all. Every field,
default and rule is in `docs/CONFIG-SCHEMA.md`, "The delivery sheet".

```yaml
silent: _work/full_silent.mp4        # the one render -- this one from song time 0 (else silent_start)
audio: Song.wav                      # the master; relative paths resolve against this file's folder
fps: 24
gain: {mode: auto, start_db: -2.5}   # a limited master -- see "Gain"
cuts:
  - {out: SONG_full.mp4,  t0: 0,   dur: 182}
  - {out: SONG_reel.mp4,  t0: 51,  dur: 131, card: _work/card_silent.mp4, video_from: 53}
  - {out: SONG_story.mp4, t0: 114, dur: 15,  fade_out: 1.5}
```

The card segment is a render of its own window, made with the same tool and
settings as the film so the two concatenate without a re-encode — for a
canvas piece, `render.mjs <id> --song … --t0 51 --dur 2 --card --out _work/card_silent.mp4`.
Its frame count must be `(video_from − t0) × fps`, 48 here; `deliver` refuses
one that isn't, because the film would land off its audio.

Then, on the machine that has the master:

```bash
kaleidophone deliver delivery.yaml               # cut, gain, mux, measure
kaleidophone deliver delivery.yaml -o release/   # the same, written somewhere else
```

What it does, each rule paid for on a release (the measurements are in
`src/kaleidophone/render/deliver.py`'s docstring):

- the picture stream-copied and bounded by `-frames:v N`, never `-t`: with
  `-t`, a stream-copy cut kept 2 extra frames even with a keyframe at `t0`;
- `-dn -sn -map_metadata -1 -map_chapters -1`, or a WAV's chapter track rides
  along into the MP4;
- no `-avoid_negative_ts make_zero` on a cut that starts on a keyframe: it
  delayed the audio by the AAC encoder's priming, +21 ms measured;
- seek times exact to the microsecond, floored, never rounded up;
- a card cut is the film's tail from the keyframe at `video_from`,
  stream-concatenated behind the card, then muxed like any other cut;
- one gain for the whole master, measured once, so every cut keeps the
  song's dynamics: gaining each cut's own window to −14 LUFS lifted a sparse
  intro story +10.85 dB while the film got −5.39 (the 0.3.0 review, on a
  synthetic master);
- the true peak measured on every delivered file, in every mode, after the
  limiter too — a window limited to −2.0 dBTP came out of AAC at −0.1;
- the limiter's 4 ms lookahead delay taken back (`latency=1` on ffmpeg 5.1+,
  the same trim by hand before it), or the audio lands 4.0 ms late;
- 5 ms / 15 ms click-guard fades unless the sheet sets its own.

## Endings

When the artist can't choose between endings, deliver all of them. A
canvas piece renders them with `render.mjs <piece> --endings <axis>`: the body
once, each ending after the join, one encoder setting, and a manifest. The
cut names it:

```yaml
  - {out: SONG_reel.mp4, t0: 51, dur: 16, endings: _work/reel.variants.json}
```

(Another engine lists `body`, `at` and `endings: [{name, file}]` itself.)
`deliver` checks every part first — frame counts against the manifest, a
keyframe at each start, one encode — then writes `SONG_reel.<ending>.mp4` per
ending: the body and that ending joined by stream copy, the card in front if
the cut has one, the master under the whole cut at the master's one gain.
`SONG_reel.endings.jpg` puts them side by side, one row per ending from the
last body frame. Show the artist the sheet; or post every ending as a trial
reel and keep the one people watch to the end — posting stays the artist's
(ADR-0006).

## Platforms

One render and one cover, every platform: `kaleidophone platforms` is the
table (`kaleidophone platforms tiktok` one in full -- its notes, its sources,
how sure they are, the date they were checked), and the sheet delivers to it.

```yaml
title: SONG                          # names every file: song.<cut>.<platform>.mp4
size: 1080x1920                      # the render's: copy or scale is planned from it
silent: _work/full_silent.mp4
audio: Song.wav
gain: {mode: auto}
cuts:
  - {name: loop, t0: 51, dur: 8, platforms: [ig-reel, tiktok, youtube-short, canvas]}
  - {name: film, t0: 0, dur: 182, platform: youtube-video, reframe: pad-blur}
covers: {master: _work/cover_3000.png, platforms: [spotify-cover, soundcloud-artwork, youtube-thumbnail, ig-reel-cover]}
```

- A render already at a size the platform documents is stream-copied; one
  of its shape at another size is scaled once (Lanczos). Another shape needs
  `reframe` -- `pad-blur`, the picture centred over a blurred copy of itself,
  is the usual one for a vertical piece on YouTube; `crop` loses the sides of
  a vertical frame, `pad-color` gives it bars. Render at the largest size you
  deliver: a 1080x1920 render padded into YouTube's 3840x2160 is enlarged
  1.13x, and the report says so.
- Length is the platform's to decide: a Canvas is 3-8 s, so it is usually
  its own cut; a Short over 1 min is blocked if any Content ID claim is on
  it (a distributed song can carry one); Instagram recommends only Reels
  under 3 min to non-followers. Hard limits refuse the sheet; soft ones warn.
- One gain per master still: the platform's loudness (YouTube's ~-14 LUFS,
  third-party) is reported per file -- "YouTube will turn this down by ~5 dB"
  -- never applied. A loud master is louder on Instagram and TikTok, which
  document no normalisation, and turned down on YouTube.
- Covers from one square master of 3000 px or more: never enlarged, sRGB with
  nothing embedded, JPEG stepped down under SoundCloud's 2 MB; the 16:9 ones
  are the square over a blurred copy of itself, and the 9:16 ones too unless a
  `portrait` is given; the SoundCloud header is the master's centre band (check it);
  the Reel cover comes with what the 3:4 profile grid will show of it.
- `<title>.delivery.json` is the record: every file, its spec, what was
  measured, every finding. Keep it with the release notes.

## Gain: measure the master, then pick the mode

```bash
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_fmt -of default=nw=1 Song.wav
ffmpeg -hide_banner -nostats -i Song.wav -af ebur128=peak=true -f null - 2>&1 | tail -n 12
```

| The master | Mode | Why |
|---|---|---|
| 32-bit float (`pcm_f32le`, `flt`) or over 0 dBTP | `loudness`: the master to −14 LUFS, then a 4×-oversampled limiter at −2 dBFS (release 200 ms) | a float pre-master can sit above 0 dBFS — SAME AS YOU's measured +6.05 dBTP, and gain to −14 LUFS still left it at about +2.65 (#42). If a delivered file is still over the ceiling, the guard lowers the limiter, not the gain |
| finished and limited (the last masters peaked at −0.3 dBFS) | `auto` | AAC overshoots a hot master's transients: MIKONAMET's, −0.3 dBFS sample peak, was delivered at +1.7 dBTP (#18). The guard encodes with clean gain, measures every delivered file, and steps the one gain down until all are under the ceiling |
| the same master again, gain known | `fixed` | clean gain, no limiter: a second limiter on a finished master is a second master. Measured all the same: a file over the ceiling is an error |

Whatever the mode, the gain is the master's, not the cut's: one measurement
of the whole master, one gain for every cut, so the stories sit where they
sit in the song. And every delivered file is held to the ceiling.

**The ceiling.** `ceiling_dbtp: auto`, the default, is −1 dBTP, or −2 dBTP
when the delivery is louder than −14 LUFS — which a finished master in `auto`
mode usually is. Spotify normalises to −14 LUFS and asks masters louder than
that for a true peak under −2 dBTP, because loud tracks distort more in lossy
encoding ([Spotify](https://support.spotify.com/us/artists/article/loudness-normalization/)).
Instagram and TikTok document no loudness normalisation (nothing in their
help centres as of September 2026): a loud master stays loud there, and they
transcode it all the same.

The right gain belongs to the master, not the project (#50): against a −1
dBTP ceiling, −2.5 dB was enough for two masters, a busier one still
delivered −0.2 dBTP at −2.5 and needed −3.5, and its successor shipped at
−3.0; a −2 dBTP ceiling will ask for about a dB more (inferred: it is a dB
lower, and clean gain moves a delivered true peak about dB for dB). `auto`
may step up to 6 dB (`max_steps: 12` of 0.5). Start it at the last master's
answer to save encodes; never carry a gain to a new master without
measuring.

## The report

It opens with the master: its loudness and true peak, the gain every cut
got, and the ceiling. With `check: true`, the default, every file is then
measured as written: frames counted (not the header's claim) against the
frames expected, duration, integrated LUFS, true peak, size and the gain (and
limiter) used. `!frames` or `!peak` on a row is a finding; so is a guard that
ran out of steps or a `fixed` gain over the ceiling, which `deliver` reports
as an error after writing the files, and a warning that an unfaded edge isn't
silent. Keep the table with the release notes — it's the record of what
shipped.

## Where things run

- **Render where the cores are; mux where the master lives.** The silent
  render travels to the WAV. The master doesn't travel.
- **Never move a master across a slow link.** Move the silent render, proxies
  and stills, and judge on those.
- **Verify every big transfer**: `shasum -a 256` (or `sha256sum`) on both
  ends. A transfer can arrive corrupt and still decode without a word; only
  the hash says it's the same file.
- **If kaleidophone can't run where the master is**,
  `kaleidophone deliver delivery.yaml --dry-run > deliver.sh` is the whole
  delivery as a POSIX sh script, loudness measurement and the true-peak loop
  included, needing only ffmpeg, ffprobe and a shell there. Run it from the
  project folder; from a relative sheet path it holds no absolute paths.
- **Re-check the master right before the mux** — size, modification time,
  hash. SAME AS YOU's WAV was replaced in place mid-build and the mux used a
  different file from the one analysed; a file still being copied grows
  between two looks (`kaleidophone-master-swap`).

## Captions

`kaleidophone kit` reads a `CreativeBrief`. A canvas or frame-program release
has no edit brief, so write a copy-only one — the song, one placeholder
station, sections named for the song's parts (they become the chapters), and
the `release` block — and run it from the folder the song path is relative to.
Then `/kaleidophone:caption`. The concept line is the artist's; nothing invents it.

```yaml
song: {title: SONG, artist: Artist, audio_path: Song.wav}
stations: [{name: copy-only}]
sections:
  - {name: intro, start: 0, end: 54, station: copy-only}
  - {name: the drop, start: 54, end: 182, station: copy-only}
release: {concept: "one line, from the artist"}
```

## Hand it over

Every file with its line from the report; what's still the artist's (the
captions' voice, a second-language mirror, tags); what changed since the last
delivery. kaleidophone makes the files and stops there — posting them is the
artist's (ADR-0006).

## Before anything goes to a distributor or a platform

What came back from real uploads (TECHNIQUES #96–#98):

- **One script on the cover art**, and the credit spelled exactly as the release's
  main artist (a featured producer on the cover is an artist in the metadata). A
  Persian title above an English one was refused as "side-by-side translations".
  The bilingual title lives in the captions.
- **No wrap-around** in a cover's misregistration or shake: shift with clamped
  edges. Opposite edges as alike as neighbouring pixels means it tiles, and a thin
  line of the far edge along every side was refused as "uneven borders".
- **The master, never a preview**: point at the master's path; a 1500 px chat
  preview was uploaded once and refused on size.
- **No provenance manifest in delivered media**: copy media onto the artist's
  machine only by a route that doesn't write C2PA into it (an archive in parts),
  and check the delivered files for `c2pa.` labels — a platform that reads one can
  label a hand-made film "AI info".
