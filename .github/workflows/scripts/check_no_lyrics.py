#!/usr/bin/env python3
"""
Guardrail: no lyric file in the repository, or in the commits being pushed.

WHY
    Lyric text never enters this repository (AGENTS.md; docs/decisions/0003).
    A lyric file is small plain text: the media guard, the size ceiling and
    the song-pack check all pass it, and `git add -A` picks it up from beside
    a brief. .gitignore refuses the same names; this refuses one that
    `git add -f` pushed past it.

WHAT IT CHECKS
    File names only -- nothing is opened, so nothing in one can reach a log:
    *.lrc, *.ttml, *.srt, *.vtt, *.ass and *lyrics*.{json,txt,html,yaml,yml},
    in any case -- the last are the names `kaleidophone lyrics` writes.
    With no arguments, every tracked file. With a range, also every file each
    commit in it adds or changes (a file added and removed again is still
    pushed) and the whole tree at its tip. Tests that need such a file write
    it at run time, with invented words.

WHAT IT PRINTS
    Where one is, never what is in it. In GitHub Actions, whose log is public,
    not even its name (a lyric file is usually named after its song).

USAGE
    check_no_lyrics.py [--range A..B]...
    check_no_lyrics.py --github      CI: the range from the Actions event
    check_no_lyrics.py --pre-push    the hook: git's pre-push lines on stdin

    Exit 0 clean; 1 a lyric file was found; 2 the range could not be read.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
from typing import Dict, List, Optional

import gitrange

# the same names as .gitignore's "Lyric files" block
LYRIC_RE = re.compile(r"(?:\.(lrc|ttml|srt|vtt|ass)|lyrics[^/]*\.(json|txt|html|ya?ml))$", re.IGNORECASE)


def is_lyric_file(path: str) -> bool:
    return LYRIC_RE.search(path) is not None


def names(*args: str) -> List[str]:
    """The paths a git command lists, -z so each is exactly as stored."""
    out = gitrange.git(*args).decode("utf-8", "surrogateescape")
    return [f for f in out.split("\0") if f]


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="Refuse lyric files in the tree and in the commits being pushed")
    ap.add_argument("--range", action="append", default=[], metavar="A..B")
    ap.add_argument("--github", action="store_true", help="read the range from the GitHub Actions event")
    ap.add_argument("--pre-push", action="store_true", help="read git's pre-push lines from stdin")
    args = ap.parse_args(argv)
    gha = os.environ.get("GITHUB_ACTIONS") == "true"
    err = "::error::" if gha else ""

    found: Dict[str, str] = {}  # path -> where it was first seen

    def look(paths: List[str], where: str) -> None:
        for path in paths:
            if is_lyric_file(path):
                found.setdefault(path, where)

    commits: List[str] = []
    try:
        specs: List[gitrange.Spec] = []
        if args.github:
            event, payload = gitrange.github_event()
            specs, notices = gitrange.from_github(event, payload)
            for n in notices:
                print(f"::notice::{n}" if gha else f"note: {n}")
        if args.pre_push:
            specs += gitrange.pre_push(sys.stdin.read().splitlines())[0]
        specs += [gitrange.parse_range(r) for r in args.range]
        if not args.pre_push:
            look(names("ls-files", "-z"), "tracked")
        commits = list(dict.fromkeys(c for spec in specs for c in gitrange.commits(spec)))
        for c in commits:
            look(
                names("diff-tree", "-r", "-z", "--root", "-m", "--no-commit-id", "--name-only",
                      "--no-renames", "--diff-filter=AMT", c),
                f"commit {c[:12]}",
            )
        for tip in dict.fromkeys(gitrange.tip(spec) for spec in specs):
            look(names("ls-tree", "-r", "-z", "--name-only", f"{tip}^{{commit}}"), "the pushed tree")
    except gitrange.RangeError as e:
        print(f"{err}check_no_lyrics: {e}. Failing closed.")
        return 2

    if found:
        for path, where in found.items():
            kind = path.rsplit(".", 1)[-1].lower()
            what = f"a *.{kind} lyric file" if gha else path
            print(f"{err}refused ({where}): {what}")
        print(
            "\n  Lyric text never enters this repository. Keep it in a private/ folder, take\n"
            "  the file out of every commit being pushed (git rm --cached, then amend or\n"
            "  rebase), and push again. Run this script locally to see the names CI hides.\n"
            "  A test that needs a lyric file writes one at run time, with invented words."
        )
        return 1
    print(f"lyric files: none ({len(commits)} commit(s) read)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
