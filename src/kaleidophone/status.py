"""
`status <release dir>` and `pack-info <songpack>`: where a release stands, and
what a song pack says, in a screenful.

Both replace reading the files themselves -- a song pack is megabytes of
numbers, and a release folder is whatever has piled up in it. They read, never
write, and report names, counts and measurements, never a file's words.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import yaml

from kaleidophone.audio.envelope import load_songpack

# --------------------------------------------------------------------------
# pack-info
# --------------------------------------------------------------------------


def pack_info(path: str) -> dict:
    pack = load_songpack(path)
    check = pack.get("grid_check") or {}
    bar1 = check.get("downbeat") or {}
    info: dict = {
        "pack": os.path.basename(path),
        "synthetic": bool(pack.get("synthetic")),
        "dur": pack.get("dur"),
        "bpm": pack.get("bpm"),
        "beats": len(pack.get("beats") or ()),
        "downbeat": pack.get("downbeat"),
        "downbeat_source": bar1.get("source"),
        "downbeat_confidence": bar1.get("confidence"),
        "loudest": pack.get("loudest"),
        "voc": pack.get("voc_source", "yes") if "voc" in pack else None,
        "stems": list(pack.get("stems") or ()),
    }
    midi = pack.get("midi")
    if midi:
        info["midi"] = {"offset": midi.get("offset"), "source": midi.get("offset_source")}
    events = pack.get("events") or {}
    if events:
        info["events"] = {
            kind: {name: len(rows) for name, rows in value.items()} if isinstance(value, dict) else len(value)
            for kind, value in events.items()
        }
    info["warnings"] = list(check.get("warnings") or ())
    # Not `not in (..., False)`: bar 1 at 0.0 s is a fact, and 0.0 == False.
    return {k: v for k, v in info.items() if not (v is None or v is False or v == [])}


def format_pack_info(info: dict) -> str:
    lines = []
    for key, value in info.items():
        if key == "warnings":
            lines.extend(f"warning: {w}" for w in value)
            continue
        if isinstance(value, dict):
            value = " ".join(f"{k}={v}" for k, v in value.items() if v is not None)
        elif isinstance(value, list):
            value = " ".join(map(str, value))
        lines.append(f"{key}: {value}")
    return "\n".join(lines)


# --------------------------------------------------------------------------
# status
# --------------------------------------------------------------------------
_SKIP = {".git", ".kaleidophone-cache", "node_modules", ".venv", "__pycache__", "_to_delete"}
_DEPTH = 3
_FILES = 5000
_MASTER = (".wav", ".aif", ".aiff", ".flac")
_BIG_YAML = 200_000


def _walk(root: Path):
    seen = 0
    for folder, dirs, files in os.walk(root):
        depth = len(Path(folder).relative_to(root).parts)
        dirs[:] = sorted(d for d in dirs if d not in _SKIP and depth < _DEPTH)
        for name in sorted(files):
            if name.startswith("."):
                continue
            seen += 1
            if seen > _FILES:
                return
            yield Path(folder) / name


def _read_json(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    return data if isinstance(data, dict) else {}


def _is_pack(path: Path) -> bool:
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            return '"songpack/1"' in fh.read(200)
    except OSError:
        return False


def _read_yaml(path: Path) -> dict:
    try:
        if path.stat().st_size > _BIG_YAML:
            return {}
        data = yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, yaml.YAMLError):
        return {}
    return data if isinstance(data, dict) else {}


def _mtime(path: Path) -> float:
    try:
        return path.stat().st_mtime
    except OSError:
        return 0.0


def status(release_dir: str) -> dict:
    """What is in a release folder, what is out of date, and the next step."""
    root = Path(release_dir)
    if not root.is_dir():
        raise ValueError(f"{release_dir} is not a folder")

    packs, sheets, briefs, renders, deliveries, masters, copy_packs = [], [], [], [], [], [], []
    videos = images = 0
    for path in _walk(root):
        name = path.name.lower()
        if name.endswith(".delivery.json") or name == "delivery.json":
            data = _read_json(path)
            if "artifacts" in data:
                deliveries.append((path, data))
        elif name.endswith(".mp4.json"):
            data = _read_json(path)
            if data.get("kaleidophone") == "canvas-render/1":
                renders.append((path, data))
        elif name.endswith(".json"):
            if _is_pack(path):
                packs.append(path)
        elif name.endswith((".yaml", ".yml")):
            data = _read_yaml(path)
            if ("cuts" in data or "covers" in data) and ("silent" in data or "audio" in data or "covers" in data):
                sheets.append((path, data))
            elif "song" in data and "sections" in data:
                briefs.append(path)
        elif name.endswith(_MASTER):
            masters.append(path)
        elif name.endswith((".mp4", ".mov")):
            videos += 1
        elif name.endswith((".jpg", ".jpeg", ".png")):
            images += 1
        elif name in ("release_pack.md", "promo_pack.md"):
            copy_packs.append(path)

    def rel(path: Path) -> str:
        return path.relative_to(root).as_posix()

    def newest(paths: list[Path]) -> str | None:
        return rel(max(paths, key=_mtime)) if paths else None

    report: dict = {
        "masters": len(masters),
        "packs": len(packs),
        "briefs": len(briefs),
        "sheets": len(sheets),
        "renders": len(renders),
        "videos": videos,
        "images": images,
        "copy": len(copy_packs),
    }
    for key, paths in (
        ("master", masters),
        ("pack", packs),
        ("brief", briefs),
        ("sheet", [p for p, _ in sheets]),
        ("render", [p.with_suffix("") for p, _ in renders]),
    ):
        if paths:
            report[key] = newest(paths)

    delivered, stale, problems = [], [], []
    sheet_paths = {p.name: (p, data) for p, data in sheets}
    for path, data in sorted(deliveries, key=lambda d: _mtime(d[0])):
        artifacts = data.get("artifacts") or []
        findings = data.get("findings") or {}
        entry = {"manifest": rel(path), "state": data.get("state"), "files": len(artifacts)}
        entry.update({level: n for level, n in findings.items() if n})
        missing = [a["file"] for a in artifacts if a.get("file") and not (path.parent / a["file"]).is_file()]
        if data.get("state") == "delivered":
            if missing:
                entry["missing"] = len(missing)
                problems.append(f"{rel(path)}: {len(missing)} delivered file(s) are gone")
            sheet = sheet_paths.get(data.get("sheet"))
            if sheet:
                sheet_path, sheet_data = sheet
                inputs = [sheet_path]
                for key in ("silent", "audio"):
                    if isinstance(sheet_data.get(key), str):
                        inputs.append(sheet_path.parent / sheet_data[key])
                changed = [p.name for p in inputs if _mtime(p) > _mtime(path)]
                if changed:
                    stale.append(f"{rel(path)}: {', '.join(changed)} changed since")
        if findings.get("refuse"):
            problems.append(f"{rel(path)}: {findings['refuse']} refused finding(s)")
        delivered.append(entry)
    if delivered:
        report["deliveries"] = delivered[-4:]
    report["stale"] = stale
    report["problems"] = problems
    report["next"] = _next_step(report, any(d["state"] == "delivered" for d in delivered))
    return {k: v for k, v in report.items() if v not in (0, [], None)}


def _next_step(report: dict, delivered: bool) -> str:
    if report["problems"]:
        return "read the delivery manifest's findings"
    if report["stale"]:
        return "deliver again: kaleidophone deliver <sheet> --json"
    if delivered:
        if not report["copy"]:
            return "write the copy: kaleidophone kit"
        return "nothing is out of date; posting is the artist's"
    if report["sheets"]:
        return "kaleidophone deliver <sheet> --dry-run, then without it where the master is"
    if report["renders"] or report["videos"]:
        return "write the delivery sheet"
    if report["briefs"]:
        return "kaleidophone run <brief> --preview-only --json"
    if report["packs"]:
        return "make the picture: a brief, or a canvas piece"
    if report["masters"]:
        return "kaleidophone envelope <master> --json"
    return "add the master"


def format_status(report: dict) -> str:
    counts = ("masters", "packs", "briefs", "sheets", "renders", "videos", "images", "copy")
    lines = ["  ".join(f"{k} {report[k]}" for k in counts if k in report) or "empty"]
    for key in ("master", "pack", "brief", "sheet", "render"):
        if key in report:
            lines.append(f"{key}: {report[key]}")
    for entry in report.get("deliveries", ()):
        facts = " ".join(f"{k}={v}" for k, v in entry.items() if k != "manifest")
        lines.append(f"delivery: {entry['manifest']} {facts}")
    lines.extend(f"stale: {s}" for s in report.get("stale", ()))
    lines.extend(f"problem: {s}" for s in report.get("problems", ()))
    lines.append(f"next: {report['next']}")
    return "\n".join(lines)
