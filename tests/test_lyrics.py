"""
The lyric tools (src/kaleidophone/lyrics): the private file, tap, snap, propose, the
line breaker, the cards and their fades, check and proof.

Every word is invented (kaleidophone/text/invented.py) and every voice is made here
from a seeded generator: nothing comes from a real song, and nothing needs a model.
"""

from __future__ import annotations

import json
import random
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
import yaml
from PIL import Image, features

from kaleidophone import cli
from kaleidophone.audio.lipsync import voice_activity
from kaleidophone.lyrics import breaker, cards, check, model, proof, tap, timing
from kaleidophone.render import ffmpeg_pipeline as fp
from kaleidophone.text import invented
from kaleidophone.timeline.schema import OverlayConfig

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "examples" / "demo"))

import generate_lyrics_demo as demo

needs_raqm = pytest.mark.skipif(not features.check("raqm"), reason="Pillow built without libraqm")
needs_ffmpeg = pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="no ffmpeg")
PERSIAN = re.compile("[\u0600-\u06ff]")


def words(n: int, seed: int = 1) -> str:
    rng = random.Random(seed)
    return " ".join(rng.choice(invented.LEXICON) for _ in range(n))


def doc_of(*lines: str) -> dict:
    return model.from_text("\n".join(lines), synthetic=True)


def timed_doc(*windows: tuple[float, float], source: str = "snap") -> dict:
    doc = doc_of(*[words(3, i) for i in range(len(windows))])
    for line, (a, b) in zip(doc["lines"], windows):
        line.update(start=a, end=b, source=source, clear=True)
    return doc


def voice_of(spans: list[tuple[float, float]], syllables: float = 0.25, dur: float = 20.0) -> timing.Voice:
    """A voice at 100 frames a second: each span is syllables with a short dip between them."""
    level = np.zeros(int(dur * 100))
    for a, b in spans:
        at = a
        while at < b - 1e-9:
            i, j = round(at * 100), round(min(at + syllables, b) * 100)
            level[i:j] = 1.0
            level[max(i, j - 3):j] = 0.05 if j < round(b * 100) else 1.0
            at += syllables
    return timing.from_series(level, 100)


SPANS = [(1.0, 3.0), (4.0, 5.5), (7.0, 9.0), (10.0, 12.0), (13.0, 14.5)]


def tapped(doc: dict, starts: list[float], late: float = 0.2, releases: dict[int, float] | None = None) -> dict:
    taps = [{"line": n, "t": start + late, "release": (releases or {}).get(n)} for n, start in enumerate(starts, 1)]
    tap.apply(doc, {"kind": "tap", "rate": 0.75, "master_sha256": None, "lines": len(doc["lines"]), "taps": taps})
    return doc


# --------------------------------------------------------------------------
# the file
# --------------------------------------------------------------------------
def test_a_text_file_becomes_untimed_lines_with_display_and_align_apart():
    doc = model.from_text(f"# a comment\n\n[B] {words(3)}، !\nzorp meluna\n", synthetic=True)
    first, second = doc["lines"]
    assert (first["singer"], first["dir"], first["lang"]) == ("B", "rtl", "fa")
    assert (second["dir"], second["lang"]) == ("ltr", "en")
    assert first["display"].endswith("!") and "!" not in first["align"] and "،" not in first["align"]
    assert doc["agent_access"] == "path" and first["start"] is None


def test_word_records_are_shaped_like_remotion_captions():
    records = doc_of(words(3))["lines"][0]["words"]
    assert all(set(r) == {"text", "startMs", "endMs", "timestampMs", "confidence"} for r in records)
    assert not records[0]["text"].startswith(" ") and all(r["text"].startswith(" ") for r in records[1:])


def test_a_bar_forces_the_card_break():
    line = doc_of(f"{words(2)} | {words(3, 2)}")["lines"][0]
    assert line["break"] == 2 and "|" not in line["display"] and len(line["words"]) == 5


def test_a_file_marked_synthetic_refuses_other_words_without_repeating_them():
    with pytest.raises(model.LyricsError) as err:
        model.from_text(f"{words(2)}\nzorp qwxz\n", synthetic=True)
    assert "line 2, word 2" in str(err.value) and "qwxz" not in str(err.value)


@pytest.mark.parametrize("name", ["song.json", "words.yaml", "lyrics.md"])
def test_lyric_text_is_only_written_under_a_name_git_refuses(tmp_path, name):
    with pytest.raises(model.LyricsError, match="git does not refuse"):
        model.save(doc_of(words(2)), tmp_path / name)
    assert not list(tmp_path.iterdir())


