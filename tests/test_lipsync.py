"""audio/lipsync.py: a take located in a song from its mouth, on synthetic series."""

import numpy as np
import pytest

from kaleidophone.audio import lipsync as ls

RATE = 15.0


def song_voice(seconds=120, seed=3):
    """A voice that sings in phrases: bursts of activity with gaps, at RATE."""
    rng = np.random.default_rng(seed)
    n = int(seconds * RATE)
    v = np.zeros(n)
    t = 2.0
    while t < seconds - 3:
        a, b = int(t * RATE), int((t + rng.uniform(1.5, 4.5)) * RATE)
        v[a:b] = 0.5 + 0.5 * rng.random(b - a)
        t += (b - a) / RATE + rng.uniform(0.6, 2.5)
    return v


def mouth_for(voice, start, length, seed=5, lag_frames=1, dropouts=0.1):
    """What a camera sees of a mouth singing `voice` from `start` s: opening follows the voice a frame
    late, plus noise, with frames where no face was found (NaN)."""
    rng = np.random.default_rng(seed)
    a = int(start * RATE)
    seg = voice[a - lag_frames: a - lag_frames + int(length * RATE)]
    o = 0.05 + 0.3 * seg + 0.04 * rng.standard_normal(len(seg))
    o[rng.random(len(o)) < dropouts] = np.nan
    return o


@pytest.mark.parametrize("start", [12.0, 30.5, 47.4, 80.2, 100.1])
def test_a_take_is_found_within_a_frame_or_two(start):
    v = song_voice()
    loc = ls.locate_take(mouth_for(v, start, 20, seed=int(start)), v, RATE)
    assert abs(loc.offset - start) <= 2 / RATE + 1e-9
    assert loc.confident and loc.z_fine >= 6 and loc.coarse[0].offset == pytest.approx(loc.offset, abs=0.8)


def test_a_mouth_that_matches_nothing_is_not_confident():
    v = song_voice()
    rng = np.random.default_rng(11)
    loc = ls.locate_take(0.1 + 0.05 * rng.random(300), v, RATE)
    assert not loc.confident


def test_gaps_are_filled_and_a_faceless_take_is_an_error():
    assert ls.fill_gaps(np.array([np.nan, 1.0, np.nan, 3.0, np.nan])).tolist() == [1.0, 1.0, 2.0, 3.0, 3.0]
    with pytest.raises(ValueError, match="no finite value"):
        ls.fill_gaps(np.array([np.nan, np.nan]))
    with pytest.raises(ValueError, match="shorter than two seconds"):
        ls.locate_take(np.ones(10), song_voice(), RATE)


def test_robust_peaks_finds_a_series_inside_another_and_respects_the_bounds():
    rng = np.random.default_rng(2)
    b = rng.standard_normal(2000)
    a = b[700:900].copy()
    (best, *_rest) = ls.robust_peaks(a, b, 10.0)
    assert best.offset == pytest.approx(70.0) and best.z > 10
    bounded = ls.robust_peaks(a, b, 10.0, lo=10, hi=20, top=1)
    assert 10 <= bounded[0].offset <= 20 and bounded[0].z < best.z
    assert ls.robust_peaks(a, b, 10.0, lo=50, hi=40) == []


def test_the_voice_is_the_master_minus_the_instrumental():
    sr = 8000
    t = np.arange(sr * 4) / sr
    inst = 0.3 * np.sin(2 * np.pi * 110 * t)  # the beat lives under the voice band
    voice = np.where((t > 1) & (t < 2), 0.4 * np.sin(2 * np.pi * 600 * t), 0.0)
    v, rate = ls.voice_activity(inst + voice, inst, sr, hop=256, n_fft=1024)
    assert rate == sr / 256
    sec = lambda s: int(s * rate)  # noqa: E731
    assert v[sec(1.2):sec(1.8)].mean() > 10 * (v[sec(2.6):sec(3.4)].mean() + 1e-6)
    with pytest.raises(ValueError):
        ls.voice_activity(inst[:100], inst[:100], sr)


def test_resample_agree_and_the_film_offset():
    x = np.arange(0, 31, dtype=float)  # 30 Hz ramp, one second
    y = ls.resample(x, 30.0, 15.0)
    assert len(y) == 16 and y[1] == pytest.approx(2.0)
    assert ls.agree([92.18, 92.243, 92.21], 1 / 30 * 2) == (True, pytest.approx(92.21))
    assert ls.agree([92.18, 92.5], 1 / 30)[0] is False
    with pytest.raises(ValueError):
        ls.agree([], 0.1)
    # a take that starts 20.75 s into the song, on a film whose frame 0 is song time 11.22 s at 30 fps
    assert ls.film_offset(20.75, 11.22, 30) == -286
