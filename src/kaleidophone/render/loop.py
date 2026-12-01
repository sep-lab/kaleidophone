"""
Loops: a file meant to repeat, checked before it goes anywhere -- and the two
ways the releases made one out of footage that doesn't.

A Spotify Canvas, an endless reel, a story that loops: the last frame runs
into the first, so the seam is a cut the viewer sees every few seconds. Every
Canvas of 2026-10-31 was checked this way before upload (twenty of them, one
release's catalogue; the kit lived next to the releases and moves here):

- the seam -- the mean step from the last frame to the first, on small grey
  frames -- must be no bigger than the file's own 90th-percentile step from
  frame to frame (or 1.5x its median, whichever is larger): a loop that is
  seamless by construction measures under it, a crossfade that missed by a
  frame measures over it. A designed hard cut (a shutter, a lightning flash)
  says so with `hard_cut=True` and skips this one rule.
- no flash: the mean brightness may not jump 25/255 or more between two
  frames, the seam included. Spotify asks for no "intense flashing", and a
  burn that read well in a reel jumped 87/255 in its Canvas.
- the platform's own rules (render/platforms.py): the size and its exact
  ratio, the length, no audio stream; and the colour tags every render is
  made with (limited-range BT.709), and square pixels.

`loop_report()` is the measuring, on frames already decoded; `check_loop()`
decodes a file with ffmpeg and adds what ffprobe says. `crossfade_loop()` and
`rebound()` are the two ways to close a loop that the footage doesn't close
itself: blend the tail into the head, or play forward and back. Neither is
needed when the picture is a pure function of time with every clock periodic
in the loop (docs/TECHNIQUES.md, "the exact loop") -- that one measures under
its own steps without help.
"""

from __future__ import annotations

import json
import math
import os
import shutil
from collections.abc import Callable
from dataclasses import asdict, dataclass, field

import numpy as np

from kaleidophone.render import platforms
from kaleidophone.render._ffmpeg_util import read_bytes, require_ffmpeg

# the size the frames are measured at: small enough that grain doesn't count, big enough to see a cut
MEASURE_SIZE = (144, 256)
FLASH_LIMIT = 25.0  # mean-luma jump between two frames, 0-255
SEAM_P = 90  # the seam may be as big as this percentile of the file's own steps...
SEAM_MEDIAN_K = 1.5  # ...or this many medians, whichever is larger
MAX_FLASH_HZ = 3  # flashes allowed in any one second (WCAG 2.3.1)
# Where any flash at all is refused: Spotify asks for no "intense flashing" in a Canvas,
# Apple for no "frenetic flashing" in motion art -- and both play on a loop.
NO_FLASH_PLATFORMS = ("spotify-canvas", "apple-music-motion-square", "apple-music-motion-tall")


@dataclass
class LoopReport:
    """What a loop measures, and what that means. Levels are 0-255 on small grey frames."""

    frames: int
    step_median: float
    step_p90: float
    step_max: float
    seam: float
    seam_ok: bool
    hard_cut: bool
    max_luma_jump: float
    flash_at: int | None  # the frame the biggest jump lands on (0: the seam)
    flash_ok: bool
    mean_luma: float
    findings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return self.seam_ok and self.flash_ok and not any(f.startswith("refuse") for f in self.findings)

    def to_dict(self) -> dict:
        d = asdict(self)
        d["ok"] = self.ok
        return d


def loop_report(frames: np.ndarray, *, hard_cut: bool = False) -> LoopReport:
    """Measure a loop from its frames: an (n, h, w) array of grey levels (any dtype, 0-255)."""
    f = np.asarray(frames, dtype=np.float32)
    if f.ndim != 3 or len(f) < 2:
        raise ValueError(f"a loop needs at least two frames of (h, w) grey levels, got shape {f.shape}")
    steps = np.abs(np.diff(f, axis=0)).mean(axis=(1, 2))
    seam = float(np.abs(f[0] - f[-1]).mean())
    luma = f.mean(axis=(1, 2))
    # every jump the viewer sees, the seam's (last -> first) as jump 0
    jumps = np.abs(np.diff(np.concatenate([luma[-1:], luma])))
    med, p90 = float(np.median(steps)), float(np.percentile(steps, SEAM_P))
    limit = max(p90, SEAM_MEDIAN_K * med)
    worst = int(np.argmax(jumps))
    return LoopReport(
        frames=len(f),
        step_median=round(med, 3),
        step_p90=round(p90, 3),
        step_max=round(float(steps.max()), 3),
        seam=round(seam, 3),
        seam_ok=hard_cut or seam <= limit + 1e-9,
        hard_cut=hard_cut,
        max_luma_jump=round(float(jumps.max()), 2),
        flash_at=worst,
        flash_ok=float(jumps.max()) < FLASH_LIMIT,
        mean_luma=round(float(luma.mean()), 1),
    )