def test_save_and_load_rebuild_word_records_after_a_hand_edit(tmp_path):
    path = model.save(doc_of(words(3)), tmp_path / "a.lyrics.json")
    raw = json.loads(path.read_text(encoding="utf-8"))
    raw["lines"][0]["display"] = words(5, 9)
    path.write_text(json.dumps(raw), encoding="utf-8")
    assert len(model.load(path)["lines"][0]["words"]) == 5
    assert [p.name for p in tmp_path.iterdir()] == ["a.lyrics.json"]  # no temporary file left


@pytest.mark.parametrize(
    "change, says",
    [
        ({"start": 1.0}, "both start and end"),
        ({"start": 2.0, "end": 1.0}, "start < end"),
        ({"dir": "up"}, "dir must be"),
        ({"source": "guess"}, "source must be"),
        ({"display": " "}, "no display text"),
    ],
)
def test_a_wrong_file_is_refused_by_line_number(tmp_path, change, says):
    doc = doc_of(words(2))
    doc["lines"][0].update(change)
    with pytest.raises(model.LyricsError, match=f"line 1: .*{says}"):
        model.validate(doc)


def test_a_broken_or_foreign_json_file_is_refused(tmp_path):
    path = tmp_path / "x.lyrics.json"
    path.write_text("{", encoding="utf-8")
    with pytest.raises(model.LyricsError, match="not JSON"):
        model.load(path)
    path.write_text("{}", encoding="utf-8")
    with pytest.raises(model.LyricsError, match="not a lyrics/1"):
        model.load(path)
    with pytest.raises(model.LyricsError, match="no lines"):
        model.from_text("# nothing\n")


# --------------------------------------------------------------------------
# tapping
# --------------------------------------------------------------------------
def test_the_tap_page_holds_the_lines_safely_and_makes_no_request(tmp_path):
    doc = doc_of(words(2))
    doc["lines"][0]["display"] = "</script><b>__NAME__"
    song = tmp_path / "my song.wav"
    song.write_bytes(b"x")
    page = tap.page(doc, tmp_path / "a.lyrics.json", song)
    text = page.read_text(encoding="utf-8")
    assert page.name == "a.lyrics.tap.html" and model.PRIVATE_NAME.search(page.name)
    assert "</script><b>" not in text and "\\u003c/script>" in text and "__NAME__" in text  # a line is not a slot
    assert "my%20song.wav" in text and "default-src 'none'" in text
    assert "http://" not in text and "https://" not in text and "fetch(" not in text


def test_taps_give_provisional_times_and_are_kept():
    doc = tapped(doc_of(*[words(3, i) for i in range(3)]), [1.0, 4.0, 7.0], releases={2: 5.7})
    assert [line["source"] for line in doc["lines"]] == ["tap"] * 3
    assert doc["lines"][0]["end"] == pytest.approx(4.18) and doc["lines"][1]["end"] == pytest.approx(5.7)
    assert doc["lines"][2]["end"] == pytest.approx(11.2)
    assert timing.last_taps(doc)[2] == (4.2, 5.7)


def test_a_saved_tap_file_is_read_back_and_a_wrong_one_refused(tmp_path):
    path = tmp_path / "t.json"
    path.write_text(json.dumps({"kaleidophone": "taps/1", "lines": 2, "taps": [{"line": 1, "t": 0.5}]}))
    assert tap.read_taps(path)["taps"] == [{"line": 1, "t": 0.5, "release": None}]
    for bad in ({}, {"kaleidophone": "other"}, {"kaleidophone": "taps/1", "taps": []},
                {"kaleidophone": "taps/1", "taps": [{"line": 0, "t": 1}]},
                {"kaleidophone": "taps/1", "taps": [{"line": 1, "t": float("nan")}]}):
        path.write_text(json.dumps(bad))
        with pytest.raises(model.LyricsError):
            tap.read_taps(path)


def test_taps_for_another_file_are_refused():
    doc = doc_of(words(2), words(2, 2))
    base = {"kind": "tap", "rate": 1, "master_sha256": None}
    with pytest.raises(model.LyricsError, match="3 lines"):
        tap.apply(doc, {**base, "lines": 3, "taps": []})
    with pytest.raises(model.LyricsError, match="line 5"):
        tap.apply(doc, {**base, "lines": None, "taps": [{"line": 5, "t": 1.0}]})
    doc["master"] = {"sha256": "a", "dur": 10}
    with pytest.raises(model.LyricsError, match="different master"):
        tap.apply(doc, {**base, "master_sha256": "b", "lines": 2, "taps": [{"line": 1, "t": 1.0}]})


