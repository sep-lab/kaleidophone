"""
`lyrics/1`: the words of one song on that song's clock. A private file.

    {"kaleidophone": "lyrics/1",
     "synthetic": false,
     "agent_access": "path",          # or "local-main": see docs/LYRICS.md
     "language": "fa",
     "master": {"sha256": "...", "dur": 181.2},   # the master the times are on
     "lines": [{"display": "...",     # what goes on screen
                "align": "...",       # what an aligner reads; edit it to say how a line is sung
                "dir": "rtl", "lang": "fa", "singer": null,
                "break": null,        # a card break forced after this many words
                "start": null, "end": null,    # seconds of song time
                "source": null,       # tap | snap | propose | hand
                "clear": null,        # whether snap or propose found a clear onset
                "words": [{"text": "...", "startMs": null, "endMs": null,
                           "timestampMs": null, "confidence": null}]}],
     "passes": [{"kind": "tap", "rate": 0.75, "master_sha256": "...",
                 "taps": [{"line": 1, "t": 12.31, "release": null}]}]}

A word record is a Remotion `Caption`: milliseconds, and `text` carrying the
space before it. Their times stay null until words are aligned.

The tap passes are kept, so a new master re-derives its times from what was
tapped rather than from times already moved once.

Nothing here puts a lyric into a message: every error names a line by number.
The file is only ever written under a name `.gitignore` and
`check_no_lyrics.py` refuse (PRIVATE_NAME).
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import tempfile
from pathlib import Path

from kaleidophone.overlay.typography import majority_direction
from kaleidophone.text import invented, persian

FORMAT = "lyrics/1"
ACCESS = ("path", "local-main")
SOURCES = ("tap", "snap", "propose", "hand")
# The names check_no_lyrics.py and .gitignore refuse.
PRIVATE_NAME = re.compile(r"lyrics[^/\\]*\.(json|txt|html|ya?ml)$", re.IGNORECASE)
_SINGER = re.compile(r"^\[([^\]]{1,40})\]\s*")


class LyricsError(ValueError):
    """A lyrics file that can't be used. The message never holds a word of it."""


def require_private_name(path: str | os.PathLike) -> Path:
    """`path`, if git is told to refuse a file of that name."""
    path = Path(path)
    if not PRIVATE_NAME.search(path.name):
        raise LyricsError(
            f"{path.name!r} would hold lyric text under a name git does not refuse: put "
            f"'lyrics' in it, for example song.lyrics{path.suffix}"
        )
    return path


def sha256_file(path: str | os.PathLike) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def stem_of(path: str | os.PathLike) -> Path:
    """`a/song.lyrics.json` -> `a/song.lyrics`: what the files made from it are named after."""
    path = Path(path)
    return path.with_name(path.name[: -len(path.suffix)]) if path.suffix else path


def _word_records(words: list[str]) -> list[dict]:
    return [
        {"text": word if i == 0 else f" {word}", "startMs": None, "endMs": None, "timestampMs": None,
         "confidence": None}
        for i, word in enumerate(words)
    ]


def make_line(raw: str, language: str = "fa") -> dict:
    """One line of the text file: an optional `[singer]` first, and ` | ` where a card must break."""
    singer = None
    match = _SINGER.match(raw.strip())
    if match:
        singer, raw = match.group(1).strip(), raw.strip()[match.end():]
    parts = [persian.words(part) for part in raw.split("|")]
    words = [w for part in parts for w in part]
    display = " ".join(words)
    direction = majority_direction(display)
    return {
        "display": display,
        "align": " ".join(persian.align_form(w) for w in words).strip(),
        "dir": direction,
        "lang": language if direction == "rtl" else "en",
        "singer": singer,
        "break": len(parts[0]) if len(parts) > 1 and 0 < len(parts[0]) < len(words) else None,
        "start": None,
        "end": None,
        "source": None,
        "clear": None,
        "words": _word_records(words),
    }


