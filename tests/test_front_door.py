"""
The front door an agent comes through: the synced router skill, the stage
skills on demand, and the preflight script's agreement with CI.
"""

from __future__ import annotations

import importlib.util
import os
import re

import pytest

from kaleidophone import __version__
from tests.repo_files import ROOT, tracked

_spec = importlib.util.spec_from_file_location("router_build", ROOT / "router" / "build.py")
router = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(router)

SKILL = (ROOT / "router" / "SKILL.md").read_text(encoding="utf-8")


def test_the_router_is_the_one_the_template_generates():
    assert SKILL == router.render(), "router/SKILL.md is stale: run `python3 router/build.py`"


def test_the_router_stays_small():
    assert len(SKILL.encode("utf-8")) <= router.LIMIT


def test_the_router_states_the_facts_the_code_holds():
    page = (ROOT / "docs" / "TECHNIQUES.md").read_text(encoding="utf-8")
    count = len(re.findall(r"^### \d+\. ", page, re.M))
    assert f"# kaleidophone {__version__}:" in SKILL
    assert f"({count} so far)" in SKILL
    # The frame as live.js documents it; a change there must come through here.
    assert "9:16 safe frame: x 65-940, y 269-1248." in SKILL
    assert router.safe_frame() == {"x0": 65, "x1": 940, "y0": 269, "y1": 1248}
    live = (ROOT / "canvas" / "lib" / "live.js").read_text(encoding="utf-8")
    assert "W - most('right'), y1: H - most('bottom')" in live


def test_the_router_names_real_verbs_and_real_files():
    from kaleidophone import cli

    verbs = cli._build_parser()._subparsers._group_actions[0].choices
    for verb in ("status", "pack-info", "techniques", "envelope", "deliver", "master-check"):
        assert verb in SKILL and verb in verbs
    assert (ROOT / "scripts" / "preflight.sh").is_file() and "scripts/preflight.sh" in SKILL


def test_the_stage_skills_link_points_at_the_skills():
    """`.claude/skills -> ../skills` loads a stage skill only when it is
    wanted. The link is added by the owner (the agent sandbox protects
    `.claude/skills`), so a checkout without it is not a failure."""
    if ".claude/skills" not in tracked():
        pytest.skip(".claude/skills is not tracked yet")
    assert os.readlink(ROOT / ".claude" / "skills") == "../skills"


def test_preflight_runs_every_check_ci_runs():
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    preflight = (ROOT / "scripts" / "preflight.sh").read_text(encoding="utf-8")
    scripts = set(re.findall(r"\.github/workflows/scripts/(\w+\.(?:py|sh))", ci))
    # Every check_*.py in the folder runs by glob; anything else must be named.
    assert 'for check in "$scripts"/check_*.py; do' in preflight
    missing = sorted(s for s in scripts if s not in preflight and not (s.startswith("check_") and s.endswith(".py")))
    assert not missing, f"CI runs {missing}; scripts/preflight.sh doesn't"
    for command in ("ruff", "shellcheck", "pytest", "npm test", "build.mjs --all", "golden.mjs --check", "run_demo.sh"):
        assert command in ci and command in preflight, command
    floor = re.search(r'COVERAGE_FLOOR: "(\d+)"', ci).group(1)
    assert "COVERAGE_FLOOR" in preflight and f'"{floor}"' not in preflight, "read the floor from ci.yml, don't copy it"