# --------------------------------------------------------------------------
# snap
# --------------------------------------------------------------------------
@pytest.mark.parametrize("late", [0.22, -0.15])
def test_snap_finds_the_line_starts_whether_the_taps_ran_late_or_early(late):
    starts = [a for a, _ in SPANS]
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), starts, late=late)
    result = timing.snap(doc, voice_of(SPANS))
    assert result["snapped"] == 5 and result["unclear"] == []
    assert result["bias"] == pytest.approx(-late, abs=0.03)
    for line, (a, b) in zip(doc["lines"], SPANS):
        assert line["start"] == pytest.approx(a, abs=0.03) and line["end"] == pytest.approx(b, abs=0.05)
        assert line["source"] == "snap"


def test_snapping_again_starts_from_the_taps_not_from_the_last_snap():
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), [a for a, _ in SPANS])
    voice = voice_of(SPANS)
    timing.snap(doc, voice)
    first = [(line["start"], line["end"]) for line in doc["lines"]]
    timing.snap(doc, voice)
    assert [(line["start"], line["end"]) for line in doc["lines"]] == first


def test_moving_to_a_later_master_keeps_the_old_pass_and_moves_hand_times():
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), [a for a, _ in SPANS], releases={1: 3.2})
    doc["lines"][4].update(source="hand")
    hand = doc["lines"][4]["start"]
    timing.move(doc, 1.5, "new")
    assert len(doc["passes"]) == 2 and doc["passes"][0]["taps"][0]["t"] == pytest.approx(1.2)
    assert doc["lines"][4]["start"] == pytest.approx(hand + 1.5)
    shifted = [(a + 1.5, b + 1.5) for a, b in SPANS]
    for _ in range(2):  # a second snap does not move them again
        timing.snap(doc, voice_of(shifted))
        assert [li["start"] for li in doc["lines"][:4]] == pytest.approx([a for a, _ in shifted[:4]], abs=0.03)


def test_a_new_master_has_to_be_said_out_loud_and_is_moved_once(tmp_path, monkeypatch):
    monkeypatch.setattr("kaleidophone.render._ffmpeg_util.probe_duration", lambda p: 20.0)
    old, new = tmp_path / "old.wav", tmp_path / "new.wav"
    old.write_bytes(b"old")
    new.write_bytes(b"new")
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), [a for a, _ in SPANS])
    model.set_master(doc, old)
    path = model.save(doc, tmp_path / "a.lyrics.json")
    voice = voice_of([(a + 1.5, b + 1.5) for a, b in SPANS])
    (tmp_path / "p.json").write_text(json.dumps(
        {"fps": 100, "stems": {"vocals": {"rms": voice.level.tolist(), "flux": voice.onset.tolist()}}}))
    base = ["lyrics", "snap", str(path), "--pack", str(tmp_path / "p.json")]
    for refused in (["--offset", "1.5"], ["--master", str(new)], ["--accept-new-master"],
                    ["--master", str(old), "--accept-new-master", "--offset", "1.5"]):
        assert cli.main([*base, *refused]) == cli.EXIT_ERROR, refused
    assert cli.main([*base, "--master", str(new), "--accept-new-master", "--offset", "1.5"]) == 0
    assert cli.main([*base, "--master", str(new)]) == 0
    after = model.load(path)
    assert after["master"]["sha256"] == model.sha256_file(new)
    assert after["lines"][0]["start"] == pytest.approx(2.5, abs=0.03)
    model.set_master(after, old)
    after["master"]["dur"] = 99.0
    model.save(after, path)
    assert cli.main(base) == cli.EXIT_ERROR  # a pack of another length


def test_hand_set_times_stay_unless_forced_and_a_release_sets_the_end():
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), [a for a, _ in SPANS], releases={2: 5.7})
    doc["lines"][2].update(start=7.5, end=8.0, source="hand")
    timing.snap(doc, voice_of(SPANS))
    assert (doc["lines"][2]["start"], doc["lines"][2]["source"]) == (7.5, "hand")
    assert doc["lines"][1]["end"] == pytest.approx(5.5, abs=0.05)
    timing.snap(doc, voice_of(SPANS), force=True)
    assert doc["lines"][2]["start"] == pytest.approx(7.0, abs=0.03)


def test_a_tap_with_no_onset_near_it_is_marked_unclear():
    doc = tapped(doc_of(words(3)), [17.0])
    assert timing.snap(doc, voice_of(SPANS))["unclear"] == [1]
    assert doc["lines"][0]["clear"] is False and doc["lines"][0]["start"] == pytest.approx(17.2)


