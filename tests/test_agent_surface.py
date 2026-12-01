"""
The agent's front door: `--json` on the run verbs, `status`, `pack-info`,
`techniques`, and ffmpeg staying quiet.

The size limit is the point of `--json` -- long output is what costs an agent
tokens -- so it is tested on output far longer than the limit, not only on a
tidy case.
"""

from __future__ import annotations

import json
import os
import re

import pytest
import yaml
from factories import make_analysis

from kaleidophone import agent, cli, status, techniques
from tests.repo_files import ROOT, tracked


@pytest.fixture(autouse=True)
def logs(tmp_path, monkeypatch):
    monkeypatch.setenv("KALEIDOPHONE_LOG_DIR", str(tmp_path / "logs"))
    return tmp_path / "logs"


def one_line(capsys) -> dict:
    out = capsys.readouterr()
    assert out.err == ""
    lines = out.out.splitlines()
    assert len(lines) == 1 and len(lines[0]) <= agent.LIMIT, out.out
    return json.loads(lines[0])


def test_json_mode_prints_one_line_and_logs_the_rest(tmp_path, capsys, monkeypatch, logs):
    monkeypatch.setattr(cli, "mux_audio", lambda silent, audio, out: out)
    assert cli.main(["remux", "silent.mp4", "song.wav", "-o", "master.mp4", "--json"]) == 0
    got = one_line(capsys)
    assert got["cmd"] == "remux" and got["ok"] is True and got["exit"] == 0
    assert got["wrote"] == ["master.mp4"]
    assert os.path.dirname(got["log"]) == str(logs)
    with open(got["log"], encoding="utf-8") as fh:
        assert "wrote master.mp4" in fh.read()


def test_json_mode_reports_a_failure_with_its_message_and_exit_code(capsys, monkeypatch):
    def boom(*a):
        raise RuntimeError("ffmpeg failed:\n" + "x" * 5000)

    monkeypatch.setattr(cli, "mux_audio", boom)
    assert cli.main(["remux", "s.mp4", "a.wav", "--json"]) == cli.EXIT_ERROR
    got = one_line(capsys)
    assert got["ok"] is False and got["exit"] == 2
    assert got["error"].startswith("ffmpeg failed:")


def test_json_mode_stays_within_the_limit_however_much_was_written(capsys, monkeypatch):
    monkeypatch.setattr(cli, "analyze", lambda *a, **k: make_analysis(duration=10.0))

    def noisy(args):
        for i in range(500):
            agent.wrote(f"a/rather/long/folder/name/file-{i}.mp4")
            agent.warn("w" * 200)
        return 0

    monkeypatch.setattr(cli, "_cmd_remux", noisy)
    assert cli.main(["remux", "s.mp4", "a.wav", "--json"]) == 0
    got = one_line(capsys)
    assert got["ok"] is True
    assert got["wrote_more"] + len(got["wrote"]) == 500, "what was left out is counted"


@pytest.mark.parametrize(
    "record",
    [
        {"cmd": "x", "ok": True, "exit": 0, "log": "l", "big": "y" * 9000},
        {"cmd": "x", "events": {f"track-{i}": i for i in range(900)}},
        {f"k{i}": "z" * 80 for i in range(100)},
    ],
)
def test_fit_never_exceeds_the_limit(record):
    text = agent.fit(record)
    assert len(text) <= agent.LIMIT
    json.loads(text)


def test_note_does_nothing_without_json_mode():
    agent.note(wrote=["a"])
    assert agent._record is None


def test_without_json_the_output_is_as_it_was(capsys, monkeypatch):
    monkeypatch.setattr(cli, "mux_audio", lambda silent, audio, out: out)
    assert cli.main(["remux", "s.mp4", "a.wav", "-o", "m.mp4"]) == 0
    assert capsys.readouterr().out == "wrote m.mp4\n"


class _Check:
    exit_code = 3

    def to_dict(self):
        return {"windows": []}


@pytest.fixture
def stub_master_check(monkeypatch):
    monkeypatch.setattr(cli, "master_check", lambda *a, **k: _Check())
    monkeypatch.setattr(cli, "format_report", lambda check: "verdict: re-render bars 3-4\nmore")


