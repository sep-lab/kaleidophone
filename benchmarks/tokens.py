#!/usr/bin/env python3
"""
The token meter: what a Claude Code session spent, from its transcripts. A
developer's tool for this repository, not part of the package.

    python benchmarks/tokens.py SESSION.jsonl [more files or folders] [-o out.json]

A folder is read for every *.jsonl under it, so a project's transcript
folder gives every session with its subagents.

What it reads from a transcript line, and nothing else:

- the usage numbers of each model answer (counted once per message id,
  however many lines repeat it);
- the name of each tool called;
- the file_path / path / notebook_path a tool was given, reported only when
  it names a file git tracks in this repository, as its repo-relative path.

No message text, no command, no tool output, no file name outside the
repository's tracked files (an untracked file's name can be a song's), no
session id and no transcript path goes into the result.

`weighted` is the token count weighted by Anthropic's published price ratios
to an input token: cache write 1.25 (5 minutes) or 2 (1 hour), cache read
0.1, output 5. It compares runs; it is not a bill.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from collections.abc import Iterable
from pathlib import Path

SCHEMA = "kp-tokens/1"
REPO = Path(__file__).resolve().parent.parent
FIELDS = ("input", "cache_write_5m", "cache_write_1h", "cache_read", "output")
WEIGHTS = {"input": 1.0, "cache_write_5m": 1.25, "cache_write_1h": 2.0, "cache_read": 0.1, "output": 5.0}
PATH_KEYS = ("file_path", "path", "notebook_path")
_WORKTREE = re.compile(r"^\.claude/worktrees/[^/]+/")


def usage_numbers(usage: dict) -> dict:
    """The five counts from one answer's usage block."""

    def number(value: object) -> int:
        return value if isinstance(value, int) else 0

    split = usage.get("cache_creation")
    split = split if isinstance(split, dict) else {}
    five = number(split.get("ephemeral_5m_input_tokens"))
    hour = number(split.get("ephemeral_1h_input_tokens"))
    total = number(usage.get("cache_creation_input_tokens"))
    # An answer that doesn't say how long its cache writes live: count them as the 5-minute kind.
    five += max(0, total - five - hour)
    return {
        "input": number(usage.get("input_tokens")),
        "cache_write_5m": five,
        "cache_write_1h": hour,
        "cache_read": number(usage.get("cache_read_input_tokens")),
        "output": number(usage.get("output_tokens")),
    }


def tracked_files(repo: Path) -> frozenset[str]:
    """The repository's tracked files, or none when git can't say (then no path is reported)."""
    try:
        proc = subprocess.run(["git", "-C", str(repo), "ls-files", "-z"], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return frozenset()
    return frozenset(filter(None, proc.stdout.split("\0"))) if proc.returncode == 0 else frozenset()


def repo_roots(repo: Path) -> list[str]:
    """The checkout, and the main checkout when `repo` is one of its worktrees."""
    here = repo.resolve().as_posix()
    main = here.split("/.claude/worktrees/")[0]
    return sorted({here, main}, key=len, reverse=True)


def repo_path(given: object, roots: list[str], tracked: frozenset[str]) -> str | None:
    """`given` as a tracked file's repo-relative path, else None. A worktree's
    copy of a file counts as the file."""
    if not isinstance(given, str):
        return None
    for root in roots:
        if given.startswith(root + "/"):
            relative = _WORKTREE.sub("", given[len(root) + 1 :])
            return relative if relative in tracked else None
    return given if given in tracked else None


def transcripts(inputs: Iterable[str]) -> list[Path]:
    found: set[Path] = set()
    for item in inputs:
        path = Path(item).expanduser()
        found.update(path.rglob("*.jsonl") if path.is_dir() else [path])
    return sorted(found)


def meter(files: list[Path], *, roots: list[str], tracked: frozenset[str]) -> dict:
    answers: dict[object, tuple[str, dict]] = {}  # message id -> (who, usage)
    calls: dict[object, tuple[str, str | None]] = {}  # tool call id -> (tool, repo path or None)
    pathless: set[object] = set()  # calls given a path that isn't a tracked file's
    for number, file in enumerate(files):
        subagent_file = "subagents" in file.parts
        with file.open(encoding="utf-8", errors="replace") as fh:
            for line_no, line in enumerate(fh):
                try:
                    row = json.loads(line)
                    message = row["message"]
                    usage = message.get("usage")
                except (ValueError, KeyError, TypeError, AttributeError):
                    continue
                who = "subagent" if subagent_file or row.get("isSidechain") is True else "main"
                if isinstance(usage, dict):
                    key = message.get("id") or (number, line_no)
                    now = usage_numbers(usage)
                    # A streamed answer is written more than once with the same id: the largest counts are its own.
                    before = answers.get(key, (who, dict.fromkeys(FIELDS, 0)))
                    answers[key] = (before[0], {f: max(before[1][f], now[f]) for f in FIELDS})
                content = message.get("content")
                for k, block in enumerate(content if isinstance(content, list) else []):
                    if not isinstance(block, dict) or block.get("type") != "tool_use":
                        continue
                    key = block.get("id") or (number, line_no, k)
                    arguments = block.get("input")
                    given = [arguments[p] for p in PATH_KEYS if p in arguments] if isinstance(arguments, dict) else []
                    path = repo_path(given[0], roots, tracked) if given else None
                    calls[key] = (str(block.get("name")), path)
                    if given and path is None:
                        pathless.add(key)

    def add(rows: Iterable[dict]) -> dict:
        total = {"answers": 0, **dict.fromkeys(FIELDS, 0)}
        for usage in rows:
            total["answers"] += 1
            for f in FIELDS:
                total[f] += usage[f]
        total["weighted"] = round(sum(total[f] * WEIGHTS[f] for f in FIELDS))
        return total

    by_file: dict[str, Counter] = {}
    for tool, path in calls.values():
        if path is not None:
            by_file.setdefault(path, Counter())[tool] += 1
    return {
        "schema": SCHEMA,
        "transcripts": len(files),
        "weights": WEIGHTS,
        "total": add(u for _, u in answers.values()),
        "main": add(u for who, u in answers.values() if who == "main"),
        "subagent": add(u for who, u in answers.values() if who == "subagent"),
        "tools": dict(Counter(tool for tool, _ in calls.values()).most_common()),
        "repo_files": {p: dict(c) for p, c in sorted(by_file.items(), key=lambda kv: (-sum(kv[1].values()), kv[0]))},
        "other_paths": len(pathless),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inputs", nargs="+", help="Transcript files, or folders of them.")
    ap.add_argument("-o", "--out", help="Write the result here (default: print it).")
    args = ap.parse_args(argv)
    files = [f for f in transcripts(args.inputs) if f.is_file()]
    if not files:
        print("no transcript (*.jsonl) found in what was given", file=sys.stderr)
        return 2
    result = meter(files, roots=repo_roots(REPO), tracked=tracked_files(REPO))
    text = json.dumps(result, indent=2) + "\n"
    if args.out:
        Path(args.out).write_text(text)
    else:
        print(text, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