def test_snap_needs_taps():
    with pytest.raises(ValueError, match="no taps"):
        timing.snap(doc_of(words(2)), voice_of(SPANS))


def test_the_voice_of_a_master_minus_its_instrumental_snaps_on_the_synthetic_song():
    """The no-stem route, on the demo's made voice: within 60 ms of where each line was built."""
    _, windows, voice, band = demo.song(seed=11)
    level, rate = voice_activity(voice + band, band, demo.SR)
    heard = timing.from_series(level, rate, t0=2048 / 2 / demo.SR)
    doc = tapped(doc_of(*[words(3, i) for i in range(len(windows))]), [a for a, _ in windows])
    timing.snap(doc, heard)
    errors = [abs(line["start"] - a) for line, (a, _) in zip(doc["lines"], windows)]
    assert max(errors) < 0.06, errors


def test_the_voice_comes_from_a_packs_vocal_stem():
    pack = {"fps": 100, "stems": {"Vocals": {"rms": [0, 1, 1, 0], "flux": [0, 1, 0, 0]}}}
    assert timing.from_pack(pack).rate == 100
    assert timing.from_pack(pack, "Vocals").onset[1] == 1
    for bad in ({"fps": 100}, {"fps": 100, "stems": {"drums": {}}}):
        with pytest.raises(ValueError, match="no vocal stem"):
            timing.from_pack(bad)


def test_a_silent_voice_has_no_onsets_and_an_empty_one_is_refused():
    assert not len(timing.from_series(np.zeros(50), 100).onsets())
    assert not timing.from_series(np.zeros(50), 100).gate().any()
    with pytest.raises(ValueError, match="empty"):
        timing.from_series([1.0], 100)


# --------------------------------------------------------------------------
# propose
# --------------------------------------------------------------------------
def test_propose_fits_one_line_to_each_phrase():
    doc = doc_of(*[words(3, i) for i in range(5)])
    result = timing.propose(doc, voice_of(SPANS))
    assert result["phrases"] == 5 and result["unclear"] == []
    for line, (a, b) in zip(doc["lines"], SPANS):
        assert (line["start"], line["end"]) == pytest.approx((a, b), abs=0.05)
        assert line["source"] == "propose"


def test_propose_leaves_out_an_ad_lib_and_cuts_a_phrase_two_lines_share():
    doc = doc_of(words(4), words(4, 2))
    timing.propose(doc, voice_of([(1.0, 3.0), (4.0, 4.3), (6.0, 8.0)]))
    assert [round(line["start"]) for line in doc["lines"]] == [1, 6]
    shared = doc_of(words(4), words(4, 2))
    result = timing.propose(shared, voice_of([(1.0, 5.0)]))
    assert result["unclear"] == [2] and shared["lines"][0]["end"] == shared["lines"][1]["start"]


def test_propose_will_not_write_over_taps_unless_told():
    doc = tapped(doc_of(words(3)), [1.0])
    with pytest.raises(ValueError, match="--force"):
        timing.propose(doc, voice_of(SPANS))
    timing.propose(doc, voice_of(SPANS), force=True)
    assert doc["lines"][0]["source"] == "propose"


def test_propose_says_when_there_is_nothing_to_fit():
    with pytest.raises(ValueError, match="no voice"):
        timing.propose(doc_of(words(2)), voice_of([]))
    with pytest.raises(ValueError, match="too little"):
        timing.propose(doc_of(*[words(2, i) for i in range(9)]), voice_of([(1.0, 1.5)]))


# --------------------------------------------------------------------------
# the breaker: widths are letter counts here
# --------------------------------------------------------------------------
def test_a_line_that_fits_stays_whole():
    assert breaker.split(["aa", "bb"], len, 10) == (["aa bb"], True)


def test_two_lines_are_balanced_and_bottom_heavy():
    assert breaker.split(["aaaa", "bbbb", "cccc", "dddd", "eeee"], len, 15) == (
        ["aaaa bbbb", "cccc dddd eeee"], True)


@pytest.mark.parametrize(
    "parts",
    [
        ["زلوش", "زلوش", "در", "بنگار"],  # a preposition keeps its noun
        ["زلوش", "زلوش", "بنگار", "را"],  # the object marker keeps its noun
        ["زلوش", "زلوش\u0650", "بنگار", "زلوش"],  # a written ezafe
        ["زلوش", "12", "بنگار", "زلوش"],  # a number keeps what it counts
    ],
)
def test_the_break_does_not_split_what_reads_as_one(parts):
    lines, fits = breaker.split(parts, len, len(" ".join(parts)) - 1)
    assert fits
    k = len(lines[0].split())
    assert not breaker.bad_break(parts, k)


