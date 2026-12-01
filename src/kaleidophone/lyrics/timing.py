"""
Line times without a model: from taps snapped to the voice, or from the voice alone.

The voice is a level and an onset strength over time, from the song pack's vocal
stem (`from_pack`) or, with no stem, from the master minus the instrumental
(`from_audio`, which is `audio.lipsync.voice_activity`).

snap()     moves each tapped line start to a clear onset near it, preferring
           one the voice reaches out of silence. People tap late or early by
           about the same amount every time, so it first measures that bias on
           the lines that start out of silence and then snaps around it.
propose()  with no taps: finds the sung phrases and fits the lines to them in
           order, each line taking a share of voice in proportion to its
           letters. A first guess to correct by tapping, not a result.

Every number in here is an inferred default, set on synthetic voices
(tests/test_lyrics.py); none has been measured on sung Persian.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

QUIET = 0.35  # seconds of silence that end a line
_SEARCH_EARLY, _SEARCH_LATE = 0.45, 0.25  # around a raw tap, before its bias is known
_SEARCH_BIASED = 0.30  # around a bias-corrected tap
_BREATH = 0.2  # seconds of silence before an onset that make it a phrase start
_PHRASE_BONUS = 0.3  # how much nearer a phrase start counts than a syllable inside a phrase
_BIAS_LINES = 4  # fewer lines than this say nothing about a bias


@dataclass(frozen=True)
class Voice:
    level: np.ndarray  # how loud the voice is, any scale from silence upwards
    onset: np.ndarray  # how much something starts there
    rate: float  # frames a second
    t0: float = 0.0  # the song time of frame 0

    @property
    def dur(self) -> float:
        return self.t0 + len(self.level) / self.rate

    def index(self, t: float) -> int:
        return int(np.clip(round((t - self.t0) * self.rate), 0, len(self.level) - 1))

    def time(self, i: int) -> float:
        return self.t0 + i / self.rate

    def gate(self) -> np.ndarray:
        """Where someone is singing: on above 20% of the range, off below 12%."""
        lo, hi = np.percentile(self.level, [5, 99])  # 99: a voice may fill very little of a song
        if hi - lo <= 1e-9:
            return np.zeros(len(self.level), dtype=bool)
        on, off = lo + 0.20 * (hi - lo), lo + 0.12 * (hi - lo)
        out = np.zeros(len(self.level), dtype=bool)
        singing = False
        for i, value in enumerate(self.level):
            singing = value > (off if singing else on)
            out[i] = singing
        return out

    def onsets(self) -> np.ndarray:
        """Song times of the clear onsets: peaks of the onset strength, at least 50 ms
        apart, a quarter of the strongest or more, with voice right after."""
        o = self.onset
        if not np.any(o > 0):
            return np.empty(0)
        floor = 0.25 * np.percentile(o[o > 0], 98)
        reach = max(1, round(0.05 * self.rate))
        gate, ahead = self.gate(), max(1, round(0.1 * self.rate))
        out = []
        for i in np.flatnonzero(o >= floor):
            window = o[max(0, i - reach): i + reach + 1]
            if o[i] < window.max() or not gate[i: i + ahead].any():
                continue
            if out and self.time(i) - out[-1] < 0.05:
                continue
            out.append(self.time(i))
        return np.asarray(out)


def from_series(level: np.ndarray, rate: float, onset: np.ndarray | None = None, t0: float = 0.0) -> Voice:
    level = np.asarray(level, dtype=np.float64)
    if len(level) < 2:
        raise ValueError("the voice series is empty")
    if onset is None:
        onset = np.clip(np.diff(level, prepend=level[0]), 0, None)
    onset = np.asarray(onset, dtype=np.float64)
    n = min(len(level), len(onset))
    return Voice(level[:n], onset[:n], float(rate), float(t0))


def from_pack(pack: dict, stem: str | None = None) -> Voice:
    """The vocal stem of a song pack, already on the master's clock."""
    from kaleidophone.audio.envelope import VOCAL_STEMS

    stems = pack.get("stems") or {}
    name = stem or next((n for n in stems if n.lower() in VOCAL_STEMS), None)
    if name is None or name not in stems:
        have = ", ".join(sorted(stems)) or "none"
        raise ValueError(
            f"the song pack has no vocal stem to listen to (stems: {have}). Make it with "
            f"`kaleidophone envelope master.wav --stem vocals=vocals.wav`, name the stem with --stem, "
            f"or give --master and --instrumental instead."
        )
    envelopes = stems[name]
    return from_series(envelopes["rms"], pack["fps"], envelopes.get("flux"))


def from_audio(master: str, instrumental: str) -> Voice:
    """The voice of a master minus its instrumental, on one timeline."""
    from kaleidophone.audio.lipsync import voice_activity_files

    sr, n_fft = 22050, 2048  # voice_activity()'s own
    level, rate = voice_activity_files(master, instrumental, sr)
    # a frame is labelled by where its window starts; what it hears is half a window later
    return from_series(level, rate, t0=n_fft / 2 / sr)


