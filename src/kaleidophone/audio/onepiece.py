"""
Is the song under a film one uncut piece of the song?

    kaleidophone one-piece film.mp4 [film.mp4 ...] --song song.wav [--json out.json]

A reel is a minute of a song that is longer. The pictures may come from
anywhere, but a listener who knows the song hears every bar that is missing,
and an artist hears it first: the makers of these films cut a chorus onto a
verse, on the bar line and without a click, and he asked why the music was cut
"in a strange way". So the rule is that the song runs on, and this is the proof
of it (docs/TECHNIQUES.md, "The song is one piece").

Every two seconds of the film's sound are looked for in the song with a
normalised cross-correlation. In an uncut piece they all lie the same distance
from their place in the film; where that distance changes, something was cut,
and the report says where in the film and where in the song. It doesn't mind a
limiter, another level, a fade at the end or an AAC encode. A bar that the song
plays twice, sample for sample, fits in two places: then the place where it
should be counts, as long as it fits there as well as anywhere.

`pieces()` is the measuring, on two arrays of mono sound; `one_piece()` decodes
a film and a song with ffmpeg first. The command's exit code is 0 when every
film is one piece and 3 when one isn't.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field

import numpy as np

from kaleidophone.render._ffmpeg_util import decode_f32le

RATE = 8000  # Hz: enough to tell one beat from the next, small enough to search a whole song at once
WINDOW = 2.0  # seconds looked for at a time
EVERY = 2.5  # ... and how far apart
TOLERANCE = 0.012  # seconds a window may lie off its place: an encoder's delay is constant, a cut isn't
ALIKE = 0.5  # below this a window wasn't found at all (silence, a voice-over, another song)
AS_GOOD = 0.02  # a window that repeats: its own place counts if it fits this nearly as well as the best


@dataclass
class Piece:
    """One uncut stretch: from `film` to `film_end` seconds of the film the song runs on from `song`."""

    film: float
    film_end: float
    song: float


@dataclass
class OnePieceReport:
    seconds: float  # how long the film is
    alike: float  # how well the worst window was found, 0 to 1
    pieces: list[Piece] = field(default_factory=list)
    lost: list[float] = field(default_factory=list)  # seconds of the film whose sound isn't in the song

    @property
    def ok(self) -> bool:
        return len(self.pieces) == 1 and not self.lost

    def to_dict(self) -> dict:
        return {**asdict(self), "ok": self.ok}


def _likeness(window: np.ndarray, song: np.ndarray, spectrum: np.ndarray, energy: np.ndarray, n: int) -> np.ndarray:
    """How alike `window` and the song are at every place in the song, -1 to 1."""
    dots = np.fft.irfft(spectrum * np.conj(np.fft.rfft(window, n)), n)[: len(song) - len(window) + 1]
    loud = np.sqrt(np.maximum(energy[len(window) :] - energy[: -len(window)], 1e-9))
    return dots / (loud * np.sqrt(float(window @ window)) + 1e-9)


def pieces(film: np.ndarray, song: np.ndarray, rate: int = RATE) -> OnePieceReport:
    """Find `film`'s sound in `song`'s (both mono, at `rate`) and say which uncut pieces it is made of."""
    film, song = np.asarray(film, np.float64), np.asarray(song, np.float64)
    size, seconds = int(WINDOW * rate), len(film) / rate
    if len(song) <= size:
        raise ValueError(f"the song is only {len(song) / rate:.1f} s long")
    starts = np.arange(0.3, seconds - WINDOW - 0.2, EVERY) if seconds > WINDOW + 0.6 else np.array([0.0])
    if len(film) < size:
        raise ValueError(f"the film is only {seconds:.1f} s long: nothing to look for")
    n = 1 << int(np.ceil(np.log2(len(song) + size)))
    spectrum, energy = np.fft.rfft(song, n), np.cumsum(np.r_[0.0, song * song])
    found: list[tuple[float, float, float]] = []  # film second, song second minus film second, likeness
    lost, worst, silent = [], 1.0, 1e-4
    for t in starts:
        window = film[int(t * rate) : int(t * rate) + size]
        if np.sqrt(np.mean(window * window)) < silent:
            continue  # nothing sounds here, so nothing can be cut here
        like = _likeness(window, song, spectrum, energy, n)
        at = int(like.argmax())
        if found:  # does it fit where the last one says it should lie? Then it lies there
            due = round((t + found[-1][1]) * rate)
            near = range(max(0, due - 40), min(len(like), due + 41))
            if len(near) and like[near.start : near.stop].max() >= like[at] - AS_GOOD:
                at = near.start + int(like[near.start : near.stop].argmax())
        worst = min(worst, float(like[at]))
        if like[at] < ALIKE:
            lost.append(round(float(t), 2))
            continue
        found.append((float(t), at / rate - float(t), float(like[at])))
    out: list[Piece] = []
    for t, off, _ in found:
        if out and abs(off - (out[-1].song - out[-1].film)) <= TOLERANCE:
            out[-1].film_end = round(t + WINDOW, 3)
        else:
            out.append(Piece(film=round(t, 3), film_end=round(t + WINDOW, 3), song=round(t + off, 3)))
    if out:  # the first piece begins with the film
        out[0].song, out[0].film = round(out[0].song - out[0].film, 3), 0.0
        if len(out) == 1 and not lost:
            out[0].film_end = round(seconds, 3)
    return OnePieceReport(seconds=round(seconds, 3), alike=round(worst, 3), pieces=out, lost=lost)


def mono(path: str) -> np.ndarray:
    return np.frombuffer(decode_f32le(path, sample_rate=RATE, channels=1), np.float32)


def one_piece(film: str, song: str) -> OnePieceReport:
    return pieces(mono(film), mono(song))


def clock(seconds: float) -> str:
    sign, s = ("-", -seconds) if seconds < 0 else ("", seconds)
    return f"{sign}{int(s // 60)}:{s % 60:05.2f}"


def format_one_piece(film: str, r: OnePieceReport) -> str:
    if r.ok:
        return f"one piece  {film}: {r.seconds:.1f} s, the song from {clock(r.pieces[0].song)} on"
    lines = [f"CUT        {film}: {len(r.pieces)} pieces of the song"]
    lines += [f"             from {clock(p.film)} of the film the song from {clock(p.song)}" for p in r.pieces]
    if r.lost:
        lines.append("             not in the song at " + ", ".join(clock(t) for t in r.lost))
    return "\n".join(lines)