def test_a_forced_break_wins_and_a_line_too_long_says_so():
    assert breaker.split(["a", "b", "c"], len, 99, forced=1) == (["a", "b c"], True)
    assert breaker.split(["a" * 20], len, 5) == (["a" * 20], False)
    assert breaker.split(["a" * 20, "b" * 20], len, 5)[1] is False


# --------------------------------------------------------------------------
# cards and fades
# --------------------------------------------------------------------------
@needs_raqm
def test_cards_lead_the_voice_never_overlap_and_carry_the_fade():
    doc = timed_doc((1.0, 3.0), (3.05, 5.0), (8.0, 9.0))
    overlays, warnings = cards.build(doc)
    assert warnings == [] and [o["id"] for o in overlays] == ["lyric-001", "lyric-002", "lyric-003"]
    assert [o["at"] for o in overlays] == [[0.8, 3.0], [3.0, 5.2], [7.8, 9.2]]
    assert all(o["fade"] == 0.2 and o["lines"][0]["dir"] == "rtl" for o in overlays)
    assert all(OverlayConfig(**o) for o in overlays)


@needs_raqm
def test_cards_move_with_the_window_and_skip_what_is_outside_it():
    doc = timed_doc((1.0, 2.0), (11.0, 12.0), (40.0, 41.0))
    doc["lines"].append(doc_of(words(2))["lines"][0])
    overlays, warnings = cards.build(doc, window=(10.0, 20.0))
    assert [o["at"] for o in overlays] == [[0.8, 2.2]] and "1 line(s) have no times" in warnings[0]
    with pytest.raises(ValueError, match="inside the window"):
        cards.build(doc, window=(50.0, 60.0))
    with pytest.raises(ValueError, match="no timed lines"):
        cards.build(doc_of(words(2)))


@needs_raqm
def test_a_long_line_takes_two_lines_then_a_smaller_size_inside_the_safe_width():
    look = cards.Look()
    two = cards.layout(doc_of(words(9))["lines"][0], look)
    assert len(two.parts) == 2 and two.fits and two.width <= two.room
    too_long = doc_of(words(30))
    shape = cards.layout(too_long["lines"][0], look)
    assert not shape.fits and shape.size == pytest.approx(look.min_size)
    too_long["lines"][0].update(start=1.0, end=3.0)
    assert "line 1: still wider" in cards.build(too_long)[1][0]


@needs_raqm
def test_the_brief_keeps_its_own_cards_and_replaces_the_lyric_ones(tmp_path):
    brief = {"overlays": [{"id": "title"}, {"id": "lyric-009"}], "song": {"title": "t"}}
    overlays, _ = cards.build(timed_doc((1.0, 2.0)))
    out = cards.write(overlays, tmp_path / "brief.lyrics.yaml", brief)
    data = yaml.safe_load(out.read_text(encoding="utf-8"))
    assert [o["id"] for o in data["overlays"]] == ["title", "lyric-001"] and data["song"] == {"title": "t"}
    with pytest.raises(model.LyricsError):
        cards.write(overlays, tmp_path / "brief.yaml", brief)


def test_a_bad_brief_is_refused_without_quoting_it(tmp_path):
    path = tmp_path / "b.yaml"
    path.write_text("overlays:\n  - text: secretword: and more\n", encoding="utf-8")
    with pytest.raises(ValueError) as err:
        cards.read_brief(path)
    assert "secretword" not in str(err.value) and "line 2" in str(err.value)
    path.write_text("- a list\n", encoding="utf-8")
    with pytest.raises(ValueError, match="not a brief"):
        cards.read_brief(path)


def _card(at, fade=0.0) -> OverlayConfig:
    return OverlayConfig(id="c", at=at, fade=fade, lines=[{"text": "zorp"}])


def test_a_fading_card_fades_its_own_alpha_then_moves_to_its_start():
    graph, last = fp.overlay_graph([_card((1.0, 3.0), 0.25), _card((4.0, 4.4), 1.0), _card((5.0, 6.0))])
    assert "[1:v]format=rgba,fade=t=in:st=0:d=0.250:alpha=1,fade=t=out:st=1.750:d=0.250:alpha=1," in graph
    assert "setpts=PTS+1.000/TB[c1]" in graph and "[0:v][c1]overlay" in graph and "eof_action=pass" in graph
    assert "d=0.200" in graph  # never more than half the time it shows
    assert "[v2][3:v]overlay=0:0:enable='between(t,5.000,6.000)'[v3]" in graph and last == "v3"