# --------------------------------------------------------------------------
# taps
# --------------------------------------------------------------------------
def last_taps(doc: dict) -> dict[int, tuple[float, float | None]]:
    """{line number: (tap, release or None)} from the tap passes, a later pass winning."""
    out: dict[int, tuple[float, float | None]] = {}
    for tap_pass in doc.get("passes", []):
        if tap_pass.get("kind") != "tap":
            continue
        for tap in tap_pass.get("taps", []):
            out[int(tap["line"])] = (float(tap["t"]), None if tap.get("release") is None else float(tap["release"]))
    return out


def _after_a_breath(voice: Voice, gate: np.ndarray, t: float) -> bool:
    """Whether the voice was silent for most of the moment before `t`."""
    i = voice.index(t)
    before = gate[max(0, i - round(_BREATH * voice.rate)): max(0, i - round(0.03 * voice.rate))]
    return len(before) > 0 and before.mean() < 0.2


def move(doc: dict, offset: float, master_sha256: str) -> None:
    """Carry the times over to a master that starts `offset` seconds later: the taps as a
    new pass (the old one is kept), and the times set by hand, which snap leaves alone."""
    taps = [
        {"line": n, "t": round(max(0.0, t + offset), 3),
         "release": None if release is None else round(max(0.0, release + offset), 3)}
        for n, (t, release) in sorted(last_taps(doc).items())
    ]
    if taps:
        doc["passes"].append(
            {"kind": "tap", "rate": None, "master_sha256": master_sha256, "moved": offset, "taps": taps})
    for line in doc["lines"]:
        if line.get("source") == "hand" and line.get("start") is not None:
            line.update(start=round(max(0.0, line["start"] + offset), 3),
                        end=round(max(0.05, line["end"] + offset), 3))


def _pick(voice: Voice, gate: np.ndarray, onsets: np.ndarray, target: float, early: float, late: float,
          after: float) -> float | None:
    near = onsets[(onsets >= max(target - early, after)) & (onsets <= target + late)]
    if not len(near):
        return None
    return float(min(near, key=lambda t: abs(t - target) - (_PHRASE_BONUS if _after_a_breath(voice, gate, t) else 0.0)))


def _first_silence(voice: Voice, gate: np.ndarray, start: float, limit: float) -> float | None:
    """Where the first QUIET-long silence after `start` begins, if it begins before `limit`."""
    need = round(QUIET * voice.rate)
    run = 0
    for i in range(voice.index(start + 0.2), len(gate)):
        run = 0 if gate[i] else run + 1
        if run == 1 and voice.time(i) >= limit:
            return None
        if run >= need:
            return voice.time(i - need + 1)
    return None


def _voice_off_near(voice: Voice, gate: np.ndarray, t: float, reach: float = 0.4) -> float | None:
    lo, hi = voice.index(t - reach), voice.index(t + reach)
    offs = [voice.time(i) for i in range(max(1, lo), hi + 1) if gate[i - 1] and not gate[i]]
    return min(offs, key=lambda x: abs(x - t)) if offs else None


def line_end(voice: Voice, gate: np.ndarray, start: float, limit: float, release: float | None = None) -> float:
    """Where a line starting at `start` ends, no later than `limit` (the next line)."""
    if release is not None:
        end = _voice_off_near(voice, gate, release)
        end = release if end is None else end
    else:
        end = _first_silence(voice, gate, start, limit)
        end = limit if end is None else end
    return min(max(end, start + 0.2), limit)


def snap(doc: dict, voice: Voice, *, force: bool = False) -> dict:
    """Time every tapped line from its tap and the voice. Lines marked `hand` are left
    alone unless `force`. Returns {"snapped", "unclear", "bias"}."""
    taps = last_taps(doc)
    taps = {n: v for n, v in taps.items() if 1 <= n <= len(doc["lines"])}
    if not taps:
        raise ValueError("no taps in this file: run `kaleidophone lyrics tap` first, or `propose`")
    gate, onsets = voice.gate(), voice.onsets()

    found = []
    for t, _ in taps.values():
        p = _pick(voice, gate, onsets, t, _SEARCH_EARLY, _SEARCH_LATE, 0.0)
        # only a phrase start says how late the tap was: inside a phrase any syllable could be the one
        if p is not None and _after_a_breath(voice, gate, p):
            found.append(p - t)
    bias = float(np.median(found)) if len(found) >= _BIAS_LINES else 0.0

    starts: dict[int, tuple[float, bool]] = {}
    previous = -1.0
    for n in sorted(taps):
        line = doc["lines"][n - 1]
        if line.get("source") == "hand" and not force:
            previous = line["start"]
            continue
        target = taps[n][0] + bias
        after = previous + 0.1
        p = _pick(voice, gate, onsets, target, _SEARCH_BIASED, _SEARCH_BIASED, after)
        start = max(p if p is not None else target, after, 0.0)
        starts[n] = (start, p is not None)
        previous = start

    unclear = []
    for n, (start, clear) in starts.items():
        line = doc["lines"][n - 1]
        limit = _next_start(doc, starts, n, voice.dur)
        release = taps[n][1]
        end = line_end(voice, gate, start, limit, None if release is None else release + bias)
        line.update(start=round(start, 3), end=round(max(end, start + 0.05), 3), source="snap", clear=clear)
        if not clear:
            unclear.append(n)
    return {"snapped": len(starts), "unclear": unclear, "bias": round(bias, 3)}