def flash_rate(luma: np.ndarray, fps: float, *, loops: bool = False) -> int:
    """The most flashes in any one second of a file, from its mean brightness per frame.

    A flash is a pair of opposing changes of FLASH_LIMIT or more (a rise and the fall
    back, however many frames each takes); one hard cut to a brighter shot is not one.
    `loops` counts across the seam too. Whole-frame means: a flash confined to part of
    the picture measures smaller than it looks."""
    values = [float(v) for v in luma]
    window = max(1, math.ceil(fps - 1e-6))
    if loops and values:
        values += (values * (window // len(values) + 1))[:window]
    changes, direction = [], 0
    low = high = values[0] if values else 0.0
    for i, v in enumerate(values):
        if direction <= 0 and v - low >= FLASH_LIMIT:
            changes.append(i)
            direction, high = 1, v
        elif direction >= 0 and high - v >= FLASH_LIMIT:
            changes.append(i)
            direction, low = -1, v
        else:
            low, high = min(low, v), max(high, v)
    most = first = 0
    for last, at in enumerate(changes):
        while at - changes[first] >= window:
            first += 1
        most = max(most, last - first + 1)
    return most // 2


def flash_findings(
    path: str, platform: str | None, fps: float, say: Callable[[str], None] | None = None
) -> list[platforms.Finding]:
    """A delivered file's flashes, measured and held to where it goes: `say` gets the
    report line; a finding comes back only for a problem. On NO_FLASH_PLATFORMS a
    brightness jump of FLASH_LIMIT or more, or more than MAX_FLASH_HZ flashes in a
    second, is refused -- and so is a file that can't be measured. Elsewhere only
    the rate is held, with a warning."""
    name = os.path.basename(path)
    strict = platform in NO_FLASH_PLATFORMS
    level, who = ("refuse" if strict else "warn"), platform or "any"
    try:
        luma = decode_grey(path, size=(36, 64)).mean(axis=(1, 2))
        if len(luma) == 0:
            raise RuntimeError("no frames were decoded")
    except (OSError, RuntimeError, ValueError) as exc:
        why = (str(exc).strip().splitlines() or ["unknown error"])[-1]
        return [platforms.Finding(level, who, "flash", f"its flashes could not be measured ({why})")]
    around = np.concatenate([luma[-1:], luma]) if strict else luma  # those two loop: the seam is a jump too
    jump = float(np.abs(np.diff(around)).max()) if len(around) > 1 else 0.0
    rate = flash_rate(luma, fps, loops=strict)
    if say:
        say(
            f"flash: {name}: at most {rate} in any second (limit {MAX_FLASH_HZ} Hz), "
            f"biggest brightness jump {jump:.0f}/255"
        )
    problems = []
    if rate > MAX_FLASH_HZ:
        problems.append(f"{rate} flashes in one second, over the {MAX_FLASH_HZ} a second that is safe to watch")
    if strict and jump >= FLASH_LIMIT:
        problems.append(f"a brightness jump of {jump:.0f}/255 between two frames: no flashing (limit {FLASH_LIMIT:g})")
    elif strict and rate:  # a flash that rises and falls over several frames is still one
        problems.append(f"it flashes ({rate} in one second): no flashing")
    return [platforms.Finding(level, who, "flash", p) for p in problems]


def crossfade_loop(frames: list[np.ndarray], overlap: int) -> list[np.ndarray]:
    """N + overlap consecutive frames in, N out, the last flowing into the first: the tail's
    `overlap` frames are blended into the head on a smoothstep ramp. Frames are uint8 arrays."""
    if overlap < 1 or overlap >= len(frames):
        raise ValueError(f"overlap must be 1 to {len(frames) - 1} frames, got {overlap}")
    n = len(frames) - overlap
    out = []
    for i in range(n):
        f = frames[i].astype(np.float32)
        if i < overlap:
            a = (i + 0.5) / overlap
            a = a * a * (3 - 2 * a)
            f = a * f + (1 - a) * frames[n + i].astype(np.float32)
        out.append(np.clip(np.rint(f), 0, 255).astype(np.uint8))
    return out


def rebound(frames: list) -> list:
    """Forward, then backward, without showing either turn-around frame twice."""
    return list(frames) + list(frames[-2:0:-1])


# --------------------------------------------------------------------------
# a file
# --------------------------------------------------------------------------
def _ffprobe_json(path: str) -> dict:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        raise RuntimeError("ffprobe was not found on PATH (it comes with ffmpeg)")
    return json.loads(read_bytes([
        ffprobe, "-v", "error", "-show_entries",
        "stream=codec_type,codec_name,profile,width,height,pix_fmt,sample_aspect_ratio,color_range,"
        "color_space,color_primaries,color_transfer,r_frame_rate:format=duration,size",
        "-of", "json", path,
    ], path))


def decode_grey(path: str, size: tuple[int, int] = MEASURE_SIZE) -> np.ndarray:
    """Every frame of a video as small grey frames, (n, h, w) uint8, scaled with area averaging."""
    w, h = size
    raw = read_bytes([
        require_ffmpeg(), "-v", "error", "-nostdin", "-i", path,
        "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-",
    ], path)
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w)


def stream_findings(probe: dict, platform: str | None) -> list[str]:
    """What ffprobe's answer says against a platform's entry and the render colour, one line each,
    starting with its level (refuse / warn)."""
    streams = probe.get("streams", [])
    v = next((s for s in streams if s.get("codec_type") == "video"), None)
    if v is None:
        return ["refuse: no video stream"]
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    num, _, den = str(v.get("r_frame_rate", "0/1")).partition("/")
    fps = float(num) / float(den or 1) if float(den or 1) else None
    seconds = float(probe.get("format", {}).get("duration", 0) or 0) or None
    size_mb = int(probe.get("format", {}).get("size", 0) or 0) / platforms.MB or None
    out = []
    if platform:
        for f in platforms.check_video(platform, int(v["width"]), int(v["height"]), fps, seconds, has_audio, size_mb):
            if f.level in ("refuse", "warn"):
                out.append(f"{f.level}: {f.rule}: {f.message}")
    if v.get("pix_fmt") != "yuv420p":
        out.append(f"refuse: pixel format: {v.get('pix_fmt')}, not yuv420p (most players and uploaders want 8-bit 4:2:0)")
    for key, want in (("color_range", "tv"), ("color_space", "bt709"), ("color_primaries", "bt709"), ("color_transfer", "bt709")):
        if v.get(key) != want:
            out.append(f"warn: colour: {key} is {v.get(key) or 'unset'}, not {want} (a player may decode it a step too bright or dark)")
    sar = v.get("sample_aspect_ratio")
    if sar not in (None, "1:1", "0:1", "N/A"):
        out.append(f"refuse: pixels: sample aspect ratio {sar}, not 1:1 (the uploader reads the ratio from the pixels)")
    return out


def check_loop(path: str, *, platform: str | None = None, hard_cut: bool = False) -> LoopReport:
    """Measure a loop file and hold it to a platform (an id or alias from render/platforms.py)."""
    if platform:
        platform = platforms.get(platform).id
    report = loop_report(decode_grey(path), hard_cut=hard_cut)
    report.findings = stream_findings(_ffprobe_json(path), platform)
    return report


def format_report(path: str, r: LoopReport) -> str:
    seam = "a hard cut, by design" if r.hard_cut else ("seamless" if r.seam_ok else "a visible seam")
    lines = [
        f"{path}: {'PASS' if r.ok else 'FAIL'}",
        f"  {r.frames} frames; steps median {r.step_median}, p90 {r.step_p90}, max {r.step_max}",
        f"  seam {r.seam} ({seam}{'' if r.hard_cut else f'; the limit is max(p90, {SEAM_MEDIAN_K} x median)'})",
        f"  biggest brightness jump {r.max_luma_jump}/255 at frame {r.flash_at}"
        f"{' (the seam)' if r.flash_at == 0 else ''}: {'ok' if r.flash_ok else f'a flash (limit {FLASH_LIMIT:g})'}",
    ]
    lines += [f"  {f}" for f in r.findings]
    return "\n".join(lines)