def test_only_a_fading_card_is_looped():
    args = fp.overlay_inputs([(_card((1.0, 3.0), 0.25), "a.png"), (_card((5.0, 6.0)), "b.png")], 24)
    assert args == ["-loop", "1", "-framerate", "24", "-t", "2.042", "-i", "a.png", "-i", "b.png"]


def test_a_fading_card_is_cut_down_to_what_is_drawn(tmp_path):
    layer = Image.new("RGBA", (200, 300), (0, 0, 0, 0))
    layer.paste((255, 255, 255, 255), (51, 101, 90, 130))
    png = str(tmp_path / "a.png")
    layer.save(png)
    Image.new("RGBA", (20, 20)).save(tmp_path / "empty.png")
    cards_, positions = fp.crop_fading(
        [(_card((0, 1), 0.2), png), (_card((1, 2)), png), (_card((2, 3), 0.2), str(tmp_path / "empty.png"))])
    assert positions == [(46, 96), (0, 0), (0, 0)] and cards_[1][1] == png
    assert Image.open(cards_[0][1]).size == (48, 38)
    graph, _ = fp.overlay_graph([c for c, _ in cards_], positions)
    assert "overlay=46:96:enable='between(t,0.000,1.000)'" in graph


@needs_ffmpeg
def test_a_cut_down_card_renders_the_same_frames_as_the_full_one(tmp_path):
    layer = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    layer.paste((255, 80, 20, 200), (31, 41, 90, 70))
    png = str(tmp_path / "a.png")
    layer.save(png)
    card = _card((0.5, 1.5), 0.3)

    def frames(drawn, positions) -> bytes:
        graph, last = fp.overlay_graph([card], positions)
        return subprocess.run(
            [shutil.which("ffmpeg"), "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=128x128:r=10:d=2",
             *fp.overlay_inputs(drawn, 10), "-filter_complex", f"{graph}", "-map", f"[{last}]",
             "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"], check=True, capture_output=True).stdout

    full = frames([(card, png)], None)
    cut = frames(*fp.crop_fading([(card, png)]))
    assert full == cut


@needs_ffmpeg
def test_the_fade_ramps_in_the_rendered_frames(tmp_path):
    png = tmp_path / "white.png"
    Image.new("RGBA", (64, 64), (255, 255, 255, 255)).save(png)
    card = _card((1.0, 3.0), 0.5)
    graph, last = fp.overlay_graph([card])
    raw = subprocess.run(
        [shutil.which("ffmpeg"), "-v", "error", "-f", "lavfi", "-i", "color=c=black:s=64x64:r=20:d=4",
         *fp.overlay_inputs([(card, str(png))], 20), "-filter_complex", graph, "-map", f"[{last}]",
         "-pix_fmt", "gray", "-f", "rawvideo", "-"],
        check=True, capture_output=True,
    ).stdout
    level = np.frombuffer(raw, np.uint8).reshape(-1, 64, 64).mean(axis=(1, 2))
    assert len(level) == 80  # the video's own length: no card input lengthens it
    at = lambda t: level[round(t * 20)]  # noqa: E731
    assert at(0.5) < 5 and at(1.0) < 40 and 90 < at(1.25) < 170 and at(2.0) > 245
    assert 90 < at(2.75) < 170 and at(3.5) < 5


# --------------------------------------------------------------------------
# check
# --------------------------------------------------------------------------
def test_text_findings_name_lines_and_words():
    doc = model.from_text("می زلوش ها\nzorp 12\n\u0640زلوش\n")
    found = [str(f) for f in check.text_findings(doc)]
    assert any(f.startswith("warning: line 1, word 1: a prefix") for f in found)
    assert any(f.startswith("warning: line 1, word 3: a suffix") for f in found)
    assert any("line 2: digits" in f for f in found) and any("line 3: tatweel" in f for f in found)
    assert not PERSIAN.search("".join(found))
    doc["lines"][0]["align"] = " "
    assert any("nothing to sing" in f.message for f in check.text_findings(doc))


def test_timing_findings():
    doc = timed_doc((1.0, 1.5), (1.4, 12.0), (13.0, 25.0))
    doc["master"] = {"sha256": "x", "dur": 20.0}
    doc["lines"][1]["source"] = "propose"
    doc["lines"][2]["clear"] = False
    doc["lines"].append(doc_of(words(2))["lines"][0])
    found = [str(f) for f in check.timing_findings(doc)]
    for expected in ("line 4: no times", "line 1: on screen for only", "line 2: starts before line 1",
                     "line 2: 10.6s long", "line 2: proposed", "line 3: ends at 25.00s", "line 3: no clear onset"):
        assert any(expected in f for f in found), (expected, found)
    fast = timed_doc((1.0, 1.0 + 0.85))
    fast["lines"][0]["align"] = words(8)
    assert any("letters a second" in f.message for f in check.timing_findings(fast))


