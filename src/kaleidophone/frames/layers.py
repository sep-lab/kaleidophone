"""
A layer compositor for clips: every frame a stack of your own footage, placed, graded and
blended, then one finishing pass over the whole frame.

Where the filter-graph engine cuts clips one after another, a music video made of short phone
clips (one release, 25 clips, 24.6 min of footage) wanted several of them in one frame at once
-- a memory multiplied onto a wall, a card of the same take mirrored, a slit-scan of one clip's
own past -- and effects that read other moments of the same clip. Each frame here is a list of
layers and a `post` dict, both plain data, so a director module is a function
`frame(n) -> (layers, post)` that a person can read, and the render is a pure function of n.

A layer (every key but "c" and "k" optional):

    {"c": clip id, "k": source frame index (float ok: speed ramps),
     "rect": (x0, y0, x1, y1) fractions of the frame, "rot": degrees clockwise,
     "zoom": 1.0, "cx": 0.5, "cy": 0.5 (the focus point in the source, kept in frame),
     "flip": False, "fit": "cover" | "width" | "contain",
     "g": grade {"sat", "gain", "tint": (r, g, b), "lift", "contrast", "gamma", "invert", "hue", "solar"},
     "mirror": "h" | "hr" | "v" | "quad",
     "slit": (bands, frames back per band)   horizontal bands, each from an earlier moment,
     "rgbt": (dk_red, dk_blue)               the red and blue channels from other frames (a temporal split),
     "echo": [(frames back, weight[, zoom]), ...]   lighten-blended trails,
     "blur": fraction of the width, "blend": "normal|screen|multiply|add|lighten|darken|diff", "op": 1.0}

and `post`: {"mirror", "kaleido": {"n", "rot", "zoom", "cy", "mix"}, "warp": {"a", "t"} (breathing walls),
"rgbshift": fraction of the width, "hue", "solar", "gain", "lift", "vig", "fade"}.

Nothing is generated: every pixel is a transform of a source frame (ADR-0002). The source is
anything with `get(clip, k) -> HxWx3 uint8 RGB`; `FrameCache` decodes windows of a video with
ffmpeg and keeps them least-recently-used -- a first-in-first-out cache of 96 frames thrashed
under echoes and slit bands (two decoder starts a frame, measured), because those keep coming
back to the same taps. Use an all-intra working copy of each clip (`-g 1`) so a seek is cheap.

numpy and scipy only (no OpenCV, see pyproject.toml): an affine placement is
scipy.ndimage.affine_transform, a remap map_coordinates. Slower than OpenCV -- render on the
machine the footage lives on, in parallel chunks of frames (each a pure function of n).
"""

from __future__ import annotations

import math
from collections import OrderedDict
from collections.abc import Callable

import numpy as np
from PIL import Image
from scipy import ndimage

from kaleidophone.render._ffmpeg_util import read_bytes, require_ffmpeg, spawn

Layer = dict
Post = dict


