# Lyric lines on video

Line-timed lyrics, Persian first, with no speech model: you give the words, tap
each line once as the song plays, and the times are snapped to the voice. The
words stay yours -- a private file, never in this repository.

Word-by-word timing and kinetic type are later milestones
([ROADMAP.md](ROADMAP.md)).

## The steps

Write a text file with one sung line per line, outside any repository or in a
`private/` folder, and put `lyrics` in its name (`song.lyrics.txt`): git is
told to refuse that name.

```bash
kaleidophone envelope master.wav --stem vocals=vocals.wav -o song.songpack.json
kaleidophone lyrics check song.lyrics.txt --audio master.wav      # makes song.lyrics.json
kaleidophone lyrics tap song.lyrics.json --audio master.wav       # makes song.lyrics.tap.html
```

Open the page in a browser. It plays at 0.75x; press Space as each line starts
(hold it and let go to mark the end), then save. The saved file holds line
numbers and times, no words.

```bash
kaleidophone lyrics tap song.lyrics.json --taps ~/Downloads/song.lyrics.taps.json
kaleidophone lyrics snap song.lyrics.json --pack song.songpack.json
kaleidophone lyrics proof song.lyrics.json --pack song.songpack.json      # song.lyrics.timing.png
kaleidophone lyrics cards song.lyrics.json --brief brief.yaml             # brief.lyrics.yaml
kaleidophone silent edl.json brief.lyrics.yaml -o silent.mp4
kaleidophone remux silent.mp4 master.wav -o reel.mp4
```

With no vocal stem, give `--master master.wav --instrumental instrumental.wav`
instead of `--pack`: the voice is the difference of the two. With no time to
tap, `kaleidophone lyrics propose` guesses from the sung phrases; treat its
times as a first draft.

`examples/demo/run_lyrics_demo.sh` runs all of it on a synthetic song in
invented words (its taps are simulated).

## In the text file

| Write | For |
|---|---|
| one line per sung line | each becomes one card of one or two lines |
| `a b \| c d` | break the card there |
| `[B] a b` | who sings it (kept in the file; not drawn) |
| `# ...` | a comment |
| the half-space (U+200C) in `می‌...` and `...‌ها` | one word stays one word; `check` points out the ones that look split |

The file keeps what is **shown** (`display`) apart from what is **sung**
(`align`). Edit `align` in the JSON when they differ, for example a number
written as digits.

## What each command does

- `check` lints the text, the times (overlaps, past the song's end, very short,
  very fast), the fit inside the 9:16 safe frame
  ([PLATFORMS.md](PLATFORMS.md)), and with `--video` a render without the cards,
  the contrast behind the letters on every frame (3:1, WCAG's figure for large
  text). It exits 3 when something would show in the video. Reading-speed and
  duration limits are warnings: singing breaks limits written for speech.
- `snap` moves each tapped start to a clear onset near it, preferring one the
  voice reaches out of silence, after measuring how late or early you tapped. It
  always starts from the taps, so running it again does not drift. Times you set
  by hand (`"source": "hand"` in the file) are left alone.
- `cards` writes overlay cards ([CONFIG-SCHEMA.md](CONFIG-SCHEMA.md#overlays-text-burned-into-the-picture))
  that fade in just before a line is sung and out after it. The break between
  two card lines is balanced, bottom-heavy, and never after a preposition or a
  number; it cannot tell a noun from its adjective, so use `|` there.
- `proof` draws the timing as lanes with line numbers only, and with
  `--animatic --audio master.wav` a 360x640 preview video that does show the
  words.

## A new master

The file records which master its times are on. For a new bounce, run
`kaleidophone master-check`, then `lyrics snap` with `--master new.wav
--accept-new-master`, plus `--offset` seconds if the new one starts later (and
the voice from the new master: its song pack, or its instrumental). The taps
move once, as a new pass; the old one is kept.

## Privacy

- Lyric text never enters this repository, a log or a commit. The tools print
  line and word numbers, never words.
- Everything they write that holds the words has `lyrics` in its name and a
  suffix git refuses (`.json`, `.txt`, `.html`, `.yaml`); renders and images are
  refused as media.
- An agent helping you gets the file's path and the numbers. The file's
  `agent_access` is `path`; setting `local-main` is your opt-in, per release,
  for the main agent on your own machine to read the words (to help with
  spelling and line breaks). Subagents, cloud sessions, logs and commits never
  get them.

## What is not known

The snapping and phrase-finding defaults were set on synthetic voices
(`tests/test_lyrics.py`). Nothing here has been measured on sung Persian; check
the timing by ear.