@needs_raqm
def test_layout_findings():
    doc = doc_of(words(30), words(9), words(3))
    found = check.layout_findings(doc, cards.Look())
    assert [(f.level, f.line) for f in found if "px" in f.message] == [("problem", 1)]
    low = check.layout_findings(doc_of(words(3)), cards.Look(y=0.9))
    assert any("safe frame" in f.message for f in low)
    assert not cards.block_outside_safe_frame(cards.layout(doc["lines"][2], cards.Look()),
                                              cards.Look(resolution=(1920, 1080)))
    doc["lines"][2]["display"] = "\U0001f600"
    assert any("no bundled font" in f.message for f in check.layout_findings(doc, cards.Look()))


def test_contrast_is_the_worst_frame_behind_the_letters():
    mask = np.zeros((8, 8), bool)
    mask[2:6, 2:6] = True
    dark, bright = np.zeros((8, 8, 3), np.uint8), np.full((8, 8, 3), 230, np.uint8)
    assert check.worst_contrast(np.stack([dark]), mask, "#ffffff") == pytest.approx(21.0)
    assert check.worst_contrast(np.stack([dark, bright]), mask, "#ffffff") < 1.5
    assert check.worst_contrast(np.stack([bright]), mask, "#000000") > 10


@needs_raqm
@needs_ffmpeg
def test_contrast_on_real_frames_warns_by_line(tmp_path):
    video = tmp_path / "v.mp4"
    subprocess.run(
        [shutil.which("ffmpeg"), "-v", "error", "-f", "lavfi", "-i", "color=c=white:s=270x480:r=12:d=6",
         "-vf", "drawbox=t=fill:c=black:enable='lt(t,3)'", "-pix_fmt", "yuv420p", str(video)], check=True)
    doc = timed_doc((1.0, 2.0), (4.0, 5.0))
    found = check.contrast_findings(doc, cards.Look(), video)
    assert [f.line for f in found] == [2] and "contrast" in found[0].message
    late = check.contrast_findings(timed_doc((8.0, 9.0)), cards.Look(), video)
    assert "no frame" in late[0].message
    assert check.contrast_findings(doc, cards.Look(), video, window=(2.5, 6.0)) == []  # on the output's clock
    with pytest.raises(FileNotFoundError):
        check.contrast_findings(doc, cards.Look(), tmp_path / "none.mp4")


# --------------------------------------------------------------------------
# proof
# --------------------------------------------------------------------------
def test_the_timing_image_is_drawn_with_and_without_a_voice(tmp_path):
    doc = tapped(doc_of(*[words(3, i) for i in range(5)]), [a for a, _ in SPANS])
    doc["lines"][1]["clear"] = False
    assert proof.flagged(doc, {1}) == {1, 2}
    with_voice = Image.open(proof.timing_image(doc, tmp_path / "a.png", voice_of(SPANS, dur=45.0), {1}))
    assert with_voice.size == (1600, 44 + 3 * 120)
    assert Image.open(proof.timing_image(doc, tmp_path / "b.png")).size == (1600, 44 + 120)
    with pytest.raises(ValueError, match="nothing to draw"):
        proof.timing_image(doc_of(words(2)), tmp_path / "c.png")


@needs_raqm
@needs_ffmpeg
def test_the_animatic_is_a_small_vertical_video_with_the_song(tmp_path):
    song = tmp_path / "s.wav"
    subprocess.run([shutil.which("ffmpeg"), "-v", "error", "-f", "lavfi", "-i", "sine=duration=3", str(song)],
                   check=True)
    overlays, _ = cards.build(timed_doc((0.5, 1.5)))
    for name, extra in (("a.mp4", {"dur": 3.0}), ("b.mp4", {"window": (1.0, 2.0)})):
        out = proof.animatic(overlays, tmp_path / name, audio=str(song), **extra)
        probe = subprocess.run(
            [shutil.which("ffprobe"), "-v", "error", "-show_entries", "stream=codec_name,width,height", "-of",
             "csv=p=0", str(out)], check=True, capture_output=True, text=True).stdout.split()
        assert probe == ["h264,360,640", "aac"]
    backdrop = proof.animatic(overlays, tmp_path / "c.mp4", backdrop=str(tmp_path / "a.mp4"))
    assert backdrop.stat().st_size > 0


