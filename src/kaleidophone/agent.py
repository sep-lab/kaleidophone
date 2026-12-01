"""
`--json`: a verb's output as one short line, for an agent.

Long command output was the second largest token cost measured across real
sessions, and most of it is lines an agent doesn't act on. With `--json` a verb
writes everything it would have printed to a log file and prints one JSON
object of at most LIMIT characters: whether it worked, the exit code, what it
wrote, the warnings, and where the log is.

The log goes to $KALEIDOPHONE_LOG_DIR, or a folder in the system's temporary
directory -- never into the release folder.
"""

from __future__ import annotations

import contextlib
import json
import os
import sys
import tempfile
import time
from pathlib import Path
from typing import Callable

LIMIT = 1000

_record: dict | None = None


def log_dir() -> Path:
    override = os.environ.get("KALEIDOPHONE_LOG_DIR")
    return Path(override) if override else Path(tempfile.gettempdir()) / "kaleidophone-logs"


def note(**facts: object) -> None:
    """Add facts to the summary. A list is appended to; anything else replaces.
    Nothing happens without `--json`."""
    if _record is None:
        return
    for key, value in facts.items():
        if isinstance(value, list):
            _record.setdefault(key, []).extend(value)
        elif value is not None:
            _record[key] = value


def wrote(*paths: object) -> None:
    note(wrote=[str(p) for p in paths])


def warn(*messages: str) -> None:
    note(warnings=list(messages))


def _dump(record: dict) -> str:
    return json.dumps(record, ensure_ascii=False, separators=(",", ":"), default=str)


def _clip(text: str, size: int) -> str:
    return text if len(text) <= size else text[: max(size - 1, 0)] + "…"


def fit(record: dict, limit: int = LIMIT) -> str:
    """`record` as JSON no longer than `limit`.

    Shrinks in the order an agent can best do without: long lists lose their
    tails (counted in `<key>_more`), then long strings are clipped, then nested
    maps become a count, and last of all everything but the verdict and the log
    goes."""
    record = dict(record)
    text = _dump(record)
    dropped: dict[str, int] = {}
    while len(text) > limit:
        lists = [k for k, v in record.items() if isinstance(v, list) and len(v) > 1]
        if not lists:
            break
        key = max(lists, key=lambda k: len(_dump(record[k])))
        record[key] = record[key][:-1]
        dropped[key] = dropped.get(key, 0) + 1
        record[f"{key}_more"] = dropped[key]
        text = _dump(record)
    for size in (300, 120, 60):
        if len(text) <= limit:
            return text
        record = {k: _shorten(v, size) if k != "log" else v for k, v in record.items()}
        text = _dump(record)
    while len(text) > limit:
        maps = [k for k, v in record.items() if isinstance(v, dict) and v]
        if not maps:
            break
        key = max(maps, key=lambda k: len(_dump(record[k])))
        record[key] = f"{len(record[key])} entries"
        text = _dump(record)
    if len(text) <= limit:
        return text
    core = {k: record[k] for k in ("cmd", "ok", "exit", "log") if k in record}
    return _dump({**core, "truncated": True})


def _shorten(value: object, size: int) -> object:
    if isinstance(value, str):
        return _clip(value, size)
    if isinstance(value, list):
        return [_shorten(v, size) for v in value]
    if isinstance(value, dict):
        return {k: _shorten(v, size) for k, v in value.items()}
    return value


def _error_in(log: str) -> str | None:
    """The message a failed verb printed: from its `error:` line on, without
    the traceback hint; else the last line it said."""
    lines = [x for x in log.splitlines() if x.strip() and not x.startswith("(re-run with --traceback")]
    for i, line in enumerate(lines):
        if ": error:" in line:
            return " ".join(x.strip() for x in lines[i:]).split(": error:", 1)[1].strip()
    return lines[-1].strip() if lines else None


def run_quietly(command: str, action: Callable[[], int]) -> int:
    """Run `action` with its output in a log, then print the summary."""
    global _record
    folder = log_dir()
    folder.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    handle, name = tempfile.mkstemp(prefix=f"{command}-{stamp}-", suffix=".log", dir=folder)
    _record = {}
    code: int | None = None
    try:
        with open(handle, "w", encoding="utf-8") as log, contextlib.redirect_stdout(log), contextlib.redirect_stderr(log):
            try:
                code = action()
            except SystemExit as exc:
                code = exc.code if isinstance(exc.code, int) else 2
    finally:
        facts, _record = _record, None
        if code is None:
            print(f"kaleidophone: {command} stopped; its output so far is in {name}", file=sys.stderr)
    summary = {"cmd": command, "ok": code == 0, "exit": code, "log": name}
    if code != 0:
        message = _error_in(Path(name).read_text(encoding="utf-8", errors="replace"))
        if message:
            summary["error"] = message
    summary.update(facts or {})
    print(fit(summary))
    return code
