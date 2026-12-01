"""
Looking at the timing before rendering the video.

timing_image() draws the song as lanes, twenty seconds a row: the voice, the
onsets, each tap, and each line's span with its number. It holds numbers and no
words, so it can be shown to anyone helping with the timing.

animatic() is the cards on a small 360x640 frame over the song: quick to make,
and it does hold the words.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

from kaleidophone.lyrics import model, timing
from kaleidophone.overlay.card import render_overlay_cards
from kaleidophone.overlay.typography import load_font
from kaleidophone.timeline.schema import OverlayConfig

ROW_SECONDS = 20.0
_W, _ROW, _LEFT, _TOP = 1600, 120, 60, 44
_BG, _AXIS, _VOICE, _ONSET = (18, 17, 20), (110, 108, 118), (66, 92, 130), (150, 180, 220)
_OK, _CHECK, _BAD, _TAP, _TEXT = (70, 160, 110), (210, 150, 50), (205, 80, 70), (255, 255, 255), (230, 230, 232)


def flagged(doc: dict, problems: set[int]) -> set[int]:
    """Line numbers to look at: any with a problem, proposed, or without a clear onset."""
    return problems | {
        n for n, line in enumerate(doc["lines"], 1)
        if line.get("start") is None or line.get("source") == "propose" or line.get("clear") is False
    }


def timing_image(doc: dict, out: str | os.PathLike, voice: timing.Voice | None = None,
                 problems: set[int] = frozenset()) -> Path:
    lines = model.timed(doc)
    dur = max(
        [(doc.get("master") or {}).get("dur") or 0.0, voice.dur if voice else 0.0, *[line["end"] for _, line in lines]]
    )
    if dur <= 0:
        raise ValueError("nothing to draw: no timed line and no voice")
    rows = int(-(-dur // ROW_SECONDS))
    image = Image.new("RGB", (_W, _TOP + rows * _ROW), _BG)
    draw = ImageDraw.Draw(image)
    font, small = load_font("mono", 15), load_font("mono", 12)
    span = _W - _LEFT - 16

    def x(t: float, row: int) -> float:
        return _LEFT + (t - row * ROW_SECONDS) / ROW_SECONDS * span

    look = flagged(doc, set(problems))
    draw.text((_LEFT, 8), f"{len(lines)} of {len(doc['lines'])} lines timed, {len(look)} to check",
              fill=_TEXT, font=font)
    draw.text((_LEFT, 26), "green: timed  amber: check by ear  red: problem  |: tap  grey ticks: onsets",
              fill=_AXIS, font=small)
    onsets = voice.onsets() if voice else []
    peak = float(max(voice.level.max(), 1e-9)) if voice else 1.0
    taps = timing.last_taps(doc)
    for row in range(rows):
        top = _TOP + row * _ROW
        base = top + 64
        a, b = row * ROW_SECONDS, min((row + 1) * ROW_SECONDS, dur)
        draw.text((6, base - 8), f"{int(a) // 60}:{int(a) % 60:02d}", fill=_AXIS, font=small)
        draw.line((x(a, row), base, x(b, row), base), fill=_AXIS)
        for s in range(int(a), int(b) + 1):
            draw.line((x(s, row), base, x(s, row), base + (7 if s % 5 == 0 else 3)), fill=_AXIS)
        if voice:
            for px in range(int(x(a, row)), int(x(b, row))):
                t = a + (px - _LEFT) / span * ROW_SECONDS
                level = voice.level[voice.index(t)] / peak
                draw.line((px, base - 1, px, base - 1 - 44 * level), fill=_VOICE)
        for t in onsets:
            if a <= t < b:
                draw.line((x(t, row), top + 6, x(t, row), top + 16), fill=_ONSET)
        for n, line in lines:
            lo, hi = max(line["start"], a), min(line["end"], b)
            if hi <= lo:
                continue
            color = _BAD if n in problems else _CHECK if n in look else _OK
            draw.rectangle((x(lo, row), base + 12, max(x(hi, row), x(lo, row) + 2), base + 36), outline=color,
                           fill=tuple(c // 3 for c in color))
            if line["start"] >= a:
                draw.text((x(lo, row) + 4, base + 16), str(n), fill=_TEXT, font=font)
        for n, (t, _) in taps.items():
            if a <= t < b:
                draw.line((x(t, row), base - 52, x(t, row), base + 12), fill=_TAP)
                draw.text((x(t, row) + 2, base - 54), str(n), fill=_TAP, font=small)
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    image.save(out)
    return out


def animatic(
    overlays: list[dict], out: str | os.PathLike, *, audio: str | None = None,
    window: tuple[float, float] | None = None, backdrop: str | None = None, dur: float | None = None,
) -> Path:
    """The cards at 360x640 over a dark frame (or `backdrop`, a video), with the song."""
    from kaleidophone.render._ffmpeg_util import require_ffmpeg, run
    from kaleidophone.render.ffmpeg_pipeline import crop_fading, overlay_graph, overlay_inputs

    w, h, fps = 360, 640, 24
    configs = [OverlayConfig(**o) for o in overlays]
    end = max(c.at[1] for c in configs) + 0.5
    if window:
        end = window[1] - window[0]
    elif dur:
        end = dur
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="kaleidophone_animatic_") as tmp:
        drawn, positions = crop_fading(render_overlay_cards(configs, w, h, tmp))
        graph, last = overlay_graph(configs, positions)
        if backdrop:
            base = ["-i", str(backdrop)]
            graph = f"[0:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps}[bg];" + \
                graph.replace("[0:v]", "[bg]", 1)
        else:
            base = ["-f", "lavfi", "-i", f"color=c=0x151419:s={w}x{h}:r={fps}:d={end:.3f}"]
        sound: list[str] = []
        if audio:
            sound = ["-ss", f"{window[0] if window else 0.0:.3f}", "-i", str(audio)]
        run(require_ffmpeg(), [
            "-y", *base, *overlay_inputs(drawn, fps), *sound,
            "-filter_complex", graph, "-map", f"[{last}]",
            *(["-map", f"{len(drawn) + 1}:a", "-c:a", "aac", "-b:a", "128k"] if audio else []),
            "-t", f"{end:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p",
            str(out),
        ])
    return out
