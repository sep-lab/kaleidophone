"""The lyric-file guard (.github/workflows/scripts/check_no_lyrics.py): CI, the media guard and the
pre-push hook refuse a lyric file by name, and never print a word of it.

Every file here is written at run time into a throwaway repository, with invented words -- no real
lyric, and none committed.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / ".github" / "workflows" / "scripts"
GUARD = SCRIPTS / "check_no_lyrics.py"
sys.path.insert(0, str(SCRIPTS))

import check_no_lyrics as cnl  # noqa: E402

pytestmark = pytest.mark.skipif(shutil.which("git") is None, reason="needs git")

ZERO = "0" * 40
WORDS = "زرمیک پوشلان ترنچه"  # invented, not words of any song
LRC = f"[00:01.00]{WORDS}\n[00:03.50]{WORDS}\n"


@pytest.fixture
def repo(tmp_path):
    env = {k: v for k, v in os.environ.items() if not k.startswith(("KP_", "GITHUB_", "GIT_"))}
    env.update(
        HOME=str(tmp_path),
        GIT_CONFIG_GLOBAL=os.devnull,
        GIT_CONFIG_NOSYSTEM="1",
        GIT_AUTHOR_NAME="Test",
        GIT_AUTHOR_EMAIL="test@example.invalid",
        GIT_COMMITTER_NAME="Test",
        GIT_COMMITTER_EMAIL="test@example.invalid",
        PYTHONDONTWRITEBYTECODE="1",
    )
    path = tmp_path / "repo"
    path.mkdir()

    class Repo:
        def git(self, *args):
            return subprocess.run(["git", *args], cwd=path, env=env, capture_output=True, text=True, check=True).stdout.strip()

        def commit(self, files, message="change"):
            for name, text in files.items():
                f = path / name
                if text is None:
                    f.unlink()
                    continue
                f.parent.mkdir(parents=True, exist_ok=True)
                f.write_text(text, encoding="utf-8")
            self.git("add", "-A", "-f")
            self.git("commit", "-q", "--allow-empty", "-m", message)
            return self.git("rev-parse", "HEAD")

        def run(self, *args, stdin="", **extra):
            return subprocess.run(
                [sys.executable, str(GUARD), *args], cwd=path, env=dict(env, **extra), input=stdin,
                capture_output=True, text=True,
            )

    r = Repo()
    r.path, r.env = path, env
    r.git("init", "-q", "-b", "main")
    r.commit({"README.md": "a clean start\n", "brief.json": json.dumps({"title": "x"})}, "start")
    return r


def silent(result) -> bool:
    return not any(word in result.stdout + result.stderr for word in WORDS.split())


@pytest.mark.parametrize(
    "name",
    ["song.lrc", "a/b/song.TTML", "x.srt", "x.vtt", "x.ass", "lyrics.json", "my-lyrics-v2.json", "Lyrics.JSON",
     "song.lyrics.txt", "song.lyrics.tap.html", "brief.lyrics.yaml", "Lyrics.yml"],
)
def test_a_planted_lyric_file_fails_and_none_of_it_is_printed(repo, name):
    repo.commit({name: LRC})
    r = repo.run()
    assert r.returncode == 1, r.stdout + r.stderr
    assert name in r.stdout and silent(r)


@pytest.mark.parametrize("name", ["lyrics.md", "docs/lyrics-guard.py", "class.json", "srt.txt", "pass.py", "a.assets"])
def test_other_files_pass(repo, name):
    repo.commit({name: "about the format\n"})
    assert repo.run().returncode == 0


def test_a_file_added_and_removed_again_is_still_in_the_push(repo):
    base = repo.git("rev-parse", "HEAD")
    added = repo.commit({"private-words.lrc": LRC})
    head = repo.commit({"private-words.lrc": None}, "take it out again")
    assert repo.run().returncode == 0, "the tree alone is clean"
    for args, stdin in ((("--range", f"{base}..{head}"), ""),
                        (("--pre-push",), f"refs/heads/main {head} refs/heads/main {base}\n"),
                        (("--pre-push",), f"refs/heads/new {head} refs/heads/new {ZERO}\n")):
        r = repo.run(*args, stdin=stdin)
        assert r.returncode == 1 and f"commit {added[:12]}" in r.stdout and silent(r), r.stdout


def test_a_public_ci_log_does_not_even_get_the_name(repo, tmp_path):
    base = repo.git("rev-parse", "HEAD")
    head = repo.commit({"zz-planted.lrc": LRC, "zz-planted-lyrics.json": "{}\n"})
    event = tmp_path / "event.json"
    event.write_text(json.dumps({"before": base, "after": head}), encoding="utf-8")
    r = repo.run("--github", GITHUB_ACTIONS="true", GITHUB_EVENT_NAME="push", GITHUB_EVENT_PATH=str(event))
    assert r.returncode == 1 and "::error::" in r.stdout
    assert "planted" not in r.stdout and "*.lrc" in r.stdout and "*.json" in r.stdout and silent(r)


def test_it_fails_closed_on_a_range_it_cannot_read(repo):
    assert repo.run("--range", "nope..HEAD").returncode == 2


@pytest.mark.skipif(shutil.which("bash") is None, reason="needs bash")
def test_the_media_guard_refuses_one_too(repo):
    repo.commit({"song.lrc": LRC})
    r = subprocess.run(
        ["bash", str(SCRIPTS / "check_no_media.sh")], cwd=repo.path, env=repo.env, capture_output=True, text=True
    )
    assert r.returncode == 1 and "song.lrc" in r.stdout and silent(r)


def test_the_hook_refuses_the_push_without_a_deny_list(repo, tmp_path):
    for rel in (".githooks/pre-push", ".github/workflows/scripts/gitrange.py", f".github/workflows/scripts/{GUARD.name}"):
        dst = repo.path / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, dst)
    repo.commit({"song.lrc": LRC}, "a lyric file")
    remote = tmp_path / "remote.git"
    subprocess.run(["git", "init", "-q", "--bare", str(remote)], check=True, env=repo.env)
    repo.git("remote", "add", "origin", str(remote))
    repo.git("config", "core.hooksPath", ".githooks")
    r = subprocess.run(
        ["git", "push", "-q", "origin", "main"], cwd=repo.path, env=repo.env, capture_output=True, text=True
    )
    assert r.returncode != 0 and "lyric file" in r.stdout + r.stderr and silent(r)


def test_gitignore_names_what_the_guard_refuses_and_nothing_tracked_matches():
    block = (ROOT / ".gitignore").read_text(encoding="utf-8").split("# --- Lyric files")[1].split("\n\n")[0]
    patterns = [line for line in block.splitlines() if line.startswith("*")]
    assert patterns == ["*.lrc", "*.ttml", "*.srt", "*.vtt", "*.ass", "*lyrics*.json", "*lyrics*.txt", "*lyrics*.html",
                        "*lyrics*.yaml", "*lyrics*.yml"]
    assert all(cnl.is_lyric_file("song" + p[1:].replace("*", "")) for p in patterns)
    tracked = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, text=True)
    if tracked.returncode == 0:
        assert [f for f in tracked.stdout.split("\0") if f and cnl.is_lyric_file(f)] == []
