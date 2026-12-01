"""render/effects.py: filter-string builders.

Pure string logic, no ffmpeg subprocess call and no real media -- see the
kaleidophone-render skill for the render pipeline this feeds into. A few of these
tests pin the specific bugs called out in the project history (see
CHANGELOG.md / this session's fixes) so they can't silently come back.
"""

from __future__ import annotations

import itertools
import typing
from types import SimpleNamespace

import pytest
from factories import make_station

from kaleidophone.render import ffmpeg_pipeline
from kaleidophone.render.effects import (
    GRAPH_EFFECT_BUILDERS,
    LINEAR_EFFECT_BUILDERS,
    color_grade,
    halation,
    kaleidoscope,
    scanlines,
    strobe,
    strobe_cuts,
)
from kaleidophone.timeline.model import Cut
from kaleidophone.timeline.schema import EffectName


def test_every_schema_effect_name_has_exactly_one_builder():
    linear = set(LINEAR_EFFECT_BUILDERS)
    graph = set(GRAPH_EFFECT_BUILDERS)
    assert linear.isdisjoint(graph)
    assert linear | graph == set(typing.get_args(EffectName))


def test_graph_effects_are_explicitly_bound_to_input_0():
    # An unbound pad in a multi-pass filter_complex chain is ambiguous about
    # which input feeds it -- every graph effect must open with [0:v].
    assert kaleidoscope().startswith("[0:v]")
    assert halation().startswith("[0:v]")


def test_strobe_never_drops_a_frame():
    # A `select`-based strobe would drop frames, shortening the segment and
    # desyncing audio. Must stay a per-frame `eq` brightness pulse.
    assert "select" not in strobe()
    assert "eq" in strobe()


def _cuts(step: float, count: int, effects=("strobe",)):
    return [SimpleNamespace(index=i, start=i * step, effects=effects) for i in range(count)]


@pytest.mark.parametrize("bpm", [60, 96, 120, 174, 180, 200, 360])
def test_the_strobe_never_flashes_more_than_three_times_a_second(bpm):
    cuts = _cuts(60 / bpm, 200)
    starts = [c.start for c in cuts if c.index in strobe_cuts(cuts)]
    assert starts, "a strobed edit still flashes"
    assert all(b - a >= 1 / 3 - 1e-6 for a, b in itertools.pairwise(starts))
    assert max(sum(1 for t in starts if a <= t < a + 1 - 1e-6) for a in starts) <= 3


def test_the_strobe_stays_on_the_beat_and_flashes_every_beat_when_it_can():
    cuts = _cuts(0.5, 8)  # 120 BPM, a cut on every beat
    assert strobe_cuts(cuts) == set(range(8))
    assert strobe_cuts(_cuts(0.5, 8, effects=("grain",))) == set()


def test_a_flash_is_one_pulse_that_falls_back_to_the_picture():
    assert "sin" not in strobe(0.5)
    assert "max(0,1-t/0.120)" in strobe(0.5)
    assert "max(0,1-t/0.050)" in strobe(0.1), "a short cut's pulse is over by its middle"
    assert LINEAR_EFFECT_BUILDERS["strobe"](duration=0.5, flash=False) == ""


def test_the_strobe_is_applied_after_a_freeze(monkeypatch, tmp_path):
    """freeze_on_peak holds the frame it is given: after the strobe, that was the pulse's brightest."""
    calls = []
    monkeypatch.setattr(ffmpeg_pipeline, "run", lambda ffmpeg, args: calls.append(args))
    cut = Cut(0, 0.0, 0.5, "p.jpg", "s", "sec", effects=("grain", "strobe", "freeze_on_peak"))
    ffmpeg_pipeline._render_segment("ffmpeg", cut, make_station("s"), 640, 360, 24, str(tmp_path / "seg.mp4"))
    chain = calls[0][calls[0].index("-vf") + 1]
    assert chain.index("loop=loop=-1") < chain.index("eq=eval=frame")


def test_scanlines_avoids_a_per_pixel_geq_expression():
    # geq needs manual comma-escaping for its per-pixel expression; drawgrid
    # doesn't. See render/effects.py's own module docstring.
    assert "geq" not in scanlines()
    assert "drawgrid" in scanlines()


def test_color_grade_includes_duotone_curves_only_when_the_station_has_one():
    with_duotone = make_station(duotone=("#1a0f06", "#f2b25c"))
    without_duotone = make_station(duotone=None)
    assert "curves=" in color_grade(with_duotone)
    assert "curves=" not in color_grade(without_duotone)


def test_color_grade_omits_vignette_and_grain_filters_when_zero():
    flat = make_station(duotone=None, vignette=0.0, grain=0.0)
    grade = color_grade(flat)
    assert "vignette=" not in grade
    assert "noise=" not in grade


def test_color_grade_includes_vignette_and_grain_filters_when_set():
    textured = make_station(duotone=None, vignette=0.3, grain=0.2)
    grade = color_grade(textured)
    assert "vignette=" in grade
    assert "noise=" in grade
