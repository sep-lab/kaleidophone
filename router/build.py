#!/usr/bin/env python3
"""
The router skill that is synced to claude.ai, generated from the code.

A copy of a skill that lives outside the repository goes stale without anyone
noticing: the old one gave a safe frame the code had moved. So the copy is
small, points at the repository, and the few facts it does carry are read from
the code. A test holds router/SKILL.md to what this script writes.

    python3 router/build.py          rewrite router/SKILL.md

Then upload router/SKILL.md over the synced `kaleidophone-release` skill --
that part is the owner's; nothing here can reach it.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parents[1]
TEMPLATE = ROOT / "router" / "kaleidophone-release.template.md"
OUT = ROOT / "router" / "SKILL.md"
LIMIT = 1536  # bytes


def version() -> str:
    text = (ROOT / "src" / "kaleidophone" / "__init__.py").read_text(encoding="utf-8")
    return re.search(r'^__version__ = "([^"]+)"', text, re.M).group(1)


def technique_count() -> int:
    return len(json.loads((ROOT / "docs" / "techniques.json").read_text(encoding="utf-8"))["techniques"])


def safe_frame() -> dict[str, int]:
    """live.js's SAFE_FRAME: on each side, the widest margin any player has."""
    text = (ROOT / "canvas" / "lib" / "live.js").read_text(encoding="utf-8")
    block = re.search(r"const SAFE_MARGINS = \{(.*?)\n\};", text, re.S).group(1)
    margins = {side: max(int(n) for n in re.findall(rf"\b{side}: (\d+)", block)) for side in ("top", "bottom", "left", "right")}
    return {"x0": margins["left"], "x1": 1080 - margins["right"], "y0": margins["top"], "y1": 1920 - margins["bottom"]}


def render() -> str:
    facts = {"version": version(), "techniques": technique_count(), **safe_frame()}
    return Template(TEMPLATE.read_text(encoding="utf-8")).substitute(facts)


if __name__ == "__main__":
    OUT.write_text(render(), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(render().encode())} bytes of {LIMIT})")
