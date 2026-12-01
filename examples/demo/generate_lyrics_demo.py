#!/usr/bin/env python3
"""
A synthetic Persian song for the lyric tools: invented words, a made voice, a made band.

Nothing here comes from a real song. The words are from
kaleidophone/text/invented.py, which mean nothing; the line count, word counts
and timings come from a seeded random generator; the "voice" is a stack of
harmonics, one burst a syllable.

WHAT THIS GENERATES (in _fixtures/lyrics/)
    master.wav, instrumental.wav, vocals.wav
    words.lyrics.txt    one invented line per sung line
    taps.json           SIMULATED taps: each true line start, late by about
                        0.18 s as a person's reaction would be -- nobody tapped
    truth.json          the line windows the voice was built on, to measure against
    photos/, brief.yaml a 9:16 filter-graph brief with no text in it

USAGE
    python3 examples/demo/generate_lyrics_demo.py [--out DIR] [--seed N]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
from pathlib import Path

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw, ImageFilter

from kaleidophone.text import invented

SR = 22050
LINES = 7
HERE = Path(__file__).resolve().parent


def _syllable(f0: float, seconds: float) -> np.ndarray:
    t = np.arange(int(seconds * SR)) / SR
    tone = sum(np.sin(2 * np.pi * f0 * k * t) / k for k in range(1, 12))
    envelope = np.minimum(1.0, np.minimum(t / 0.008, (seconds - t) / 0.03))
    return 0.22 * tone * np.clip(envelope, 0.0, 1.0)


def song(seed: int = 7) -> tuple[list[str], list[tuple[float, float]], np.ndarray, np.ndarray]:
    """(lines, their windows, the voice, the band) -- all from `seed`."""
    rng = random.Random(seed)
    lines = invented.lines(rng, LINES, shortest=3, longest=5)
    lines[2] = " ".join(rng.choice(invented.LEXICON) for _ in range(9))  # long enough to need two lines
    lines[4] = f"{lines[4]} {rng.choice(invented.LATIN)}"  # a Latin word inside a Persian line

    notes: list[tuple[float, float, float]] = []  # (start, seconds, pitch)
    windows = []
    clock = 1.2
    for line in lines:
        start = clock
        count = len(line.split())
        for w in range(count):
            for s in range(rng.randint(1, 3)):
                held = w == count - 1 and s == 0
                seconds = rng.uniform(0.40, 0.60) if held else rng.uniform(0.12, 0.20)
                notes.append((clock, seconds, rng.choice((196.0, 220.0, 247.0, 262.0))))
                clock += seconds + 0.03
            clock += 0.03
        windows.append((round(start, 3), round(notes[-1][0] + notes[-1][1], 3)))
        clock += rng.uniform(0.7, 1.1)

    total = int((clock + 0.8) * SR)
    voice = np.zeros(total)
    for start, seconds, f0 in notes:
        burst = _syllable(f0, seconds)
        at = int(start * SR)
        voice[at: at + len(burst)] += burst

    t = np.arange(total) / SR
    band = 0.05 * np.sin(2 * np.pi * 55 * t) + 0.03 * np.sin(2 * np.pi * 110 * t)
    for beat in np.arange(0.2, total / SR - 0.2, 0.5):
        at = int(beat * SR)
        k = np.arange(int(0.12 * SR)) / SR
        band[at: at + len(k)] += 0.35 * np.sin(2 * np.pi * 70 * k) * np.exp(-k * 30)
    return lines, windows, voice, band


def simulated_taps(windows: list[tuple[float, float]], seed: int = 7) -> list[dict]:
    rng = random.Random(seed + 1)
    return [
        {"line": n, "t": round(start + max(0.05, rng.gauss(0.18, 0.05)), 3), "release": None}
        for n, (start, _) in enumerate(windows, 1)
    ]


def _backdrops(folder: Path, seed: int, count: int = 12) -> None:
    """Dim, smooth gradients with a few soft discs. Smooth on purpose: fine texture under a
    slow zoom costs hundreds of megabytes."""
    folder.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)
    ramp = np.linspace(14, 56, 640)[:, None, None] * np.array([0.75, 0.85, 1.35])
    for i in range(count):
        image = Image.fromarray(np.broadcast_to(ramp, (640, 360, 3)).astype(np.uint8))
        draw = ImageDraw.Draw(image)
        for _ in range(4):
            x, y, r = rng.randrange(360), rng.randrange(640), rng.randrange(30, 90)
            shade = rng.randrange(40, 80)
            draw.ellipse((x - r, y - r, x + r, y + r), fill=(shade - 12, shade - 6, shade + 18))
        image.filter(ImageFilter.GaussianBlur(14)).save(folder / f"{i:03d}.jpg", quality=92)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=str(HERE / "_fixtures" / "lyrics"))
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)

    lines, windows, voice, band = song(args.seed)
    for name, samples in (("vocals", voice), ("instrumental", band), ("master", voice + band)):
        sf.write(out / f"{name}.wav", samples.astype(np.float32), SR, subtype="PCM_16")
    (out / "words.lyrics.txt").write_text("".join(f"{line}\n" for line in lines), encoding="utf-8")

    sha = hashlib.sha256((out / "master.wav").read_bytes()).hexdigest()
    taps = {"kaleidophone": "taps/1", "lines": len(lines), "master_sha256": sha, "rate": 0.75,
            "taps": simulated_taps(windows, args.seed)}
    (out / "taps.json").write_text(json.dumps(taps), encoding="utf-8")
    (out / "truth.json").write_text(json.dumps({"windows": windows}), encoding="utf-8")

    photos = out / "photos" / "night"
    _backdrops(photos, args.seed)
    length = round(len(voice) / SR, 2)
    (out / "brief.yaml").write_text(f"""\
# Auto-generated by examples/demo/generate_lyrics_demo.py -- entirely synthetic.
song:
  title: "lyric demo (synthetic)"
  audio_path: "{out / 'master.wav'}"
stations:
  - name: night
    description: "Dim synthetic gradients: something for the lines to sit on."
    media_dir: "{photos}"
    saturation: 0.7
    contrast: 0.8
    grain: 0.0  # a station's own default grain made a 24 s reel hundreds of MB
sections:
  - name: VERSE
    start: 0.0
    end: {length}
    station: night
    cut_density: every_2_bars
    effects: []
output:
  aspect: "9:16"
  fps: 24
""", encoding="utf-8")
    print(f"wrote a synthetic song of {len(lines)} lines, {length}s, in {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
