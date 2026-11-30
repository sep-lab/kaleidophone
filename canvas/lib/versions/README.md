# The lib, pinned

Each folder here is the lib as a release had it, byte for byte: `0.4.0/` holds v0.4.0's `core.js` and
`live.js`, and (since AUTUMN LEAF, which shipped built on them) v0.4.0's own `ink.js` and `rig.js`, taken
from the tag with `git show v0.4.0:canvas/lib/<file>`. A folder can gain a file the release had; no file in
it ever changes. A piece that shipped built on the lib sets `"libVersion"` in its `piece.json`, and
`tools/build.mjs` inlines these files instead of `canvas/lib/`, so later lib work can't move the bytes
of a released page. A folder is written once and never edited: fix the lib in `canvas/lib/`.
`canvas/test/contract.test.mjs` holds every file's sha256. See
[canvas/README.md, "The lib pin"](../../README.md#the-lib-pin).
