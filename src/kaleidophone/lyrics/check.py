"""
What is wrong with a lyrics file, said by line and word number.

A *problem* will show in the video (a line that can't be drawn or doesn't fit,
two lines on screen at once, times past the song's end, another master). A
*warning* is something to look at: the reading speeds and durations written for
speech are broken by singing all the time.

Contrast is measured against the frames the cards will sit on -- give a render
without the cards. It judges the letters against the picture behind them and
ignores the card's soft shadow, so it errs on the strict side.
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from kaleidophone.lyrics import cards, model
from kaleidophone.overlay.typography import draw_text, load_font
from kaleidophone.text import persian

SHORTEST, LONGEST = 0.8, 8.0  # seconds a line is sung
FASTEST = 20.0  # letters a second
CONTRAST = 3.0  # WCAG 1.4.3 for large text, which a lyric card on a phone is
_PREFIXES = frozenset({"می", "نمی"})
_SUFFIXES = frozenset({"ها", "های", "هایی", "تر", "ترین", "ام", "ات", "اش"})


@dataclass(frozen=True)
class Finding:
    level: str  # "problem" or "warning"
    line: int | None
    message: str
    word: int | None = None

    def __str__(self) -> str:
        where = "" if self.line is None else f"line {self.line}" + ("" if self.word is None else f", word {self.word}")
        return f"{self.level}: {where}{': ' if where else ''}{self.message}"


def text_findings(doc: dict) -> list[Finding]:
    out = []
    for n, line in enumerate(doc["lines"], 1):
        words = [str(r["text"]).strip() for r in line["words"]]
        for w, word in enumerate(words, 1):
            if word in _PREFIXES and w < len(words):
                out.append(Finding("warning", n, "a prefix stands alone: join it to the next word with a half-space", w))
            if word in _SUFFIXES and w > 1:
                out.append(Finding("warning", n, "a suffix stands alone: join it to the word before with a half-space", w))
        if any(ch.isdigit() for ch in line["align"]):
            out.append(Finding("warning", n, "digits in the align text: write the number the way it is sung"))
        if persian.TATWEEL in line["display"]:
            out.append(Finding("warning", n, "tatweel in the display text stretches the letters on screen"))
        if not line["align"].strip():
            out.append(Finding("warning", n, "nothing to sing in the align text"))
    return out


def timing_findings(doc: dict) -> list[Finding]:
    out = []
    dur = (doc.get("master") or {}).get("dur")
    previous: tuple[int, dict] | None = None
    untimed = [n for n, line in enumerate(doc["lines"], 1) if line.get("start") is None]
    if untimed and len(untimed) < len(doc["lines"]):
        out.extend(Finding("warning", n, "no times") for n in untimed)
    for n, line in model.timed(doc):
        length = line["end"] - line["start"]
        letters = len(line["align"].replace(" ", "").replace(persian.ZWNJ, ""))
        if previous and line["start"] < previous[1]["end"] - 1e-3:
            out.append(Finding("problem", n, f"starts before line {previous[0]} ends"))
        if dur and line["end"] > dur + 0.05:
            out.append(Finding("problem", n, f"ends at {line['end']:.2f}s, past the master's {dur:.2f}s"))
        if length < SHORTEST:
            out.append(Finding("warning", n, f"on screen for only {length:.2f}s"))
        elif length > LONGEST:
            out.append(Finding("warning", n, f"{length:.1f}s long: is its end right?"))
        if letters / length > FASTEST:
            out.append(Finding("warning", n, f"{letters / length:.0f} letters a second: hard to read"))
        if line.get("source") == "propose":
            out.append(Finding("warning", n, "proposed from the voice, not tapped"))
        elif line.get("clear") is False:
            out.append(Finding("warning", n, "no clear onset near its tap: check it by ear"))
        previous = (n, line)
    return out


def layout_findings(doc: dict, look: cards.Look) -> list[Finding]:
    out = []
    for n, line in enumerate(doc["lines"], 1):
        try:
            shape = cards.layout(line, look)
        except ValueError:
            out.append(Finding("problem", n, "characters no bundled font can draw"))
            continue
        if not shape.fits:
            out.append(Finding("problem", n, f"{shape.width:.0f}px in a {shape.room:.0f}px safe width even on "
                                             f"two lines: split it in the text file"))
        elif shape.size < look.size:
            out.append(Finding("warning", n, f"set smaller ({shape.size:.3f} of the height) to fit"))
        if cards.block_outside_safe_frame(shape, look):
            out.append(Finding("problem", n, "reaches outside the 9:16 safe frame: change --y"))
    return out


# --------------------------------------------------------------------------
# contrast
# --------------------------------------------------------------------------
def luminance(rgb: np.ndarray) -> np.ndarray:
    """WCAG relative luminance of sRGB values 0-255."""
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return lin @ np.array([0.2126, 0.7152, 0.0722])


def _under_text(shape: cards.Layout, line: dict, look: cards.Look, w: int, h: int) -> np.ndarray:
    """The pixels behind and just around the letters, on a w x h frame."""
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    size, gap = max(1, round(shape.size * h)), round(cards.LINE_GAP * h)
    cursor = look.y * h - (len(shape.parts) * size + (len(shape.parts) - 1) * gap) / 2
    for part in shape.parts:
        draw_text(draw, (w / 2, cursor + size / 2), part, load_font(shape.role, size), 255,
                  rtl=line["dir"] == "rtl")
        cursor += size + gap
    return np.asarray(mask.filter(ImageFilter.MaxFilter(5))) > 96


def worst_contrast(frames: np.ndarray, mask: np.ndarray, color: str) -> float:
    """The lowest contrast between `color` and what is behind the letters, over all frames:
    in each, against the tenth of the background nearest the text's own luminance."""
    text = float(luminance(np.array([int(color[i: i + 2], 16) for i in (1, 3, 5)])))
    worst = 21.0
    for frame in frames:
        behind = luminance(frame[mask])
        near = np.percentile(behind, 90 if text >= np.median(behind) else 10)
        hi, lo = max(text, near), min(text, near)
        worst = min(worst, (hi + 0.05) / (lo + 0.05))
    return float(worst)


def contrast_findings(
    doc: dict, look: cards.Look, video: str | os.PathLike, *, window: tuple[float, float] | None = None
) -> list[Finding]:
    from kaleidophone.render._ffmpeg_util import read_bytes, require_ffmpeg

    if not os.path.isfile(video):
        raise FileNotFoundError(2, "No such file", str(video))
    ffmpeg = require_ffmpeg()
    w, h = (side // 8 * 2 for side in look.resolution)  # a quarter of the frame, even
    t0 = window[0] if window else 0.0
    out = []
    for n, line in model.timed(doc):
        a, b = max(0.0, line["start"] - t0), line["end"] - t0
        if b <= a:
            continue
        raw = read_bytes(
            [ffmpeg, "-v", "error", "-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(video),
             "-vf", f"scale={w}:{h}", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"],
            f"frames of {video}",
        )
        frames = np.frombuffer(raw, dtype=np.uint8)
        frames = frames[: len(frames) // (w * h * 3) * (w * h * 3)].reshape(-1, h, w, 3)
        if not len(frames):
            out.append(Finding("warning", n, "the video has no frame there: contrast not checked"))
            continue
        mask = _under_text(cards.layout(line, look), line, look, w, h)
        ratio = worst_contrast(frames, mask, look.color)
        if ratio < CONTRAST:
            out.append(Finding("warning", n, f"contrast {ratio:.1f}:1 against the picture, under {CONTRAST:.0f}:1: "
                                             f"change --color or --y, or darken the footage there"))
    return out