# --------------------------------------------------------------------------
# the source
# --------------------------------------------------------------------------
class FrameCache:
    """Frames by index from video files, decoded a window at a time, kept least-recently-used.

    `clips` maps a clip id to (path, width, height, frame count). On a miss, `run` frames are
    decoded from a little before the request; every frame decoded is kept until `cap` are."""

    def __init__(self, clips: dict, fps: float, *, run: int = 24, cap: int = 150, ffmpeg: str | None = None):
        self.clips, self.fps, self.run, self.cap = clips, fps, run, cap
        self.cache: OrderedDict = OrderedDict()
        self.ffmpeg = ffmpeg
        self.decodes = 0

    def _decode(self, c, k0: int, n: int) -> np.ndarray:
        path, w, h, _ = self.clips[c]
        self.decodes += 1
        raw = read_bytes([
            self.ffmpeg or require_ffmpeg(), "-v", "error", "-nostdin", "-ss", f"{max(0.0, k0 / self.fps - 0.004):.4f}",
            "-i", path, "-frames:v", str(n), "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
        ], path)
        size = w * h * 3
        got = len(raw) // size
        return np.frombuffer(raw[: got * size], np.uint8).reshape(got, h, w, 3)

    def get(self, c, k: float) -> np.ndarray:
        _, w, h, count = self.clips[c]
        k = int(min(max(round(k), 0), count - 1))
        key = (c, k)
        if key in self.cache:
            self.cache.move_to_end(key)
            return self.cache[key]
        k0 = max(0, k - min(10, self.run // 2))  # a little before: the effects that read back find it
        arr = self._decode(c, k0, min(self.run, count - k0))
        for i in range(len(arr)):
            if (c, k0 + i) not in self.cache:
                self.cache[(c, k0 + i)] = arr[i].copy()
        if key in self.cache:
            self.cache.move_to_end(key)
        while len(self.cache) > self.cap:
            self.cache.popitem(last=False)
        if key in self.cache:
            return self.cache[key]
        return arr[-1] if len(arr) else np.zeros((h, w, 3), np.uint8)


# --------------------------------------------------------------------------
# one layer
# --------------------------------------------------------------------------
def _per_channel(img: np.ndarray, fn: Callable[[np.ndarray], np.ndarray]) -> np.ndarray:
    return np.stack([fn(img[..., i]) for i in range(img.shape[2])], axis=-1)


def place(src: np.ndarray, W: int, H: int, rot: float = 0.0, zoom: float = 1.0, cx: float = 0.5, cy: float = 0.5,
          flip: bool = False, scale_rot: float | None = None, fit: str = "cover") -> np.ndarray:
    """`src` warped onto a W x H panel: rotated `rot` degrees clockwise about the focus point (cx, cy)
    (fractions of the source), scaled so the panel is covered (or its width filled, or the source
    contained), and the focus point kept as near the panel's centre as the source allows."""
    if flip:
        src, cx = src[:, ::-1], 1 - cx
    h, w = src.shape[:2]
    th = math.radians(rot)
    ts = th if scale_rot is None else math.radians(scale_rot)
    c, s = abs(math.cos(ts)), abs(math.sin(ts))
    if fit == "cover":
        S = zoom * max((W * c + H * s) / w, (W * s + H * c) / h)
    elif fit == "width":
        S = zoom * W / w
    else:
        S = zoom * min(W / w, H / h)
    if S < 0.7:  # shrink first with area averaging: an affine sample would alias
        im = Image.fromarray(np.ascontiguousarray(src)).resize((max(1, round(w * S)), max(1, round(h * S))), Image.BOX)
        src = np.asarray(im)
        h, w = src.shape[:2]
        S = 1.0
    c, s = abs(math.cos(th)), abs(math.sin(th))
    ex, ey = (W * c + H * s) / (2 * S), (W * s + H * c) / (2 * S)
    px = min(max(cx * w, ex), w - ex) if 2 * ex <= w else w / 2
    py = min(max(cy * h, ey), h - ey) if 2 * ey <= h else h / 2
    co, si = math.cos(th), math.sin(th)
    # output (row, col) -> input (row, col): the inverse of "rotate by th, scale by S, focus to centre"
    # (pixel centres on integer coordinates, as cv2.warpAffine has them: the port draws the same frames)
    m = np.array([[co / S, -si / S], [si / S, co / S]])
    Cx, Cy = W / 2, H / 2
    off = np.array([py - (co * Cy - si * Cx) / S, px - (si * Cy + co * Cx) / S])
    order = 3 if S > 1.02 else 1
    return _per_channel(src.astype(np.float32), lambda ch: ndimage.affine_transform(
        ch, m, offset=off, output_shape=(H, W),
        order=order, mode="mirror", prefilter=order > 1))


def hue_rot(f: np.ndarray, deg: float) -> np.ndarray:
    """Rotate hue by `deg` about the grey axis (RGB float)."""
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    q, r = (1 - c) / 3.0, s / math.sqrt(3.0)
    m = np.array([[c + q, q - r, q + r], [q + r, c + q, q - r], [q - r, q + r, c + q]], np.float32)
    return f @ m.T


def grade(img: np.ndarray, g: dict | None) -> np.ndarray:
    """uint8 or float RGB -> float RGB 0..1, graded."""
    f = img.astype(np.float32) * (1.0 / 255.0) if img.dtype == np.uint8 else img.astype(np.float32) / 255.0
    if not g:
        return f
    if "sat" in g:
        grey = (f @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
        f = grey + (f - grey) * g["sat"]
    if "gain" in g:
        f = f * g["gain"]
    if "tint" in g:
        f = f * np.array(g["tint"], np.float32)
    if "lift" in g:
        f = f + g["lift"]
    if "contrast" in g:
        f = (f - 0.5) * g["contrast"] + 0.5
    if "gamma" in g:
        f = np.power(np.clip(f, 0, 1), g["gamma"])
    if g.get("invert"):
        f = 1.0 - f
    if g.get("hue"):
        f = hue_rot(f, g["hue"])
    if g.get("solar"):
        f = np.clip(f, 0, 1)
        f = f + g["solar"] * ((1.0 - np.abs(2.0 * f - 1.0)) - f)
    return f


def mirror(im: np.ndarray, m: str) -> np.ndarray:
    """h: the left half mirrored onto the right; hr: the right onto the left; v: the top onto the
    bottom; quad: both h and v."""
    im = im.copy()
    h, w = im.shape[:2]
    if m in ("h", "quad"):
        im[:, w - w // 2:] = im[:, : w // 2][:, ::-1]
    if m == "hr":
        im[:, : w // 2] = im[:, w - w // 2:][:, ::-1]
    if m in ("v", "quad"):
        im[h - h // 2:] = im[: h // 2][::-1]
    return im


def blend(base: np.ndarray, lay: np.ndarray, mode: str, op: float) -> np.ndarray:
    if mode == "normal":
        return lay if op >= 0.999 else base + (lay - base) * op
    lay = np.clip(lay, 0, 1)
    if mode == "screen":
        return 1.0 - (1.0 - base) * (1.0 - lay * op)
    if mode == "multiply":
        return base * (1.0 - op + lay * op)
    if mode == "add":
        return base + lay * op
    if mode == "lighten":
        return np.maximum(base, lay * op)
    if mode == "darken":
        return base + (np.minimum(base, lay) - base) * op
    if mode == "diff":
        return base + (np.abs(base - lay) - base) * op
    raise ValueError(f"unknown blend mode {mode!r}")


# --------------------------------------------------------------------------
# the finished frame
# --------------------------------------------------------------------------
_GRIDS: dict = {}


def _polar(W: int, H: int):
    if ("polar", W, H) not in _GRIDS:
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        dx, dy = x - W / 2, y - H / 2
        _GRIDS[("polar", W, H)] = (np.sqrt(dx * dx + dy * dy), np.arctan2(dy, dx))
    return _GRIDS[("polar", W, H)]


def _remap(img: np.ndarray, X: np.ndarray, Y: np.ndarray) -> np.ndarray:
    coords = np.stack([Y, X])
    return _per_channel(img, lambda ch: ndimage.map_coordinates(ch, coords, order=1, mode="mirror"))


def kaleido(img: np.ndarray, W: int, H: int, n: int = 6, rot: float = 0.0, zoom: float = 1.0, cy: float = 0.40,
            mix: float = 1.0) -> np.ndarray:
    """Fold the frame n ways about its centre: the wedge above the point (0.5, cy) mirrored round the circle."""
    r, th = _polar(W, H)
    seg = 2 * math.pi / n
    t = np.mod(th + math.radians(rot), seg)
    t = np.where(t > seg / 2, seg - t, t) - math.pi / 2
    out = _remap(img, W / 2 + (r / zoom) * np.cos(t), H * cy + (r / zoom) * np.sin(t))
    return out if mix >= 0.999 else img + (out - img) * mix


def warp(img: np.ndarray, W: int, H: int, w: dict) -> np.ndarray:
    """Breathing walls: a smooth sinusoidal displacement, amplitude w["a"] of the width, phase w["t"]."""
    gw, gh = 27, 48
    v, u = np.mgrid[0:gh, 0:gw].astype(np.float32)
    u, v = u / (gw - 1), v / (gh - 1)
    a, t, tau = w["a"] * W, w.get("t", 0.0), 2 * math.pi
    dx = a * (np.sin(tau * (v * 2.3 + t)) + 0.5 * np.sin(tau * (u * 1.7 - t * 0.7 + v * 0.9)))
    dy = a * (np.sin(tau * (u * 1.9 + t * 0.8)) + 0.5 * np.sin(tau * (v * 3.1 + t * 0.5)))
    dx = ndimage.zoom(dx, (H / gh, W / gw), order=3)[:H, :W]
    dy = ndimage.zoom(dy, (H / gh, W / gw), order=3)[:H, :W]
    Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
    return _remap(img, X + dx, Y + dy)


def vignette(W: int, H: int, amt: float) -> np.ndarray:
    key = ("vig", W, H, amt)
    if key not in _GRIDS:
        y, x = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2) / 1.414
        _GRIDS[key] = (1.0 - amt * np.clip((r - 0.45) / 0.55, 0, 1) ** 2)[..., None]
    return _GRIDS[key]


def finish(canvas: np.ndarray, W: int, H: int, post: Post | None) -> np.ndarray:
    post = post or {}
    if post.get("mirror"):
        canvas = mirror(canvas, post["mirror"])
    if post.get("kaleido"):
        canvas = kaleido(canvas, W, H, **post["kaleido"])
    if post.get("warp") and post["warp"].get("a", 0) > 0:
        canvas = warp(canvas, W, H, post["warp"])
    if post.get("rgbshift"):
        sx = post["rgbshift"] * W
        canvas = canvas.copy()
        canvas[..., 0] = ndimage.shift(canvas[..., 0], (0, sx), order=1, mode="mirror")
        canvas[..., 2] = ndimage.shift(canvas[..., 2], (0, -sx), order=1, mode="mirror")
    if post.get("hue"):
        canvas = hue_rot(canvas, post["hue"])
    if post.get("solar"):
        canvas = np.clip(canvas, 0, 1)
        canvas = canvas + post["solar"] * ((1.0 - np.abs(2.0 * canvas - 1.0)) - canvas)
    if post.get("gain", 1.0) != 1.0:
        canvas = canvas * post["gain"]
    if post.get("lift"):
        canvas = canvas + post["lift"]
    if post.get("vig"):
        canvas = canvas * vignette(W, H, post["vig"])
    if post.get("fade", 1.0) < 1.0:
        canvas = canvas * post["fade"]
    return (np.clip(canvas, 0, 1) * 255.0 + 0.5).astype(np.uint8)


def compose(layers: list[Layer], source, W: int, H: int, post: Post | None = None) -> np.ndarray:
    """One frame: the layers placed, graded and blended in order onto black, then `post` over the
    whole. `source.get(clip, k)` gives the source frames. Returns H x W x 3 uint8 RGB."""
    canvas = np.zeros((H, W, 3), np.float32)
    for L in layers:
        x0, y0, x1, y1 = L.get("rect", (0, 0, 1, 1))
        X0, Y0, X1, Y1 = round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H)
        pw, ph = X1 - X0, Y1 - Y0
        if pw < 2 or ph < 2:
            continue
        kw = {"rot": L.get("rot", 0.0), "zoom": L.get("zoom", 1.0), "cx": L.get("cx", 0.5), "cy": L.get("cy", 0.5),
              "flip": L.get("flip", False), "scale_rot": L.get("scale_rot"), "fit": L.get("fit", "cover")}

        def fetch(k, zm=1.0, split=True, L=L, kw=kw, pw=pw, ph=ph):
            kk = dict(kw, zoom=kw["zoom"] * zm)
            im = place(source.get(L["c"], k), pw, ph, **kk)
            if L.get("slit"):
                nb, dk = L["slit"]
                for i in range(1, nb):
                    a, b = i * ph // nb, (i + 1) * ph // nb
                    im[a:b] = place(source.get(L["c"], k - i * dk), pw, ph, **kk)[a:b]
            elif L.get("rgbt") and split:
                im[..., 0] = place(source.get(L["c"], k + L["rgbt"][0]), pw, ph, **kk)[..., 0]
                im[..., 2] = place(source.get(L["c"], k + L["rgbt"][1]), pw, ph, **kk)[..., 2]
            return mirror(im, L["mirror"]) if L.get("mirror") else im

        lay = grade(fetch(L["k"]), L.get("g"))
        for e in L.get("echo", ()):
            lay = np.maximum(lay, grade(fetch(L["k"] - e[0], e[2] if len(e) > 2 else 1.0, False), L.get("g")) * e[1])
        if L.get("blur", 0) > 0:
            sig = L["blur"] * W
            lay = ndimage.gaussian_filter(lay, sigma=(sig, sig, 0))
        canvas[Y0:Y1, X0:X1] = blend(canvas[Y0:Y1, X0:X1], lay, L.get("blend", "normal"), L.get("op", 1.0))
    return finish(canvas, W, H, post)


# --------------------------------------------------------------------------
# the encode
# --------------------------------------------------------------------------
# What every kaleidophone render is encoded in: limited-range BT.709, tagged (as the canvas tools).
RGB_TO_BT709 = ("scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,"
                "setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709")


def encode(frames, out: str, W: int, H: int, fps: float, *, crf: int = 18, preset: str = "medium",
           tune: str = "film", gop: int | None = None, x264: str | None = None) -> int:
    """Pipe RGB frames (H x W x 3 uint8) into a silent H.264 MP4, tagged limited-range BT.709.
    Returns the number of frames written. Give a grain-heavy picture an `x264="ref=4"` and a capped
    rate (`-maxrate` is on the caller: a delivery, not a working copy)."""
    args = [require_ffmpeg(), "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
            "-r", str(fps), "-i", "-", "-vf", RGB_TO_BT709, "-c:v", "libx264", "-preset", preset, "-tune", tune,
            "-crf", str(crf), "-g", str(gop or round(fps * 2)), "-pix_fmt", "yuv420p", "-color_range", "tv",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-movflags", "+faststart+write_colr"]
    if x264:
        args += ["-x264-params", x264]
    p = spawn([*args, out], feed_stdin=True)
    n = 0
    try:
        for f in frames:
            p.stdin.write(np.ascontiguousarray(f, dtype=np.uint8).tobytes())
            n += 1
    finally:
        p.stdin.close()
        rc = p.wait()
    if rc:
        raise RuntimeError(f"ffmpeg exited {rc} encoding {out}")
    return n
