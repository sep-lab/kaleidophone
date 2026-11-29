"""render/loop.py: a loop's seam and flashes measured on frames, and a file's stream held to a platform."""

import numpy as np
import pytest

from kaleidophone.render import loop


def periodic(n=96, h=32, w=18, period=None):
    """A drifting pattern whose clock is periodic in the loop: frame n would be frame 0 again."""
    period = period or n
    y, x = np.mgrid[0:h, 0:w]
    return np.stack([128 + 60 * np.sin(2 * np.pi * (x / 9 + y / 13 + k / period)) for k in range(n)]).astype(np.float32)


def test_a_loop_periodic_in_its_own_length_is_seamless():
    r = loop.loop_report(periodic())
    assert r.seam_ok and r.flash_ok and r.ok
    assert r.seam <= max(r.step_p90, 1.5 * r.step_median) + 1e-6


def test_a_loop_that_stops_short_has_a_seam():
    f = periodic(n=72, period=96)  # three quarters of a turn: the last frame is far from the first
    r = loop.loop_report(f)
    assert not r.seam_ok and r.seam > r.step_p90


def test_a_designed_hard_cut_is_not_held_to_the_steps():
    r = loop.loop_report(periodic(n=72, period=96), hard_cut=True)
    assert r.seam_ok and r.hard_cut


def test_a_flash_is_found_and_the_seam_counts_as_a_jump():
    f = periodic()
    f[40] += 40  # one bright frame
    r = loop.loop_report(f)
    assert not r.flash_ok and r.flash_at in (40, 41) and r.max_luma_jump >= 25
    g = periodic()
    g[-1] += 30  # the last frame bright: its jump back to the first is the seam's
    assert loop.loop_report(g).flash_at in (0, len(g) - 1)


def test_too_few_frames_is_an_error():
    with pytest.raises(ValueError, match="at least two frames"):
        loop.loop_report(np.zeros((1, 4, 4)))


def test_crossfade_closes_a_loop_and_rebound_never_repeats_the_turn():
    frames = [np.full((4, 4, 3), v, np.uint8) for v in range(0, 120, 10)]  # a ramp: 0..110
    out = loop.crossfade_loop(frames, 4)
    assert len(out) == 8
    # the first frame is mostly the tail's (frame 8 = 80), the 5th is untouched
    assert out[0][0, 0, 0] > 60 and out[4][0, 0, 0] == 40
    assert abs(int(out[-1][0, 0, 0]) - int(out[0][0, 0, 0])) < 20
    with pytest.raises(ValueError):
        loop.crossfade_loop(frames, 0)
    assert loop.rebound([1, 2, 3, 4]) == [1, 2, 3, 4, 3, 2]


def probe(w=576, h=1024, dur="7.875", fps="24/1", audio=False, rng="tv", space="bt709", sar="1:1", pix="yuv420p"):
    streams = [{"codec_type": "video", "width": w, "height": h, "r_frame_rate": fps, "pix_fmt": pix,
                "color_range": rng, "color_space": space, "color_primaries": "bt709", "color_transfer": "bt709",
                "sample_aspect_ratio": sar}]
    if audio:
        streams.append({"codec_type": "audio"})
    return {"streams": streams, "format": {"duration": dur, "size": "4000000"}}


def test_a_canvas_at_the_spec_has_nothing_to_say():
    assert loop.stream_findings(probe(), "spotify-canvas") == []


@pytest.mark.parametrize(
    ("kw", "starts"),
    [
        ({"w": 608, "h": 1080}, "refuse: aspect"),
        ({"w": 1080, "h": 1920}, "refuse: size"),
        ({"dur": "8.2"}, "refuse: length"),
        ({"dur": "8.0"}, "warn: length"),
        ({"audio": True}, "refuse: audio"),
        ({"rng": "pc"}, "warn: colour: color_range is pc"),
        ({"space": None}, "warn: colour: color_space is unset"),
        ({"sar": "76:75"}, "refuse: pixels"),
        ({"pix": "yuv444p"}, "refuse: pixel format"),
    ],
)
def test_what_a_canvas_upload_would_trip_on(kw, starts):
    found = loop.stream_findings(probe(**kw), "spotify-canvas")
    assert any(f.startswith(starts) for f in found), found


def test_no_platform_still_checks_the_colour_and_a_file_with_no_video_is_refused():
    assert loop.stream_findings(probe(w=1080, h=1920), None) == []
    assert loop.stream_findings({"streams": [{"codec_type": "audio"}]}, None) == ["refuse: no video stream"]


def test_the_report_reads_as_it_measures():
    r = loop.loop_report(periodic())
    text = loop.format_report("x.mp4", r)
    assert text.startswith("x.mp4: PASS") and "seamless" in text
    r.findings = ["refuse: size: too tall"]
    assert not r.ok and loop.format_report("x.mp4", r).startswith("x.mp4: FAIL")
    assert r.to_dict()["ok"] is False