def test_master_check_bare_json_is_agent_mode(capsys, stub_master_check):
    assert cli.main(["master-check", "old.wav", "new.wav", "--json"]) == 3
    got = one_line(capsys)
    assert got["verdict"] == "rerender" and got["exit"] == 3


def test_master_check_json_with_a_file_still_writes_the_full_check(tmp_path, capsys, stub_master_check):
    target = tmp_path / "check.json"
    assert cli.main(["master-check", "old.wav", "new.wav", "--json", str(target)]) == 3
    assert json.loads(target.read_text()) == {"windows": []}
    assert "verdict: re-render" in capsys.readouterr().out


def test_deliver_dry_run_with_json_says_where_the_script_is(capsys, monkeypatch):
    monkeypatch.setattr(cli, "delivery_script", lambda *a, **k: "#!/bin/sh\necho deliver\n")
    assert cli.main(["deliver", "sheet.yaml", "--dry-run", "--json"]) == 0
    got = one_line(capsys)
    assert got["dry_run"] is True
    with open(got["log"], encoding="utf-8") as fh:
        assert fh.read() == "#!/bin/sh\necho deliver\n"


# --- pack-info and status ------------------------------------------------


def write_pack(path, **extra):
    pack = {
        "kaleidophone": "songpack/1",
        "synthetic": True,
        "fps": 100,
        "dur": 30.0,
        "bpm": 120.0,
        "beats": [0.0, 0.5],
        "downbeat": 0.0,
        "loudest": {"start": 4.0, "len": 8},
        "rms": [0.1] * 3000,
        "grid_check": {"downbeat": {"source": "given"}, "warnings": ["tempo is a close call"]},
        **extra,
    }
    path.write_text(json.dumps(pack, separators=(",", ":")))


def test_pack_info_says_what_the_pack_says_without_its_envelopes(tmp_path, capsys):
    write_pack(tmp_path / "s.songpack.json", events={"midi": {"drums": [[0, 1]] * 40}})
    assert cli.main(["pack-info", str(tmp_path / "s.songpack.json")]) == 0
    text = capsys.readouterr().out
    assert "downbeat: 0.0" in text, "bar 1 at 0 s is not an absent value"
    assert "bpm: 120.0" in text and "warning: tempo is a close call" in text and "drums" in text
    assert len(text) < 1000
    assert cli.main(["pack-info", str(tmp_path / "s.songpack.json"), "--json"]) == 0
    assert one_line(capsys)["events"] == {"midi": {"drums": 40}}


def stamp(path, when):
    os.utime(path, (when, when))


def test_status_walks_a_release_from_master_to_stale_delivery(tmp_path, capsys):
    def report():
        return status.status(str(tmp_path))

    assert report()["next"] == "add the master"
    (tmp_path / "master.wav").write_bytes(b"")
    assert report()["next"].startswith("kaleidophone envelope")
    work = tmp_path / "_work"
    work.mkdir()
    write_pack(work / "s.songpack.json")
    assert report()["pack"] == "_work/s.songpack.json"
    (work / "silent.mp4").write_bytes(b"")
    (work / "silent.mp4.json").write_text(json.dumps({"kaleidophone": "canvas-render/1"}))
    assert report()["next"] == "write the delivery sheet"
    sheet = tmp_path / "delivery.yaml"
    sheet.write_text(yaml.safe_dump({"silent": "_work/silent.mp4", "audio": "master.wav", "cuts": []}))
    assert "--dry-run" in report()["next"]

    manifest = tmp_path / "t.delivery.json"
    manifest.write_text(
        json.dumps({"state": "delivered", "sheet": "delivery.yaml", "artifacts": [{"file": "reel.mp4"}], "findings": {}})
    )
    (tmp_path / "reel.mp4").write_bytes(b"")
    for old in (sheet, work / "silent.mp4", tmp_path / "master.wav"):
        stamp(old, 1_000_000)
    stamp(manifest, 2_000_000)
    assert report()["next"] == "write the copy: kaleidophone kit"
    (tmp_path / "release_pack.md").write_text("")
    assert "nothing is out of date" in report()["next"]

    stamp(tmp_path / "master.wav", 3_000_000)
    got = report()
    assert got["stale"] == ["t.delivery.json: master.wav changed since"]
    assert got["next"].startswith("deliver again")
    (tmp_path / "reel.mp4").unlink()
    assert report()["problems"] == ["t.delivery.json: 1 delivered file(s) are gone"]

    assert cli.main(["status", str(tmp_path)]) == 0
    assert "stale: t.delivery.json" in capsys.readouterr().out
    assert cli.main(["status", str(tmp_path), "--json"]) == 0
    assert one_line(capsys)["packs"] == 1


