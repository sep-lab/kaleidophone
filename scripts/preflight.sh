#!/usr/bin/env bash
# CI's checks (.github/workflows/ci.yml), run here before a push. tests/test_front_door.py
# fails when CI gains a check script that this one doesn't run.
#
#   scripts/preflight.sh            every check
#   scripts/preflight.sh lint tests only those groups (lint tests guard canvas demo)
#
# One line per check; the output of a failing one is the last lines of its log, and every log stays
# in $PREFLIGHT_LOGS (default: a new temporary folder). A tool that is missing FAILS the check it is
# needed for -- CI would run it. Only what CI itself can't run here is skipped, and the summary says so.
#
# Not mirrored: the other Python versions, macOS/Linux's other half of the demo, the canvas smoke
# renders and the worker and network-guard checks (a real Chromium; CI does them).
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2

ci=.github/workflows/ci.yml
scripts=.github/workflows/scripts
logs=${PREFLIGHT_LOGS:-$(mktemp -d "${TMPDIR:-/tmp}/preflight.XXXXXX")}
mkdir -p "$logs" || exit 2

COVERAGE_FLOOR=$(sed -n 's/^  COVERAGE_FLOOR: "\([0-9]*\)".*/\1/p' "$ci")
RUFF_VERSION=$(sed -n 's/^  RUFF_VERSION: "\([0-9.]*\)".*/\1/p' "$ci")

# This checkout's source, whatever the venv has installed (a worktree shares the main one's).
python=${PYTHON:-}
if [ -z "$python" ]; then
  main=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
  for candidate in .venv/bin/python "$main/.venv/bin/python"; do
    if [ -x "$candidate" ]; then python=$candidate; break; fi
  done
  python=${python:-python3}
fi
case $python in /*) ;; */*) python=$PWD/$python ;; esac
export PYTHONPATH="$PWD/src${PYTHONPATH:+:$PYTHONPATH}"
# librosa compiles on first use and caches next to itself, which a shared venv may not allow.
export NUMBA_CACHE_DIR=${NUMBA_CACHE_DIR:-$logs/numba}

failed=0
skipped=0

step() { # name, command...
  local name=$1 log started=$SECONDS
  shift
  log="$logs/$name.log"
  if "$@" >"$log" 2>&1; then
    echo "ok    $name ($((SECONDS - started)) s)"
  else
    echo "FAIL  $name ($((SECONDS - started)) s) -- $log"
    tail -n 15 "$log" | cut -c1-200
    failed=$((failed + 1))
  fi
}

skip() { # name, why
  echo "skip  $1 -- $2"
  skipped=$((skipped + 1))
}

lint_ruff() {
  local ruff
  for ruff in "$(command -v ruff)" "$(dirname "$python")/ruff"; do
    [ -x "$ruff" ] && break
  done
  [ -x "$ruff" ] || { echo "ruff is not installed: pip install ruff==$RUFF_VERSION"; return 1; }
  "$ruff" --version | grep -qF "$RUFF_VERSION" || echo "note: CI pins ruff $RUFF_VERSION"
  "$ruff" check .
}

lint_shell() {
  shellcheck "$scripts"/*.sh examples/demo/*.sh .githooks/pre-push scripts/*.sh
}

run_tests() {
  local cov=()
  if "$python" -c 'import pytest_cov' 2>/dev/null; then
    cov=(--cov=src/kaleidophone "--cov-fail-under=$COVERAGE_FLOOR" "--cov-report=")
  else
    echo "pytest-cov is not installed: pip install -e '.[dev]' (CI enforces ${COVERAGE_FLOOR}%)"
    return 1
  fi
  COVERAGE_FILE="$logs/coverage.data" "$python" -m pytest tests/ -q -p no:cacheprovider "${cov[@]}"
}

session_urls() {
  local base
  base=$(git merge-base origin/main HEAD) || return 1
  "$python" "$scripts/check_no_session_urls.py" --range "$base..HEAD"
}

deny_list() {
  local base
  base=$(git merge-base origin/main HEAD) || return 1
  "$python" "$scripts/check_deny_list.py" --range "$base..HEAD"
}

in_canvas() {
  (cd canvas && "$@")
}

demo() {
  # The demo calls `kaleidophone` and `python3`: put this checkout's in front.
  local bin="$logs/bin"
  mkdir -p "$bin"
  printf '#!/bin/sh\nexec "%s" -m kaleidophone.cli "$@"\n' "$python" >"$bin/kaleidophone"
  printf '#!/bin/sh\nexec "%s" "$@"\n' "$python" >"$bin/python3"
  chmod +x "$bin/kaleidophone" "$bin/python3"
  PATH="$bin:$PATH" bash examples/demo/run_demo.sh
}

want() {
  [ ${#groups[@]} -eq 0 ] && return 0
  local g
  for g in "${groups[@]}"; do [ "$g" = "$1" ] && return 0; done
  return 1
}

groups=("$@")
for g in ${groups[@]+"${groups[@]}"}; do
  case $g in lint | tests | guard | canvas | demo) ;; *) echo "preflight: no group '$g' (lint tests guard canvas demo)" >&2; exit 2 ;; esac
done

if want lint; then
  step ruff lint_ruff
  step shellcheck lint_shell
fi

if want tests; then
  step pytest run_tests
fi

if want guard; then
  step check_no_media bash "$scripts/check_no_media.sh"
  step check_repo_size bash "$scripts/check_repo_size.sh"
  for check in "$scripts"/check_*.py; do
    name=$(basename "$check" .py)
    case $name in
      check_deny_list)
        if [ -n "${KP_DENY_LIST:-}${KP_DENY_LIST_FILE:-}" ] || [ -f "$HOME/.config/kaleidophone/deny-list.txt" ]; then
          step "$name" deny_list
        else
          skip "$name" "no deny list on this machine (CI has it)"
        fi
        ;;
      check_no_session_urls) step "$name" session_urls ;;
      # every other check in the folder takes no arguments, so a new one (a lyric guard) runs unasked
      *) step "$name" "$python" "$check" ;;
    esac
  done
fi

if want canvas; then
  if [ -d canvas/node_modules ]; then
    step canvas-npm-test in_canvas npm test
    step canvas-build in_canvas node tools/build.mjs --all # build.mjs --all
    # Without --strict, frames recorded on CI's image are reported, not failed, elsewhere.
    step canvas-golden in_canvas node tools/golden.mjs --check
    grep -o 'no frames compared here.*' "$logs/canvas-golden.log" | sed 's/^/      note: /'
  else
    echo "FAIL  canvas -- canvas/node_modules is missing: (cd canvas && npm ci)"
    failed=$((failed + 1))
  fi
fi

if want demo; then
  step demo demo
fi

echo "preflight: $failed failed, $skipped skipped; logs in $logs"
[ "$failed" -eq 0 ]
