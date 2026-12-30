"""
What a phone gets to see.

    kaleidophone phone-check reel.mp4 [more.mp4 ...] [--height 1280 --kbps 1600] [--sheet out.jpg]

Nobody watches the file that was uploaded. A platform makes smaller ones, and on
a phone network it sends one of those: 720 pixels wide and one to two megabits.
A calm film looks the same. Salt, rain, wool and film grain don't, because
every grain of them is news to the encoder, and it pays for them with the edges
of what the eye is following.

So press the film the same way before anybody else does, and look at the seconds
that suffer most. Every second of the pressed file is measured against the film
(VMAF with its phone model where ffmpeg has libvmaf, otherwise SSIM), the
weakest ones are named, and `--sheet` puts them side by side, the film on the
left. The number says where to look. Whether it matters is for the eye: a field
of grain that turned soft can score 40 and look like what it is, a face at 75
may not (docs/TECHNIQUES.md, "What the phone gets").

The two sizes are not any platform's published ladder (none is published); they
are what a mid-size mobile rung looks like, and they are arguments.
"""

from __future__ import annotations

import json
import os
import re
import tempfile
from dataclasses import asdict, dataclass, field

import numpy as np

from kaleidophone.render._ffmpeg_util import filter_options, probe_duration, probe_stream, require_ffmpeg, run

HEIGHT = 1280  # the pressed picture's longer side
KBPS = 1600
SHOWN = 5  # how many of the weakest seconds are named
# what "weak" means on either scale: under it a second is worth looking at
LOOK_AT = {"vmaf": 60.0, "ssim": 0.88}


@dataclass
class PhoneReport:
    file: str
    scale: str  # "vmaf" (0 to 100) or "ssim" (0 to 1)
    seconds: list[float] = field(default_factory=list)  # the mean of every second

    @property
    def mean(self) -> float:
        return float(np.mean(self.seconds))

    def weakest(self, n: int = SHOWN) -> list[tuple[int, float]]:
        """The n seconds that suffer most, in the order of the film."""
        order = np.argsort(np.asarray(self.seconds), kind="stable")[:n]
        return [(int(i), self.seconds[int(i)]) for i in sorted(order)]

    @property
    def look_at(self) -> list[int]:
        return [i for i, v in enumerate(self.seconds) if v < LOOK_AT[self.scale]]

    def to_dict(self) -> dict:
        return {**asdict(self), "mean": self.mean, "look_at": self.look_at}


def per_second(frames: list[tuple[int, float]], fps: float) -> list[float]:
    """[(frame number, measure), ...] -> the mean of every whole second that has a frame."""
    if not frames:
        raise ValueError("nothing was measured")
    out: dict[int, list[float]] = {}
    for n, v in frames:
        out.setdefault(int(n / fps + 1e-6), []).append(v)
    last = max(out)
    # a last sliver of a second says little and drags the list: it joins the one before it
    if last > 0 and len(out[last]) * 4 < len(out[last - 1]):
        out[last - 1] += out.pop(last)
    return [round(float(np.mean(out[s])), 3) for s in sorted(out)]


def press_args(film: str, out: str, wide: bool, height: int, kbps: int) -> list[str]:
    scale = f"scale={height}:-2:flags=bicubic" if wide else f"scale=-2:{height}:flags=bicubic"
    return ["-i", film, "-an", "-vf", scale, "-c:v", "libx264", "-preset", "fast", "-profile:v", "high",
            "-b:v", f"{kbps}k", "-maxrate", f"{kbps * 3 // 2}k", "-bufsize", f"{kbps * 3}k", "-g", "60",
            "-pix_fmt", "yuv420p", out]  # fmt: skip


def read_vmaf(text: str) -> list[tuple[int, float]]:
    return [(f["frameNum"], f["metrics"]["vmaf"]) for f in json.loads(text)["frames"]]


def read_ssim(text: str) -> list[tuple[int, float]]:
    return [(int(m[1]) - 1, float(m[2])) for m in re.finditer(r"^n:(\d+) .*All:([\d.]+)", text, re.M)]


def phone_check(film: str, *, height: int = HEIGHT, kbps: int = KBPS, sheet: str | None = None) -> PhoneReport:
    ffmpeg = require_ffmpeg()
    w, h = (int(probe_stream(film, "v:0", k) or 0) for k in ("width", "height"))
    rate = (probe_stream(film, "v:0", "r_frame_rate") or "30/1").split("/")
    fps = float(rate[0]) / float(rate[1] if len(rate) > 1 else 1)
    if not (w and h):
        raise ValueError(f"{film}: no picture in it")
    scale = "vmaf" if filter_options(ffmpeg, "libvmaf") else "ssim"
    with tempfile.TemporaryDirectory(prefix="kaleidophone-phone-") as tmp:
        pressed, log = os.path.join(tmp, "pressed.mp4"), os.path.join(tmp, "log")
        run(ffmpeg, press_args(film, pressed, w > h, height, kbps))
        both = f"[0:v]scale={w}:{h}:flags=bicubic,setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];[a][b]"
        # the log's path goes through a filter graph: no colon, no backslash (a temporary folder has neither on
        # Linux and macOS; on Windows the drive's colon is escaped)
        to = log.replace("\\", "/").replace(":", "\\\\:")
        measure = (f"libvmaf=log_fmt=json:log_path={to}:n_threads=4:n_subsample=3:model=version=vmaf_v0.6.1\\\\:enable_transform=true"
                   if scale == "vmaf" else f"ssim=stats_file={to}")  # fmt: skip
        run(ffmpeg, ["-i", pressed, "-i", film, "-lavfi", both + measure, "-f", "null", "-"])
        with open(log, encoding="utf-8") as f:
            frames = (read_vmaf if scale == "vmaf" else read_ssim)(f.read())
        report = PhoneReport(film, scale, per_second(frames, fps))
        if sheet:
            _sheet(ffmpeg, film, pressed, report, sheet, tmp)
    return report


def _sheet(ffmpeg: str, film: str, pressed: str, report: PhoneReport, out: str, tmp: str) -> None:
    """The weakest seconds as a phone shows them, 360 pixels wide: the film, then what is left of it, five times."""
    length, pairs = probe_duration(film) or len(report.seconds), []
    for k, (second, _) in enumerate(report.weakest()):
        at, pair = f"{min(second + 0.5, max(0.0, length - 0.1)):.3f}", os.path.join(tmp, f"{k}.png")
        small = "scale=360:-2:flags=area,setsar=1"
        run(ffmpeg, ["-ss", at, "-i", film, "-ss", at, "-i", pressed, "-frames:v", "1", "-filter_complex",
                     f"[0:v]{small}[a];[1:v]{small}[b];[a][b]hstack", pair])  # fmt: skip
        pairs.append(pair)
    inputs = [x for p in pairs for x in ("-i", p)]
    stack = f"vstack=inputs={len(pairs)}" if len(pairs) > 1 else "null"
    run(ffmpeg, [*inputs, "-filter_complex", stack, "-frames:v", "1", "-q:v", "3", out])


def format_phone(r: PhoneReport) -> str:
    n = (lambda v: f"{v:.0f}") if r.scale == "vmaf" else (lambda v: f"{v:.3f}")
    weak = ", ".join(f"{s // 60}:{s % 60:02d} ({n(v)})" for s, v in r.weakest())
    tail = f"; {len(r.look_at)} s worth a look" if r.look_at else "; nothing to worry about"
    return f"{r.file}: {r.scale} {n(r.mean)} on average, weakest at {weak}{tail}"
