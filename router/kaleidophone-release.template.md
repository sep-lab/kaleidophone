---
name: "kaleidophone-release"
description: "Use when the user wants a music video, reel, covers or a release kit for a song, or the kaleidophone repo updated and pushed."
---

# kaleidophone $version: router

The repo (github.com/sep-lab/kaleidophone) is the manual: read it, not memory.

1. The user's local clone of this repo, where git and `gh` work (a linked Mac: its MacOS-MCP Shell): `git pull --ff-only`. Releases: one folder per song, work files in its `_work/`.
2. `kaleidophone status <release dir>`; `pack-info <pack>` instead of opening a pack.
3. `AGENTS.md`, then one `skills/kaleidophone-*/SKILL.md` for the stage; `kaleidophone techniques [--kind K] [N]` ($techniques so far) before inventing.

Contract: `envelope` → silent deterministic render → `deliver` (muxes, measures) → `master-check` for a new master. Add `--json`.

9:16 safe frame: x $x0-$x1, y $y0-$y1.

Never in the repo or public: real media, song packs, lyrics, collaborators' names, private paths. WAVs stay on the user's machine. No posting.

Before shipping: lean review (sync, art, engineering). Before a push: `scripts/preflight.sh`; push from that clone, draft PR.

After: update the Project's release doc; say where each file landed.
