"""How often a delivered file flashes (render/loop.py's flash_findings), from made-up brightness curves.

No ffmpeg and no media: decode_grey is replaced by arrays built here.
"""

from __future__ import annotations

import numpy as np
import pytest

from kaleidophone.render import loop

FPS = 24


def pulses(every: int, seconds: float = 4, height: int = 90, base: int = 60) -> np.ndarray:
    """A flash that falls back over three frames, one every `every` frames."""
    luma = np.full(int(seconds * FPS), base, dtype=float)
    for start in range(0, len(luma), every):
        for i, k in enumerate((1.0, 0.65, 0.3)):
            if start + i < len(luma):
                luma[start + i] = base + height * k
    return luma


def frames_of(luma) -> np.ndarray:
    return np.repeat(np.asarray(luma, np.uint8)[:, None, None], 4, axis=1).repeat(4, axis=2)


@pytest.fixture
def decoded(monkeypatch):
    def put(luma):
        monkeypatch.setattr(loop, "decode_grey", lambda path, size=None: frames_of(luma))

    return put


@pytest.mark.parametrize(("every", "rate"), [(24, 1), (12, 2), (8, 3), (6, 4), (3, 8)])
def test_the_rate_is_the_flashes_in_the_busiest_second(every, rate):
    assert loop.flash_rate(pulses(every), FPS) == rate


def test_a_cut_to_a_brighter_shot_or_a_slow_swell_is_not_a_flash():
    cut = np.concatenate([np.full(24, 40.0), np.full(24, 200.0)])
    swell = np.linspace(0, 255, 96)
    assert loop.flash_rate(cut, FPS) == 0
    assert loop.flash_rate(swell, FPS) == 0
    assert loop.flash_rate(np.full(48, 90.0), FPS) == 0
    assert loop.flash_rate([], FPS) == 0


def test_a_loop_counts_the_flashes_across_its_seam():
    luma = np.full(48, 60.0)
    luma[0] = 200.0  # up on the way round the seam, down one frame later
    assert loop.flash_rate(luma, FPS) == 0
    assert loop.flash_rate(luma, FPS, loops=True) == 1


def test_three_flashes_a_second_pass_and_are_reported(decoded):
    decoded(pulses(8))
    said = []
    assert loop.flash_findings("out/reel.mp4", "instagram-reel", FPS, said.append) == []
    assert said == ["flash: reel.mp4: at most 3 in any second (limit 3 Hz), biggest brightness jump 90/255"]


def test_more_than_three_a_second_warns(decoded):
    decoded(pulses(3))
    (found,) = loop.flash_findings("reel.mp4", None, FPS)
    assert (found.level, found.platform, found.rule) == ("warn", "any", "flash")
    assert "8 flashes in one second" in found.message


@pytest.mark.parametrize("platform", loop.NO_FLASH_PLATFORMS)
def test_a_canvas_or_motion_art_refuses_any_flash(decoded, platform):
    decoded(pulses(24))  # one a second: fine in a reel
    (found,) = loop.flash_findings("loop.mp4", platform, FPS)
    assert found.level == "refuse" and "no flashing" in found.message
    assert loop.flash_findings("reel.mp4", "tiktok", FPS) == []


def test_a_flash_only_at_the_seam_is_refused_for_a_loop(decoded):
    decoded(np.concatenate([np.full(24, 60.0), np.linspace(60, 120, 24)]))
    (found,) = loop.flash_findings("loop.mp4", "spotify-canvas", FPS)
    assert found.level == "refuse" and "60/255" in found.message


@pytest.mark.parametrize(("platform", "level"), [("spotify-canvas", "refuse"), ("tiktok", "warn")])
def test_a_file_that_cannot_be_measured_is_not_passed(monkeypatch, platform, level):
    def broken(path, size=None):
        raise RuntimeError("ffmpeg could not read it:\nmoov atom not found")

    monkeypatch.setattr(loop, "decode_grey", broken)
    (found,) = loop.flash_findings("x.mp4", platform, FPS)
    assert found.level == level and "could not be measured (moov atom not found)" in found.message


def test_a_slow_flash_is_still_refused_for_a_canvas(decoded):
    luma = np.concatenate([np.full(24, 20.0), [40, 60, 80, 100, 80, 60, 40], np.full(24, 20.0)])
    decoded(luma)  # no step reaches the limit, and it is one flash
    (found,) = loop.flash_findings("loop.mp4", "spotify-canvas", FPS)
    assert found.level == "refuse" and "it flashes" in found.message
    assert loop.flash_findings("reel.mp4", "tiktok", FPS) == []
