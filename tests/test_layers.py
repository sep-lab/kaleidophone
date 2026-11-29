"""frames/layers.py: the layer compositor, on synthetic frames (no ffmpeg)."""

import numpy as np
import pytest

from kaleidophone.frames import layers as L


def pattern(h=48, w=32, seed=1):
    rng = np.random.default_rng(seed)
    return (rng.random((h, w, 3)) * 255).astype(np.uint8)


class Source:
    """get(clip, k): frame k of clip c is a pattern seeded by both -- every moment different."""

    def __init__(self, h=48, w=32):
        self.h, self.w, self.calls = h, w, []

    def get(self, c, k):
        self.calls.append((c, round(k)))
        return pattern(self.h, self.w, seed=1000 * c + round(k) % 997)


def test_place_at_scale_one_is_the_source_exactly():
    img = pattern()
    assert np.array_equal(L.place(img, 32, 48), img.astype(np.float32))


def test_place_keeps_the_focus_in_frame_and_turns_the_picture():
    img = np.zeros((48, 32, 3), np.uint8)
    img[:6, :6] = 255  # a bright corner
    half = L.place(img, 16, 24, zoom=2.0, cx=0.0, cy=0.0)  # pushed in on the top-left
    assert half[:4, :4].mean() > 200 and half[-4:, -4:].mean() < 10
    turned = L.place(img, 48, 32, rot=90, fit="contain")
    assert turned.shape == (32, 48, 3)
    flipped = L.place(img, 32, 48, flip=True)
    assert flipped[:4, -4:].mean() > 200


def test_shrinking_averages_instead_of_aliasing():
    img = np.zeros((64, 64, 3), np.uint8)
    img[::2] = 255  # every other row: an affine sample would pick all-white or all-black
    small = L.place(img, 8, 8)
    assert 100 < small.mean() < 155


def test_grade_hue_mirror_and_blend():
    f = L.grade(np.full((2, 2, 3), 255, np.uint8), {"gain": 0.5})
    assert np.allclose(f, 0.5)
    grey = np.full((1, 1, 3), 0.4, np.float32)
    assert np.allclose(L.hue_rot(grey, 77), grey, atol=1e-6)  # grey has no hue
    red = np.array([[[1.0, 0.0, 0.0]]], np.float32)
    assert np.argmax(L.hue_rot(red, 120)[0, 0]) == 1  # red turned 120 degrees is green
    assert np.allclose(L.grade(np.zeros((1, 1, 3), np.uint8), {"invert": True}), 1.0)
    m = L.mirror(np.arange(8, dtype=np.float32).reshape(1, 8, 1).repeat(3, 2), "h")[0, :, 0]
    assert m.tolist() == [0, 1, 2, 3, 3, 2, 1, 0]
    a, b = np.full((1, 1, 3), 0.5, np.float32), np.full((1, 1, 3), 0.5, np.float32)
    assert np.allclose(L.blend(a, b, "screen", 1.0), 0.75) and np.allclose(L.blend(a, b, "multiply", 1.0), 0.25)
    with pytest.raises(ValueError, match="unknown blend"):
        L.blend(a, b, "overlay-ish", 1.0)


def test_compose_is_a_pure_function_of_its_layers():
    layers = [
        {"c": 1, "k": 10, "g": {"sat": 0.6, "contrast": 1.2}, "echo": [(3, 0.5), (6, 0.3, 1.05)]},
        {"c": 2, "k": 4, "rect": (0.1, 0.1, 0.6, 0.5), "blend": "screen", "op": 0.7, "slit": (4, 2), "mirror": "v"},
        {"c": 1, "k": 20, "rect": (0.5, 0.5, 1, 1), "rgbt": (-2, 2), "blur": 0.02, "blend": "lighten"},
        {"c": 3, "k": 0, "rect": (0, 0, 0.01, 0.01)},  # too small to draw: skipped
    ]
    post = {"kaleido": {"n": 6, "rot": 10}, "warp": {"a": 0.01, "t": 0.3}, "rgbshift": 0.004, "hue": 20,
            "solar": 0.2, "gain": 1.1, "lift": 0.01, "vig": 0.4, "fade": 0.9, "mirror": "quad"}
    a = L.compose(layers, Source(), 32, 48, post)
    b = L.compose(layers, Source(), 32, 48, post)
    assert a.dtype == np.uint8 and a.shape == (48, 32, 3) and np.array_equal(a, b)
    src = Source()
    L.compose(layers[1:2], src, 32, 48)
    assert sorted({k for c, k in src.calls}) == [-2, 0, 2, 4]  # the slit's four bands: four moments


def test_the_frame_cache_keeps_what_it_decoded_and_evicts_the_oldest():
    class Fake(L.FrameCache):
        def _decode(self, c, k0, n):
            self.decodes += 1
            return np.stack([np.full((2, 2, 3), (k0 + i) % 256, np.uint8) for i in range(n)])

    fc = Fake({1: ("x", 2, 2, 100)}, 30.0, run=10, cap=15)
    assert fc.get(1, 20)[0, 0, 0] == 20 and fc.decodes == 1
    assert fc.get(1, 15)[0, 0, 0] == 15 and fc.decodes == 1  # decoded with the window around 20
    fc.get(1, 60)  # a second window: the cache holds 15, the oldest go
    assert fc.decodes == 2 and len(fc.cache) == 15
    assert fc.get(1, 500)[0, 0, 0] == 99  # clamped to the last frame