def test_status_survives_files_it_cannot_read(tmp_path):
    (tmp_path / "broken.delivery.json").write_text("{")
    (tmp_path / "broken.yaml").write_text("a: [")
    (tmp_path / "other.json").write_bytes(b"\xff\xfe")
    assert status.status(str(tmp_path))["next"] == "add the master"
    with pytest.raises(ValueError):
        status.status(str(tmp_path / "missing"))


# --- techniques ----------------------------------------------------------


def test_the_technique_index_is_the_one_the_page_generates():
    page = (ROOT / techniques.PAGE).read_text(encoding="utf-8")
    assert (ROOT / techniques.INDEX).read_text(encoding="utf-8") == techniques.render_index(page), (
        "docs/techniques.json is stale: run `python -m kaleidophone.techniques --write`"
    )


def test_every_technique_has_a_kind_a_source_and_a_place():
    index = techniques.load(ROOT)
    bare = [e["n"] for e in index["techniques"] if not (e["kinds"] and e["from"] and e["where"])]
    assert not bare, f"techniques missing a 'By kind' row or their '*From:* ... *Where:* ...' line: {bare}"


def test_techniques_answers_by_number_and_by_kind(capsys, monkeypatch):
    monkeypatch.chdir(ROOT / "canvas")
    assert cli.main(["techniques", "47"]) == 0
    out = capsys.readouterr().out
    assert out.startswith("### 47. Grid arithmetic") and "### 48." not in out
    assert cli.main(["techniques", "--kind", "Loops"]) == 0
    assert "70. Loop QA" in capsys.readouterr().out
    assert cli.main(["techniques", "--kind", "loop", "70"]) == 0
    assert capsys.readouterr().out.startswith("### 70.")
    for argv in (["techniques", "--json"], ["techniques", "--kind", "shaders", "--json"], ["techniques"]):
        assert cli.main(argv) == 0
        assert len(capsys.readouterr().out) <= agent.LIMIT + 1


@pytest.mark.parametrize("argv", [["techniques", "9999"], ["techniques", "--kind", "no-such"]])
def test_techniques_refuses_what_is_not_there(argv, capsys):
    assert cli.main(argv) == cli.EXIT_ERROR
    assert "no " in capsys.readouterr().err


# --- ffmpeg stays quiet ----------------------------------------------------

_LAUNCH = re.compile(r"""\[\s*(?:require_ffmpeg\(\)|ffmpeg|['"]ffmpeg['"]|self\.ffmpeg or require_ffmpeg\(\))\s*,\s*([^\]]*)""")


def test_every_ffmpeg_that_runs_is_limited_to_errors():
    """run_measure() reads loudness from the info level, and doctor and the
    capability probes read `-h`/`-version` output; every other launch says
    `-loglevel error` or `-v error`, so a render's log stays short."""
    loud = []
    for name in sorted(tracked()):
        if not name.startswith(("src/", "canvas/tools/")) or not name.endswith((".py", ".mjs")):
            continue
        text = (ROOT / name).read_text(encoding="utf-8")
        for match in _LAUNCH.finditer(text):
            argv = text[match.start() : match.start() + 300]
            if any(token in argv for token in ('"-h"', "'-h'", "-version", "-encoders", '"-nostats"')):
                continue
            if not re.search(r"""['"](?:-loglevel|-v)['"],\s*['"]error['"]""", argv):
                loud.append(f"{name}:{text.count(chr(10), 0, match.start()) + 1}")
    assert not loud, f"ffmpeg launched without -loglevel error: {loud}"
