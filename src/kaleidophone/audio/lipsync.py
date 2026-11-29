"""
Where a sung take sits in the song, from the picture alone when the sound can't say.

A take filmed while singing along on headphones carries almost none of the song
in its own audio, so lining the take's sound up with the master -- the usual
way, and what `kaleidophone master-check` does between two masters -- finds
nothing (measured on one release: 0 of 8 takes located). What the take does
carry is a mouth. This module lines up a mouth with a voice:

1. The voice, without a speech model: the vocal master minus the instrumental
   on the same timeline (same beat, same edit), in the band a voice lives in
   (200-4000 Hz), half-wave rectified -- `voice_activity()`. Where only a mix
   exists, any vocal-activity series at a known rate will do.
2. The mouth: its opening per frame, from face landmarks -- inner-lip height
   over mouth width, NaN where no face was found. The landmarks are measured
   outside this module (on a Mac, Apple Vision's face-landmarks request,
   through PyObjC; anything that gives lips works) and come in as numbers;
   kaleidophone never sends a frame anywhere.
3. Coarse, then fine -- `locate_take()`. Fine detail alone is unreliable (on
   that release it put a take known three ways outside its own top five). So
   first the coarse activity of each -- movement of the mouth and the voice's
   level, both averaged over 0.6 s -- finds the take's region; then a fine
   search within +-0.8 s of it, on the detail with the slow part removed,
   lands within a frame or two.
4. A second measurement before anything is cut on it -- `agree()`: the take's
   own voice against the isolated voice, or the headphone bleed's phase
   against the instrumental's onsets, from `robust_peaks()` on those series.
   Three that agree within a frame are a lock; one alone is a guess.

Scores are robust z-scores of the cross-correlation (median and MAD), so a
take that matches nowhere reads low instead of picking its least-bad offset.
Every function is plain numpy on arrays; nothing here decodes a file except
`voice_activity_files()`, which uses the same ffmpeg decode as the envelope.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Candidate:
    offset: float  # seconds: where the take's first sample sits on the song's clock
    z: float  # robust z-score of the correlation there


@dataclass(frozen=True)
class Location:
    offset: float  # the fine answer, seconds of song time at the take's start
    z_coarse: float
    z_fine: float
    coarse: tuple[Candidate, ...]  # the coarse search's best few, for the record

    @property
    def confident(self) -> bool:
        """The fine match stands out: a robust z of 6 or more where a mouth that matches nothing reads
        about 2. An inferred default, set on synthetic takes (tests/test_lipsync.py): it says an answer
        is worth a second measurement, not that it needs none (agree())."""
        return self.z_fine >= 6.0


# --------------------------------------------------------------------------
# series
# --------------------------------------------------------------------------
def fill_gaps(x: np.ndarray) -> np.ndarray:
    """NaN (no face) filled by linear interpolation from the frames either side; held at the ends."""
    x = np.asarray(x, dtype=np.float64)
    ok = np.isfinite(x)
    if ok.all():
        return x.copy()
    if not ok.any():
        raise ValueError("the series has no finite value at all (no face found in any frame?)")
    idx = np.arange(len(x))
    return np.interp(idx, idx[ok], x[ok])


def moving_mean(x: np.ndarray, w: int) -> np.ndarray:
    w = max(1, int(w))
    if w == 1:
        return np.asarray(x, dtype=np.float64).copy()
    k = np.ones(w) / w
    pad = np.pad(np.asarray(x, dtype=np.float64), (w // 2, w - 1 - w // 2), mode="edge")
    return np.convolve(pad, k, mode="valid")


def highpass(x: np.ndarray, w: int) -> np.ndarray:
    """The detail: x minus its moving mean over w samples (the slow part removed)."""
    return np.asarray(x, dtype=np.float64) - moving_mean(x, w)


def resample(x: np.ndarray, rate_in: float, rate_out: float) -> np.ndarray:
    """A series at another rate, by linear interpolation on the same clock."""
    x = np.asarray(x, dtype=np.float64)
    n_out = int(np.floor((len(x) - 1) / rate_in * rate_out)) + 1
    return np.interp(np.arange(n_out) / rate_out, np.arange(len(x)) / rate_in, x)


def mouth_activity(opening: np.ndarray, rate: float, win: float = 0.6) -> np.ndarray:
    """How much the mouth is doing: its movement (|first difference|) plus its opening, each averaged
    over `win` seconds. Singing is both; a held-open mouth is only one."""
    o = fill_gaps(opening)
    move = np.abs(np.diff(o, prepend=o[0]))
    w = round(win * rate)
    a, b = moving_mean(move, w), moving_mean(o, w)
    return a / (a.std() + 1e-12) + b / (b.std() + 1e-12)


def voice_level(voice: np.ndarray, rate: float, win: float = 0.6) -> np.ndarray:
    return moving_mean(np.asarray(voice, dtype=np.float64), round(win * rate))


def voice_activity(
    master: np.ndarray, instrumental: np.ndarray, sr: int, *, hop: int = 512, n_fft: int = 2048,
    band: tuple[float, float] = (200.0, 4000.0),
) -> tuple[np.ndarray, float]:
    """The voice's level over time: |STFT(vocal master)| - |STFT(instrumental)| in `band`, rectified,
    summed over the band, lightly smoothed, scaled so its 95th percentile is 1. Mono float arrays on
    one timeline at `sr`. Returns (series, rate in frames per second)."""
    n = min(len(master), len(instrumental))
    if n < n_fft:
        raise ValueError(f"need at least {n_fft} samples of each, got {n}")
    win = np.hanning(n_fft).astype(np.float64)
    freqs = np.fft.rfftfreq(n_fft, 1.0 / sr)
    sel = (freqs >= band[0]) & (freqs < band[1])
    frames = 1 + (n - n_fft) // hop
    out = np.empty(frames)
    m = np.asarray(master[:n], dtype=np.float64)
    i_ = np.asarray(instrumental[:n], dtype=np.float64)
    for k in range(frames):
        s = k * hop
        a = np.abs(np.fft.rfft(m[s:s + n_fft] * win))[sel]
        b = np.abs(np.fft.rfft(i_[s:s + n_fft] * win))[sel]
        out[k] = np.clip(a - b, 0, None).sum()
    out = moving_mean(out, 3)
    out /= np.percentile(out, 95) + 1e-12
    return out, sr / hop


def voice_activity_files(master: str, instrumental: str, sr: int = 22050) -> tuple[np.ndarray, float]:
    """voice_activity() on two audio files, decoded by ffmpeg to mono at `sr`."""
    from kaleidophone.render._ffmpeg_util import decode_f32le

    def load(p: str) -> np.ndarray:
        return np.frombuffer(decode_f32le(p, sample_rate=sr, channels=1), dtype="<f4").astype(np.float64)

    return voice_activity(load(master), load(instrumental), sr)


# --------------------------------------------------------------------------
# matching
# --------------------------------------------------------------------------
def robust_peaks(
    a: np.ndarray, b: np.ndarray, rate: float, *, top: int = 5, sep: float = 1.0,
    lo: float | None = None, hi: float | None = None,
) -> list[Candidate]:
    """Every start time L (seconds) of series `a` inside series `b` (both at `rate`), scored by the
    correlation of the z-scored series, as a robust z-score against all the offsets tried; the best
    `top`, at least `sep` seconds apart. `a` may run past the end of `b`. lo/hi bound the search."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    a = (a - a.mean()) / (a.std() + 1e-12)
    b = (b - b.mean()) / (b.std() + 1e-12)
    full = np.correlate(np.concatenate([b, np.zeros(len(a))]), a, mode="valid") / len(a)
    i0 = 0 if lo is None else max(0, int(np.floor(lo * rate)))
    i1 = len(full) if hi is None else min(len(full), int(np.ceil(hi * rate)) + 1)
    if i1 <= i0:
        return []
    med = np.median(full)
    mad = 1.4826 * np.median(np.abs(full - med)) + 1e-12
    z = (full - med) / mad
    zz = np.full_like(z, -np.inf)
    zz[i0:i1] = z[i0:i1]
    out, s = [], max(1, round(sep * rate))
    for _ in range(top):
        i = int(np.argmax(zz))
        if not np.isfinite(zz[i]):
            break
        out.append(Candidate(round(i / rate, 4), round(float(z[i]), 2)))
        zz[max(0, i - s):i + s] = -np.inf
    return out


