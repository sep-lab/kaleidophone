"""
docs/TECHNIQUES.md, as an index a person or an agent can ask.

The file is one long page; reading all of it to find one entry costs more than
the entry is worth. `docs/techniques.json` is generated from it -- number,
title, kinds, where it came from, where it lives, and the lines it occupies --
and `kaleidophone techniques` answers from that:

    kaleidophone techniques              the kinds, and the numbers in each
    kaleidophone techniques --kind loops the titles of one kind
    kaleidophone techniques 47 49        those entries, in full

Regenerate after editing the page (a test holds the two together):

    python -m kaleidophone.techniques --write
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

PAGE = Path("docs") / "TECHNIQUES.md"
INDEX = Path("docs") / "techniques.json"

_ENTRY = re.compile(r"^#{3} (\d+)\. (.+?)\s*$")
_HEADING = re.compile(r"^#{1,3} ")
_ROW = re.compile(r"^\| ([^|]+?) \| (\[\d+\].*?) \|\s*$")
_NUMBER = re.compile(r"\[(\d+)\]\(#")


def slug(kind: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", kind.lower()).strip("-")


def build_index(text: str) -> dict:
    """The page as data. Lines are 1-based and inclusive, so an entry can be
    read straight out of the page (`Read` with offset and limit)."""
    lines = text.splitlines()
    kinds: dict[str, list[int]] = {}
    for line in lines:
        row = _ROW.match(line)
        if row:
            kinds[row.group(1)] = [int(n) for n in _NUMBER.findall(row.group(2))]

    entries = []
    for i, line in enumerate(lines):
        head = _ENTRY.match(line)
        if not head:
            continue
        end = i + 1
        while end < len(lines) and not _HEADING.match(lines[end]):
            end += 1
        while end > i + 1 and lines[end - 1].strip() in ("", "---"):
            end -= 1
        number = int(head.group(1))
        source, where = _from_where(lines[i + 1 : end])
        entries.append(
            {
                "n": number,
                "title": head.group(2),
                "kinds": [slug(k) for k, numbers in kinds.items() if number in numbers],
                "from": source,
                "where": where,
                "lines": [i + 1, end],
            }
        )
    return {
        "source": PAGE.as_posix(),
        "kinds": {slug(k): {"name": k, "numbers": v} for k, v in kinds.items()},
        "techniques": sorted(entries, key=lambda e: e["n"]),
    }


def _from_where(body: list[str]) -> tuple[str, str]:
    """The `*From:* ... *Where:* ...` paragraph an entry opens with."""
    paragraph = []
    for line in body:
        if not line.strip():
            break
        paragraph.append(line.strip())
        if re.search(r"\*Where:\*.*\.$", " ".join(paragraph)):
            break
    joined = " ".join(paragraph)
    match = re.match(r"\*From:\*\s*(.*?)\s*\*Where:\*\s*(.*)", joined)
    if not match:
        return "", ""
    return match.group(1).rstrip("."), match.group(2).rstrip(".")


def render_index(text: str) -> str:
    """docs/techniques.json, one technique per line so a diff names it."""
    data = build_index(text)
    kinds = ",\n".join(f"    {json.dumps(k)}: {json.dumps(v)}" for k, v in data["kinds"].items())
    entries = ",\n".join(f"    {json.dumps(e, ensure_ascii=False)}" for e in data["techniques"])
    return (
        f'{{\n  "source": {json.dumps(data["source"])},\n  "kinds": {{\n{kinds}\n  }},\n'
        f'  "techniques": [\n{entries}\n  ]\n}}\n'
    )


def find_root(start: Path | None = None) -> Path:
    """The checkout holding the page: above `start` (default: here), else the
    one this package was installed from in editable mode. The docs are not in
    the wheel."""
    here = (start or Path.cwd()).resolve()
    for candidate in (here, *here.parents, Path(__file__).resolve().parents[2]):
        if (candidate / PAGE).is_file() and (candidate / INDEX).is_file():
            return candidate
    raise ValueError(
        f"{INDEX.as_posix()} is not here: `kaleidophone techniques` reads a kaleidophone checkout's docs. "
        "Run it from inside one."
    )


def load(root: Path) -> dict:
    return json.loads((root / INDEX).read_text(encoding="utf-8"))


def entry_text(root: Path, entry: dict) -> str:
    lines = (root / PAGE).read_text(encoding="utf-8").splitlines()
    first, last = entry["lines"]
    return "\n".join(lines[first - 1 : last])


def select(index: dict, numbers: list[int], kind: str | None) -> list[dict]:
    """The entries asked for; a number or a kind that isn't there is an error."""
    entries = {e["n"]: e for e in index["techniques"]}
    wanted = list(numbers)
    if kind is not None:
        key = slug(kind)
        matches = [k for k in index["kinds"] if k == key] or [k for k in index["kinds"] if key and key in k]
        if len(matches) != 1:
            raise ValueError(f"no kind {kind!r}; the kinds are: {', '.join(index['kinds'])}")
        in_kind = index["kinds"][matches[0]]["numbers"]
        wanted = [n for n in numbers if n in in_kind] if numbers else in_kind
    unknown = [n for n in wanted if n not in entries]
    if unknown:
        raise ValueError(f"no technique {', '.join(map(str, unknown))}; they run 1-{max(entries)}")
    return [entries[n] for n in wanted]


def kinds_table(index: dict) -> str:
    lines = [f"{k}: {' '.join(map(str, v['numbers']))}" for k, v in index["kinds"].items()]
    return "\n".join([*lines, "`techniques --kind K` for titles, `techniques N ...` for the entries."])


def titles(index: dict, entries: list[dict]) -> str:
    first = {e["n"]: e["lines"][0] for e in index["techniques"]}
    return "\n".join(f"{e['n']}. {e['title']}  ({index['source']}:{first[e['n']]})" for e in entries)


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if args != ["--write"]:
        print("usage: python -m kaleidophone.techniques --write", file=sys.stderr)
        return 2
    root = Path(__file__).resolve().parents[2]
    (root / INDEX).write_text(render_index((root / PAGE).read_text(encoding="utf-8")), encoding="utf-8")
    print(f"wrote {INDEX.as_posix()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
