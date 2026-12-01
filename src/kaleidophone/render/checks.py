"""
What every delivered file is checked for once it is written: how often it flashes
(render/loop.py) and whether it carries a content-provenance manifest.

A C2PA manifest gets media labelled "AI info" by the platforms that read it, on a
film no model drew (docs/TECHNIQUES.md #98). Its assertions are labelled `c2pa.`;
the bare bytes `c2pa` turn up by chance in a large grainy video, so the dot counts.
"""

from __future__ import annotations

from collections.abc import Callable

from kaleidophone.render import loop, platforms

C2PA_LABEL = b"c2pa."
C2PA_MESSAGE = (
    "it carries a C2PA provenance manifest, which platforms may label as AI -- move media by a "
    "route that doesn't write one, and deliver again"
)
_CHUNK = 1 << 20


def has_c2pa(path: str) -> bool:
    tail = b""
    with open(path, "rb") as fh:
        while chunk := fh.read(_CHUNK):
            if C2PA_LABEL in tail + chunk:
                return True
            tail = chunk[-(len(C2PA_LABEL) - 1):]
    return False


def file_findings(
    path: str, platform: str | None, fps: float, say: Callable[[str], None] | None = None
) -> list[platforms.Finding]:
    """The checks on one delivered video, as findings (only problems)."""
    found = loop.flash_findings(path, platform, fps, say)
    try:
        if has_c2pa(path):
            found.append(platforms.Finding("refuse", platform or "any", "provenance", C2PA_MESSAGE))
    except OSError as exc:
        found.append(platforms.Finding("warn", platform or "any", "provenance", f"it could not be read ({exc.strerror})"))
    return found
