"""
skills/ and commands/, checked against the code they tell an agent to run.

A skill is followed literally: a flag that was renamed, or a file that moved,
is a failed command or a wasted search in someone's release. This reads every
`kaleidophone <verb> ...` and `node tools/<tool>.mjs ...` they write, holds
each flag to that verb or tool, and each named repository file to the tree.
"""

from __future__ import annotations

import argparse
import re
from functools import cache

import pytest

from kaleidophone.cli import _build_parser
from tests.repo_files import ROOT, tracked, tracked_dirs

DOCS = sorted([*(ROOT / "skills").glob("*/SKILL.md"), *(ROOT / "commands").glob("*.md")])
IDS = [p.parent.name if p.name == "SKILL.md" else p.stem for p in DOCS]

_FENCE = re.compile(r"^```[^\n]*\n(.*?)^```", re.S | re.M)
_SPAN = re.compile(r"`([^`]+)`", re.S)
_FLAG = re.compile(r"(?<![\w-])--[a-z][a-z0-9-]*")


def commands_in(text: str) -> list[str]:
    """Each command the text writes: a line of a code block (with its
    continuations), split at `&&`, `|` and `;`, or an inline code span."""
    found = []
    for block in _FENCE.findall(text):
        joined = re.sub(r"\\\n\s*", " ", block)
        found += [part for line in joined.splitlines() for part in re.split(r"&&|\||;", line.split(" #")[0])]
    prose = _FENCE.sub("", text)
    found += [" ".join(span.split()) for span in _SPAN.findall(prose)]
    return found


@cache
def verbs() -> dict[str, set[str]]:
    sub = next(a for a in _build_parser()._actions if isinstance(a, argparse._SubParsersAction))
    return {name: {s for a in p._actions for s in a.option_strings} for name, p in sub.choices.items()}


@cache
def tool_flags(name: str) -> set[str] | None:
    path = ROOT / "canvas" / "tools" / name
    if not path.is_file():
        return None
    text = path.read_text(encoding="utf-8")
    spec = re.findall(r"^ {4}'?([a-z][a-z0-9-]*)'?: \{ type:", text, re.M)
    literal = _FLAG.findall(text)
    return {f"--{f}" for f in spec} | set(literal) | {"--help"}


def wrong_flags(command: str) -> list[str]:
    python = re.search(r"(?<![\w/.-])kaleidophone ([a-z][a-z-]*)(.*)", command)
    if python and python.group(1) in verbs():
        verb, rest = python.groups()
        return [f"kaleidophone {verb} has no {f}" for f in _FLAG.findall(rest) if f not in verbs()[verb]]
    node = re.search(r"tools/([a-z]+\.mjs)(.*)", command)
    if node:
        name, rest = node.groups()
        known = tool_flags(name)
        if known is None:
            return [f"canvas/tools/{name} does not exist"]
        return [f"{name} has no {f}" for f in _FLAG.findall(rest) if f not in known]
    return []


@pytest.mark.parametrize("path", DOCS, ids=IDS)
def test_every_flag_a_skill_or_command_passes_exists(path):
    wrong = sorted({w for command in commands_in(path.read_text(encoding="utf-8")) for w in wrong_flags(command)})
    assert not wrong, f"{path.relative_to(ROOT)}: " + "; ".join(wrong)


_PATH = re.compile(r"(?<![\w/<.-])(?:src/kaleidophone|docs|canvas|skills|commands|tests|examples|router|scripts)/[\w./<>*{}-]*")


def missing_paths(text: str) -> list[str]:
    """Repository paths written from the root, in code or links, that aren't
    tracked. Placeholders (`<id>`, `*`, `{a,b}`) and outputs are not paths."""
    found = set()
    for span in _SPAN.findall(_FENCE.sub("", text)):
        for match in _PATH.finditer(span):
            path = match.group(0).rstrip(".").rstrip("/")
            if re.search(r"[<>*{}]", path) or "/_" in path or "/out" in path or "/dist" in path:
                continue
            if path not in tracked() and path not in tracked_dirs():
                found.add(path)
    return sorted(found)


@pytest.mark.parametrize("path", DOCS, ids=IDS)
def test_every_repository_path_a_skill_or_command_names_exists(path):
    missing = missing_paths(path.read_text(encoding="utf-8"))
    assert not missing, f"{path.relative_to(ROOT)} names files that are not in the repository: {missing}"


def test_the_checks_catch_what_they_are_for():
    assert wrong_flags("kaleidophone deliver sheet.yaml --dry-rn") == ["kaleidophone deliver has no --dry-rn"]
    assert wrong_flags("node tools/still.mjs x --song p.json --sheeet") == ["still.mjs has no --sheeet"]
    assert wrong_flags("node tools/nope.mjs x") == ["canvas/tools/nope.mjs does not exist"]
    assert wrong_flags("node tools/still.mjs x --song p.json --cover all") == []
    assert missing_paths("see `docs/NO-SUCH.md` and `canvas/pieces/<id>/x`") == ["docs/NO-SUCH.md"]
    assert commands_in("```\na --x \\\n  --y && b\n```\n`c --z`") == ["a --x  --y ", " b", "c --z"]
    assert len(tool_flags("render.mjs")) > 10 and "--cover" in tool_flags("still.mjs")


def test_every_tracked_skill_is_read():
    assert len(DOCS) == sum(
        1 for f in tracked() if (f.startswith("skills/") and f.endswith("SKILL.md")) or re.fullmatch(r"commands/[^/]+\.md", f)
    )