def from_text(text: str, *, language: str = "fa", synthetic: bool = False) -> dict:
    """A new, untimed document from a text file: one sung line per line; blank lines and
    lines starting with # are left out."""
    lines = []
    for raw in text.splitlines():
        if raw.strip() and not raw.lstrip().startswith("#"):
            line = make_line(raw, language)
            if line["display"]:
                lines.append(line)
    if not lines:
        raise LyricsError("the text file holds no lines")
    doc = {"kaleidophone": FORMAT, "synthetic": synthetic, "agent_access": "path", "language": language,
           "master": None, "lines": lines, "passes": []}
    validate(doc)
    return doc


def set_master(doc: dict, audio: str | os.PathLike) -> None:
    from kaleidophone.render._ffmpeg_util import probe_duration

    dur = probe_duration(str(audio))
    doc["master"] = {"sha256": sha256_file(audio), "dur": None if dur is None else round(dur, 3)}


def _number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def validate(doc: object) -> None:
    if not isinstance(doc, dict) or doc.get("kaleidophone") != FORMAT:
        raise LyricsError(f"not a {FORMAT} file")
    if doc.get("agent_access", "path") not in ACCESS:
        raise LyricsError(f"agent_access must be one of {', '.join(ACCESS)}")
    lines = doc.get("lines")
    if not isinstance(lines, list) or not lines:
        raise LyricsError("the file holds no lines")
    for n, line in enumerate(lines, 1):
        if not isinstance(line, dict) or not isinstance(line.get("display"), str) or not line["display"].strip():
            raise LyricsError(f"line {n}: no display text")
        if not isinstance(line.get("align"), str):
            raise LyricsError(f"line {n}: no align text")
        if line.get("dir") not in ("rtl", "ltr"):
            raise LyricsError(f"line {n}: dir must be rtl or ltr")
        start, end = line.get("start"), line.get("end")
        if (start is None) != (end is None):
            raise LyricsError(f"line {n}: give both start and end, or neither")
        if start is not None and not (_number(start) and _number(end) and 0 <= start < end):
            raise LyricsError(f"line {n}: start and end must be seconds with 0 <= start < end")
        if line.get("source") not in (None, *SOURCES):
            raise LyricsError(f"line {n}: source must be one of {', '.join(SOURCES)}")
        if doc.get("synthetic"):
            for text in (line["display"], line["align"]):
                for w, word in enumerate(persian.words(text), 1):
                    if not invented.is_invented(word):
                        raise LyricsError(
                            f"line {n}, word {w}: a file marked synthetic may only hold the invented words "
                            f"of kaleidophone/text/invented.py"
                        )


def load(path: str | os.PathLike) -> dict:
    try:
        doc = json.loads(Path(path).read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise LyricsError(f"{path}: not JSON (line {exc.lineno}, column {exc.colno})") from None
    except UnicodeDecodeError:
        raise LyricsError(f"{path}: not UTF-8 text") from None
    validate(doc)
    for line in doc["lines"]:
        words = persian.words(line["display"])
        records = line.get("words")
        if not isinstance(records, list) or [str(r.get("text", "")).strip() for r in records] != words:
            line["words"] = _word_records(words)  # the display text was edited by hand
    doc.setdefault("passes", [])
    return doc


def save(doc: dict, path: str | os.PathLike) -> Path:
    path = require_private_name(path)
    validate(doc)
    path.parent.mkdir(parents=True, exist_ok=True)
    # the temporary file holds the same words, so it needs a refused name too
    handle, tmp = tempfile.mkstemp(dir=path.parent, prefix=".", suffix=".lyrics.json")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as fh:
            json.dump(doc, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return path


def timed(doc: dict) -> list[tuple[int, dict]]:
    """(number, line) for every line that has times, in order of the file."""
    return [(n, line) for n, line in enumerate(doc["lines"], 1) if line.get("start") is not None]