def locate_take(
    opening: np.ndarray, voice: np.ndarray, rate: float, *, coarse_win: float = 0.6, fine_range: float = 0.8,
    detail_win: float = 1.0,
) -> Location:
    """Where a take starts on the song's clock, from its mouth opening per frame and the voice's level,
    both at `rate` (resample() one of them first). Coarse on activity, then fine on detail within
    +-fine_range seconds of the coarse answer."""
    if len(opening) < 2 * rate:
        raise ValueError("the take is shorter than two seconds: too little to locate")
    coarse = robust_peaks(mouth_activity(opening, rate, coarse_win), voice_level(voice, rate, coarse_win), rate)
    if not coarse:
        raise ValueError("no offset could be tried: is the voice series shorter than the take?")
    c = coarse[0]
    w = round(detail_win * rate)
    fine = robust_peaks(highpass(fill_gaps(opening), w), highpass(voice, w), rate, top=1,
                        lo=c.offset - fine_range, hi=c.offset + fine_range)
    f = fine[0] if fine else c
    return Location(offset=f.offset, z_coarse=c.z, z_fine=f.z, coarse=tuple(coarse))


def agree(estimates: list[float], tol: float) -> tuple[bool, float]:
    """Whether independent estimates of one offset agree within `tol` seconds (a frame, say), and
    their median."""
    if not estimates:
        raise ValueError("no estimates")
    e = np.asarray(estimates, dtype=np.float64)
    return bool(e.max() - e.min() <= tol + 1e-9), float(np.median(e))


def film_offset(take_start: float, song_t0: float, fps: float) -> int:
    """The frame offset K that puts a located take on a film's frames: take frame = film frame + K,
    for a film whose frame 0 is song time `song_t0`."""
    return round((song_t0 - take_start) * fps)