def _next_start(doc: dict, starts: dict[int, tuple[float, bool]], n: int, dur: float) -> float:
    for later in range(n + 1, len(doc["lines"]) + 1):
        if later in starts:
            return starts[later][0] - 0.02
        line = doc["lines"][later - 1]
        if line.get("start") is not None:
            return line["start"] - 0.02
    return min(dur, starts[n][0] + 8.0)


# --------------------------------------------------------------------------
# no taps
# --------------------------------------------------------------------------
def phrases(voice: Voice, *, join: float = 0.25, shortest: float = 0.2) -> list[tuple[float, float]]:
    """Stretches of voice, gaps under `join` seconds closed and blips under `shortest` dropped."""
    gate = voice.gate()
    edges = np.flatnonzero(np.diff(np.concatenate([[0], gate.astype(np.int8), [0]])))
    out: list[tuple[float, float]] = []
    for a, b in zip(edges[::2], edges[1::2]):
        start, end = voice.time(int(a)), voice.time(int(b))
        if out and start - out[-1][1] < join:
            out[-1] = (out[-1][0], end)
        else:
            out.append((start, end))
    return [(a, b) for a, b in out if b - a >= shortest]


def _split_to(voice: Voice, parts: list[tuple[float, float]], count: int) -> list[tuple[float, float]]:
    """At least `count` phrases: the longest is cut at its quietest point until there are."""
    parts = list(parts)
    while len(parts) < count:
        k = max(range(len(parts)), key=lambda i: parts[i][1] - parts[i][0])
        a, b = parts[k]
        if b - a < 0.4:
            raise ValueError(f"the voice holds too little to fit {count} lines into: tap them instead")
        lo, hi = voice.index(a + 0.25 * (b - a)), voice.index(b - 0.25 * (b - a))
        cut = voice.time(lo + int(np.argmin(voice.level[lo: hi + 1])))
        parts[k: k + 1] = [(a, cut), (cut, b)]
    return parts


def fit(weights: list[float], parts: list[tuple[float, float]], *, group: int = 8, skip: int = 6) -> list[tuple[int, int]]:
    """Give each line, in order, one run of phrases (first, last): its voiced time as near
    its share of the whole as possible. Phrases no line takes (ad-libs, breaths) cost
    most of their length."""
    n, m = len(weights), len(parts)
    lengths = [b - a for a, b in parts]
    total = sum(lengths)
    expected = [max(0.1, w / sum(weights) * total) for w in weights]
    cum = np.concatenate([[0.0], np.cumsum(lengths)])
    best = np.full((n + 1, m + 1), np.inf)  # best[i][j]: i lines placed in the first j phrases
    back: dict[tuple[int, int], tuple[int, int]] = {}
    best[0, 0] = 0.0
    for i in range(1, n + 1):
        for j in range(i, m + 1):
            for first in range(max(1, j - group + 1), j + 1):  # 1-based phrase numbers
                span = cum[j] - cum[first - 1]
                inside = (parts[j - 1][1] - parts[first - 1][0]) - span
                own = (span - expected[i - 1]) ** 2 / expected[i - 1] + 0.5 * inside
                for previous in range(max(i - 1, first - 1 - skip), first):
                    cost = best[i - 1, previous] + 0.8 * (cum[first - 1] - cum[previous]) + own
                    if cost < best[i, j]:
                        best[i, j] = cost
                        back[(i, j)] = (previous, first)
    end = min(range(n, m + 1), key=lambda j: best[n, j] + 0.8 * (cum[m] - cum[j]))
    if not np.isfinite(best[n, end]):
        raise ValueError("the lines could not be fitted to the voice: tap them instead")
    out = []
    j = end
    for i in range(n, 0, -1):
        previous, first = back[(i, j)]
        out.append((first - 1, j - 1))
        j = previous
    return out[::-1]


def propose(doc: dict, voice: Voice, *, force: bool = False) -> dict:
    """Times for every line from the voice alone. Refuses to write over tapped or hand-made
    times unless `force`."""
    kept = [n for n, line in enumerate(doc["lines"], 1) if line.get("source") in ("tap", "snap", "hand")]
    if kept and not force:
        raise ValueError(f"{len(kept)} line(s) already have tapped or hand times: --force writes over them")
    found = phrases(voice)
    if not found:
        raise ValueError("no voice found in this stem")
    parts = _split_to(voice, found, len(doc["lines"]))
    weights = [max(1, len(line["align"].replace(" ", ""))) for line in doc["lines"]]
    starts = {a for a, _ in found}  # a start made by cutting a phrase is a guess
    for line, (first, last) in zip(doc["lines"], fit(weights, parts)):
        line.update(start=round(parts[first][0], 3), end=round(parts[last][1], 3), source="propose",
                    clear=parts[first][0] in starts)
    return {"proposed": len(doc["lines"]), "phrases": len(found),
            "unclear": [n for n, line in enumerate(doc["lines"], 1) if not line["clear"]]}
