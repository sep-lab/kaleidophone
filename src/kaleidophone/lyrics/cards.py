"""
Timed lines as the overlay cards the filter-graph engine already draws.

Each line becomes one card of one or two text lines, fading in a little before
it is sung -- fully there at the onset -- and out a little after it ends. Cards
never overlap each other. Times are on the output's timeline, so a brief that
renders a window of the song gets the lines of that window, moved to match.

The cards are drawn by Pillow with libraqm (kaleidophone/overlay), which shapes
Persian; no subtitle filter is involved.
"""

from __future__ import annotations

import functools
import os
import tempfile
from dataclasses import dataclass
from pathlib import Path

import yaml
from PIL import Image, ImageDraw

from kaleidophone.lyrics import model
from kaleidophone.lyrics.breaker import split
from kaleidophone.overlay.card import safe_width
from kaleidophone.overlay.typography import drawable_role, load_font, shaping
from kaleidophone.render import platforms as pf

ID_PREFIX = "lyric-"
LINE_GAP = 0.012  # OverlayConfig's own default


@dataclass(frozen=True)
class Look:
    resolution: tuple[int, int] = (1080, 1920)
    lead: float = 0.2  # seconds a line shows before it is sung
    tail: float = 0.2  # and after it ends
    fade: float = 0.2
    size: float = 0.04  # of the frame height
    min_size: float = 0.028
    y: float = 0.58  # the block's centre, of the frame height
    color: str = "#eeeeea"


DEFAULT_LOOK = Look()


@dataclass(frozen=True)
class Layout:
    parts: list[str]
    role: str
    size: float
    width: float  # of the widest part, in pixels
    room: float
    fits: bool


@functools.lru_cache(maxsize=1)
def _canvas() -> ImageDraw.ImageDraw:
    return ImageDraw.Draw(Image.new("L", (8, 8)))


def layout(line: dict, look: Look) -> Layout:
    """How a line sits on a card: broken in two if it needs to be, and a size down
    (never under `min_size`) if two are still too wide."""
    w, h = look.resolution
    words = [str(r["text"]).strip() for r in line["words"]]
    role = drawable_role("persian", line["display"])
    rtl = line["dir"] == "rtl"
    room = safe_width(w / 2, "m", w, h)

    def at(size: float) -> Layout:
        font = load_font(role, max(1, round(size * h)))

        def width_of(text: str) -> float:
            return _canvas().textlength(text, font=font, **shaping(text, rtl))

        parts, fits = split(words, width_of, room, line.get("break"))
        return Layout(parts, role, size, max(width_of(p) for p in parts), room, fits)

    first = at(look.size)
    if first.fits:
        return first
    smaller = max(look.min_size, look.size * first.room / first.width * 0.98)
    return at(round(smaller, 4))


def build(doc: dict, look: Look = DEFAULT_LOOK, *, window: tuple[float, float] | None = None) -> tuple[list[dict], list[str]]:
    """(overlay dicts for a brief, warnings). The warnings name lines by number."""
    t0, length = (window[0], window[1] - window[0]) if window else (0.0, float("inf"))
    lines = sorted(model.timed(doc), key=lambda item: item[1]["start"])
    if not lines:
        raise ValueError("no timed lines: run `kaleidophone lyrics tap` and `snap`, or `propose`")
    warnings = []
    untimed = len(doc["lines"]) - len(lines)
    if untimed:
        warnings.append(f"{untimed} line(s) have no times and get no card")

    starts = []
    for i, (_, line) in enumerate(lines):
        start = line["start"] - look.lead
        if i:
            previous_end = lines[i - 1][1]["end"]
            start = max(start, min(previous_end, line["start"]))
        starts.append(start)

    overlays = []
    for i, (n, line) in enumerate(lines):
        end = line["end"] + look.tail
        if i + 1 < len(lines):
            end = min(end, starts[i + 1])
        a, b = max(0.0, starts[i] - t0), min(length, end - t0)
        if b - a < 0.05:
            continue
        shape = layout(line, look)
        if not shape.fits:
            warnings.append(
                f"line {n}: still wider than the safe frame at the smallest size -- split it in two "
                f"lines of the text file"
            )
        overlays.append({
            "id": f"{ID_PREFIX}{n:03d}",
            "at": [round(a, 3), round(b, 3)],
            "y": look.y,
            "fade": look.fade,
            "line_gap": LINE_GAP,
            "lines": [
                {"text": part, "font": shape.role, "size": shape.size, "color": look.color, "dir": line["dir"]}
                for part in shape.parts
            ],
        })
    if not overlays:
        raise ValueError("no timed line falls inside the window")
    return overlays, warnings


def block_outside_safe_frame(shape: Layout, look: Look) -> bool:
    """Whether a card's block reaches above or below the 9:16 safe frame."""
    w, h = look.resolution
    if not pf.same_aspect((w, h), (9, 16)):
        return False
    _, y0, _, y1 = pf.vertical_safe_frame()
    block = len(shape.parts) * round(shape.size * h) + (len(shape.parts) - 1) * round(LINE_GAP * h)
    top = look.y * h - block / 2
    return top < y0 * h / 1920 or top + block > y1 * h / 1920


def read_brief(path: str | os.PathLike) -> dict:
    try:
        data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        # PyYAML quotes the offending line, which in a brief can be a lyric
        mark = getattr(exc, "problem_mark", None)
        where = f" at line {mark.line + 1}" if mark else ""
        raise ValueError(f"{path} is not valid YAML{where}") from None
    if not isinstance(data, dict):
        raise ValueError(f"{path} is not a brief")
    return data


def write(overlays: list[dict], out: str | os.PathLike, brief: dict | None = None) -> Path:
    """The cards as a brief of their own (`brief` with its lyric cards replaced), or alone
    as an `overlays:` block. Either way the file holds the words, so its name is refused."""
    out = model.require_private_name(out)
    data = dict(brief or {})
    kept = [o for o in data.get("overlays") or [] if not str(o.get("id", "")).startswith(ID_PREFIX)]
    data["overlays"] = kept + overlays
    out.parent.mkdir(parents=True, exist_ok=True)
    handle, tmp = tempfile.mkstemp(dir=out.parent, prefix=".", suffix=".lyrics.yaml")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as fh:
            fh.write("# Made by `kaleidophone lyrics cards`. It holds lyric text: keep it out of any repository.\n")
            yaml.safe_dump(data, fh, sort_keys=False, allow_unicode=True)
        os.replace(tmp, out)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return out