# --------------------------------------------------------------------------
# the command, end to end -- and nothing it says is a word of a line
# --------------------------------------------------------------------------
@needs_raqm
def test_the_commands_run_end_to_end_and_never_print_a_word(tmp_path, monkeypatch, capsys):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("KALEIDOPHONE_LOG_DIR", str(tmp_path / "logs"))
    lines, windows, _, _ = demo.song()
    (tmp_path / "words.lyrics.txt").write_text("\n".join(lines), encoding="utf-8")
    spans = list(windows)
    voice = voice_of(spans, dur=26.0)
    pack = {"fps": 100, "stems": {"vocals": {"rms": voice.level.tolist(), "flux": voice.onset.tolist()}}}
    (tmp_path / "p.songpack.json").write_text(json.dumps(pack))
    taps = [{"line": n, "t": a + 0.2} for n, (a, _) in enumerate(spans, 1)]
    (tmp_path / "t.json").write_text(json.dumps({"kaleidophone": "taps/1", "lines": len(spans), "taps": taps}))
    (tmp_path / "song.wav").write_bytes(b"not decoded here")
    (tmp_path / "brief.yaml").write_text(yaml.safe_dump({
        "song": {"title": "t", "audio_path": "song.wav"},
        "stations": [{"name": "s", "media_dir": "."}],
        "sections": [{"name": "A", "start": 0, "end": 26, "station": "s"}],
        "output": {"aspect": "9:16"},
    }))
    monkeypatch.setattr("kaleidophone.render._ffmpeg_util.probe_duration", lambda p: None)

    def run(*argv: str) -> int:
        return cli.main(["lyrics", *argv])

    assert run("check", "words.lyrics.txt", "--synthetic") == 0
    assert run("check", "words.lyrics.txt", "--synthetic") == cli.EXIT_ERROR  # would lose the times
    assert run("tap", "words.lyrics.json", "--audio", "song.wav") == 0
    assert run("tap", "words.lyrics.json", "--taps", "t.json") == 0
    assert run("tap", "words.lyrics.json") == cli.EXIT_ERROR
    assert run("snap", "words.lyrics.json", "--pack", "p.songpack.json") == 0
    assert run("check", "words.lyrics.json", "--audio", "song.wav") == 0
    assert run("cards", "words.lyrics.json", "--brief", "brief.yaml") == 0
    assert run("cards", "words.lyrics.json") == 0
    assert run("cards", "words.lyrics.json", "--brief", "brief.yaml", "-o", "brief.yaml") == cli.EXIT_ERROR
    assert run("cards", "words.lyrics.json", "--color", "red") == cli.EXIT_ERROR
    assert run("proof", "words.lyrics.json", "--pack", "p.songpack.json") == 0
    assert run("propose", "words.lyrics.json", "--pack", "p.songpack.json") == cli.EXIT_ERROR
    assert run("propose", "words.lyrics.json", "--pack", "p.songpack.json", "--force") == 0
    assert run("snap", "words.lyrics.json") == cli.EXIT_ERROR  # no voice
    (tmp_path / "other.wav").write_bytes(b"another master")
    assert run("snap", "words.lyrics.json", "--master", "other.wav") == cli.EXIT_ERROR
    assert run("check", "words.lyrics.json", "--audio", "other.wav") == 3
    printed = capsys.readouterr()
    assert not PERSIAN.search(printed.out + printed.err), "a command printed lyric text"
    for line in lines:
        assert line not in printed.out + printed.err

    assert run("proof", "words.lyrics.json", "--json") == 0
    said = json.loads(capsys.readouterr().out)
    assert said["ok"] and said["wrote"] == ["words.lyrics.timing.png"]
    logs = "".join(p.read_text(encoding="utf-8") for p in (tmp_path / "logs").iterdir())
    assert not PERSIAN.search(logs)

    assert sorted(p.name for p in tmp_path.glob("*lyrics*")) == [
        "brief.lyrics.yaml", "words.lyrics.cards.yaml", "words.lyrics.json", "words.lyrics.tap.html",
        "words.lyrics.timing.png", "words.lyrics.txt",
    ]


@needs_raqm
def test_check_warns_about_a_text_file_git_would_take(tmp_path, capsys):
    source = tmp_path / "words.txt"
    source.write_text(words(3), encoding="utf-8")
    assert cli.main(["lyrics", "check", str(source), "--synthetic"]) == 0
    assert "rename it *.lyrics.txt" in capsys.readouterr().out
    assert (tmp_path / "words.lyrics.json").is_file()
