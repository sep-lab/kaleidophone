"""audio/onepiece.py: the song under a film, one piece or cut, on sound made here."""

import json

import numpy as np
import pytest

from kaleidophone.audio import onepiece
from kaleidophone.cli import main

RATE = onepiece.RATE


def song(seconds=60.0, seed=3, bpm=120):
    """Noise bursts and moving tones on a grid: no two bars alike, as in a song that is played."""
    rng = np.random.default_rng(seed)
    n = int(seconds * RATE)
    t = np.arange(n) / RATE
    x = 0.12 * np.sin(2 * np.pi * np.cumsum(180 + 60 * np.interp(t, np.arange(0, seconds + 1, 0.7), rng.normal(size=len(np.arange(0, seconds + 1, 0.7))))) / RATE)
    for k in range(int(seconds * bpm / 60 * 2)):
        a = int(k * 30 / bpm * RATE)
        hit = rng.normal(size=1200) * np.exp(-np.arange(1200) / 200) * rng.uniform(0.1, 0.9)
        x[a : a + 1200] += hit[: max(0, n - a)]
    return x


def cut(x, a, d):
    return x[int(a * RATE) : int((a + d) * RATE)].copy()


def test_a_piece_of_the_song_is_one_piece_whatever_was_done_to_its_level():
    s = song()
    film = np.tanh(cut(s, 21.5, 20) * 2.5) * 0.7  # louder, limited
    film[-RATE:] *= np.linspace(1, 0, RATE)  # and faded out
    r = onepiece.pieces(film, s)
    assert r.ok and len(r.pieces) == 1 and r.alike > 0.8
    assert r.pieces[0].song == pytest.approx(21.5, abs=0.002) and r.pieces[0].film_end == 20.0


def test_an_encoders_delay_is_no_cut():
    s = song()
    film = np.r_[np.zeros(170), cut(s, 10, 15)]  # 21 ms of silence in front, as AAC has it
    r = onepiece.pieces(film, s)
    assert r.ok and r.pieces[0].song == pytest.approx(10 - 170 / RATE, abs=0.002)


def test_a_missing_bar_is_found_and_named():
    s = song()
    film = np.r_[cut(s, 10, 12), cut(s, 26, 14)]  # two bars are gone after 12 s
    r = onepiece.pieces(film, s)
    assert not r.ok and len(r.pieces) == 2
    assert r.pieces[0].song == pytest.approx(10, abs=0.005)
    assert r.pieces[1].song - r.pieces[1].film == pytest.approx(14, abs=0.005) and 9 < r.pieces[1].film < 15
    text = onepiece.format_one_piece("reel.mp4", r)
    assert text.startswith("CUT") and "2 pieces" in text and "0:10.00" in text


def test_a_loop_the_song_really_plays_twice_is_not_called_a_cut():
    bar = song(4, seed=9)
    s = np.r_[song(8), bar, bar, bar, bar, song(12, seed=5)]  # four bars alike, sample for sample
    r = onepiece.pieces(cut(s, 4, 24), s)
    assert r.ok, onepiece.format_one_piece("x", r)


def test_another_song_is_not_in_the_song_and_silence_says_nothing():
    s = song()
    r = onepiece.pieces(song(20, seed=77), s)
    assert not r.ok and len(r.lost) >= 6 and not r.pieces
    half = cut(s, 5, 20)
    half[: 8 * RATE] = 0  # it is silent at first: nothing is known about that part, nothing is wrong with it
    assert onepiece.pieces(half, s).ok


def test_too_short_to_say_is_an_error():
    s = song(20)
    with pytest.raises(ValueError, match=r"the film is only 1\.0 s long"):
        onepiece.pieces(s[:RATE], s)
    with pytest.raises(ValueError, match="the song is only"):
        onepiece.pieces(s, s[:RATE])


def test_the_command_exits_3_on_a_cut_and_prints_json(monkeypatch, capsys):
    s = song()
    sounds = {"song.wav": s, "good.mp4": cut(s, 3, 15), "bad.mp4": np.r_[cut(s, 3, 8), cut(s, 30, 8)]}
    monkeypatch.setattr(onepiece, "mono", lambda f: sounds[f])
    assert main(["one-piece", "good.mp4", "--song", "song.wav"]) == 0
    assert "one piece  good.mp4: 15.0 s, the song from 0:03.00 on" in capsys.readouterr().out
    assert main(["one-piece", "good.mp4", "bad.mp4", "--song", "song.wav", "--json"]) == 3
    lines = [json.loads(line) for line in capsys.readouterr().out.splitlines()]
    assert [x["ok"] for x in lines] == [True, False] and len(lines[1]["pieces"]) == 2
