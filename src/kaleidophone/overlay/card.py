"""
Render an OverlayConfig to an RGBA PNG the render pipeline can composite.

Sizes and positions are *fractions of the output frame height*, never pixels.
A card designed against a 1080x1920 delivery has to still be right when the
same brief is re-rendered at 2160x3840, and a pixel size silently would not
be -- it would come out half as large, which is the kind of bug you only catch
by putting the two files side by side.
"""

from __future__ import annotations

import os
import sys

from PIL import Image, ImageDraw

from kaleidophone.overlay.typography import draw_text, drawable_role, load_font, shaping, with_shadow
from kaleidophone.render import platforms as pf
from kaleidophone.timeline.schema import OverlayConfig, OverlayLine


def _rgba(hex_color: str, opacity: float) -> tuple[int, int, int, int]:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) for i in (0, 2, 4))
    return (r, g, b, max(0, min(255, round(255 * opacity))))


def render_card(overlay: OverlayConfig, w: int, h: int, out_path: str) -> str:
    """Draw one overlay's lines onto a transparent `w`x`h` frame."""
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    sizes = [max(1, round(line.size * h)) for line in overlay.lines]
    gaps = [round(overlay.line_gap * h)] * max(0, len(overlay.lines) - 1)
    block_height = sum(sizes) + sum(gaps)

    x = {"left": 0.08, "center": 0.5, "right": 0.92}[overlay.align] * w
    anchor_x = {"left": "l", "center": "m", "right": "r"}[overlay.align]

    # `y` is the vertical centre of the whole block, so adding a line to a card
    # grows it symmetrically instead of pushing everything downwards.
    cursor = overlay.y * h - block_height / 2

    for number, (line, size) in enumerate(zip(overlay.lines, sizes), 1):
        role = _font_role(line, overlay.id, number)
        _draw_line(draw, line, role, x, cursor + size / 2, size, anchor_x, h)
        _warn_if_wider_than_frame(draw, line, role, x, anchor_x, size, w, h, overlay.id, number)
        cursor += size + (gaps.pop(0) if gaps else 0)

    if overlay.shadow:
        layer = with_shadow(layer)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    layer.save(out_path)
    return out_path


def _font_role(line: OverlayLine, overlay_id: str, number: int) -> str:
    """The line's font, or the Persian one when that can't draw the line."""
    try:
        role = drawable_role(line.font, line.text)
    except ValueError as exc:
        raise ValueError(f"overlay {overlay_id!r} line {number}: {exc}") from None
    if role != line.font:
        print(
            f"warning: overlay {overlay_id!r} line {number}: font {line.font!r} has no glyphs "
            f"for it, drawn with {role!r}",
            file=sys.stderr,
        )
    return role


def _rtl(line: OverlayLine) -> bool | None:
    """What the line says about its direction; `dir` wins over the older `rtl`."""
    return line.rtl if line.dir is None else line.dir == "rtl"


# Cards are drawn blind -- nothing renders a preview of one before the video
# is encoded, so a line that runs off the edge is discovered by watching the
# finished render. Measure it here instead.
_SAFE_WIDTH = 0.92  # of the frame, for every shape but 9:16


def safe_width(x: float, anchor_x: str, w: int, h: int) -> float:
    """How wide a line anchored at `x` may be. On a 9:16 frame it is the part no
    player's buttons or captions cover (platforms.vertical_safe_frame)."""
    if not pf.same_aspect((w, h), (9, 16)):
        return w * _SAFE_WIDTH
    x0, _, x1, _ = pf.vertical_safe_frame()
    left, right = x0 * w / 1080, x1 * w / 1080
    if anchor_x == "m":
        return 2 * min(x - left, right - x)
    if anchor_x == "l":
        return right - max(x, left)
    return min(x, right) - left


def _warn_if_wider_than_frame(
    draw: ImageDraw.ImageDraw,
    line: OverlayLine,
    role: str,
    x: float,
    anchor_x: str,
    size_px: int,
    w: int,
    h: int,
    overlay_id: str,
    number: int,
) -> None:
    width = draw.textlength(line.text, font=load_font(role, size_px), **shaping(line.text, _rtl(line)))
    width += line.tracking * h * max(0, len(line.text) - 1)
    room = safe_width(x, anchor_x, w, h)
    if anchor_x == "r" and pf.same_aspect((w, h), (9, 16)) and x > pf.vertical_safe_frame()[2] * w / 1080:
        # a position, not a width: no size fixes it
        print(
            f"warning: overlay {overlay_id!r} line {number} is aligned right, so it ends under a "
            f"player's buttons on a 9:16 frame -- align it center or left.",
            file=sys.stderr,
        )
    if width <= room:
        return
    suggested = line.size * room / width
    print(
        # the line's number, never its words: a lyric card's text stays out of logs
        f"warning: overlay {overlay_id!r} line {number} is {width:.0f}px wide where a {w}px "
        f"frame has {room:.0f}px of safe width -- it will run off the edge or under a player's "
        f"buttons. Try size: {suggested:.3f} (currently {line.size}), or shorten the line.",
        file=sys.stderr,
    )


def _draw_line(
    draw: ImageDraw.ImageDraw,
    line: OverlayLine,
    role: str,
    x: float,
    y: float,
    size_px: int,
    anchor_x: str,
    frame_h: int,
) -> None:
    draw_text(
        draw,
        (x, y),
        line.text,
        load_font(role, size_px),
        _rgba(line.color, line.opacity),
        anchor=f"{anchor_x}m",
        rtl=_rtl(line),
        tracking=line.tracking * frame_h,
    )


def render_overlay_cards(
    overlays: list[OverlayConfig], w: int, h: int, out_dir: str
) -> list[tuple[OverlayConfig, str]]:
    """Render every overlay in a brief. Returns (overlay, png_path) pairs in
    brief order, which is also the order they are composited -- a later overlay
    draws on top of an earlier one where their time ranges intersect."""
    return [
        (ov, render_card(ov, w, h, os.path.join(out_dir, f"overlay_{i:02d}_{ov.id}.png")))
        for i, ov in enumerate(overlays)
    ]
