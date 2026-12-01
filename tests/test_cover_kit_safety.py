"""Covers and kit that go out as made: edges, flat padding (#96), one script (#97), no C2PA (#98),
caption lengths. Everything drawn in code."""

from __future__ import annotations

import pytest
from factories import make_analysis, make_section, make_song, make_station
from PIL import Image, ImageDraw

from kaleidophone.assets.stations import PRESETS
from kaleidophone.cover import matrix
from kaleidophone.cover.generate import generate_cover
from kaleidophone.release.copy import generate_release_pack
from kaleidophone.render import checks
from kaleidophone.timeline.schema import CreativeBrief


@pytest.mark.parametrize("station", sorted(PRESETS))
def test_the_procedural_cover_passes_its_own_edge_check_and_keeps_a_png_master(tmp_path, station):
    db = tuple(-50.0 + (i * 7) % 43 for i in range(960))
    analysis = make_analysis(rms_db=db, rms_times=tuple(i * 0.03 for i in range(960)))
    out = tmp_path / "cover.jpg"
    generate_cover(analysis, PRESETS[station], str(out), size=3000)
    master = tmp_path / "cover.master.png"
    assert matrix.edge_problems(Image.open(master)) == []
    assert matrix.edge_problems(Image.open(out)) == []


def master_with_border(path, border) -> None:
    img = Image.new("RGB", (3000, 3000), border)
    ImageDraw.Draw(img).ellipse((600, 600, 2400, 2400), fill=(220, 190, 60))
    img.save(path, compress_level=1)


def covers(tmp_path, platforms, master, **kw):
    plans = matrix.plan_covers(platforms, lambda pid: f"{pid}.jpg", portrait=False)
    return matrix.make_covers(plans, str(master), None, lambda name: str(tmp_path / "out" / name), **kw)


def test_a_flat_bordered_master_is_padded_with_its_colour_not_a_blur(tmp_path):
    master = tmp_path / "m.png"
    master_with_border(master, (20, 30, 90))
    cover = next(c for c in covers(tmp_path, ["instagram-reel-cover"], master) if not c.preview)
    assert cover.method == "pad-blur", "the plan's method; the finding says what was drawn"
    corner = Image.open(cover.out).getpixel((5, 5))
    assert all(abs(a - b) <= 4 for a, b in zip(corner, (20, 30, 90)))
    assert any("flat border" in f.message for f in cover.findings)


def test_a_picture_that_reaches_the_edge_is_still_padded_with_a_blur(tmp_path):
    img = Image.new("RGB", (800, 800), (200, 80, 60))
    img.paste((40, 90, 200), (0, 400, 800, 800))
    assert matrix.flat_border(img) is None
    assert matrix.flat_border(Image.new("RGB", (800, 800), (9, 9, 9))) == (9, 9, 9)


@pytest.mark.parametrize(
    ("title", "warns"), [("Night Song", False), ("زرمیک", False), ("زرمیک — Night Song", True), ("Song 2", False)]
)
def test_a_distributor_cover_with_a_title_in_two_scripts_warns(tmp_path, title, warns):
    master = tmp_path / "m.png"
    master_with_border(master, (10, 10, 10))
    (cover,) = covers(tmp_path, ["distributor-cover"], master, title=title)
    assert any(f.rule == "script" and f.level == "warn" for f in cover.findings) is warns


def test_a_c2pa_label_is_found_even_across_a_chunk_boundary(tmp_path):
    clean = tmp_path / "clean.bin"
    clean.write_bytes(b"c2pa without a dot " * 100)
    assert not checks.has_c2pa(str(clean))
    marked = tmp_path / "marked.bin"
    marked.write_bytes(b"\0" * (checks._CHUNK - 2) + b"c2pa.assertions")
    assert checks.has_c2pa(str(marked))


def test_a_delivered_file_with_a_manifest_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(checks.loop, "flash_findings", lambda *a, **k: [])
    f = tmp_path / "x.mp4"
    f.write_bytes(b"....c2pa.claim....")
    (found,) = checks.file_findings(str(f), "tiktok", 24)
    assert (found.level, found.rule) == ("refuse", "provenance")


def test_a_caption_over_its_limit_is_named_and_never_cut():
    long = "word " * 600
    brief = CreativeBrief(
        song=make_song(), stations=[make_station("s")], sections=[make_section(station="s")],
        release={"concept": long.strip(), "platforms": ["instagram"]},
    )
    pack = generate_release_pack(brief, make_analysis())
    assert "instagram caption is" in pack and "over its 2200" in pack
    assert long.strip() in pack
