"""
Tapping the lines in: one local page, one key.

`page()` writes a self-contained HTML file beside the lyrics: the song at 0.75x,
the line to sing next, and the space bar. Press it as the line starts; hold it
and let go where the line ends if the end matters. The page makes no request and
keeps nothing: it saves a small file of line numbers and times -- no words --
which `read_taps()` reads back.

The page itself holds the words, so it is written under a refused name.
"""

from __future__ import annotations

import html
import json
import math
from pathlib import Path

from kaleidophone.lyrics import model

TAPS_FORMAT = "taps/1"
_HELD = 0.4  # seconds: a key held longer than this marks the end of the line too

_PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy"
 content="default-src 'none'; media-src file: 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>tap the lines</title>
<style>
 body{margin:0;background:#111015;color:#eee;font:16px system-ui,sans-serif;text-align:center}
 main{max-width:720px;margin:0 auto;padding:24px}
 .line{font-size:34px;line-height:1.8;min-height:64px;unicode-bidi:plaintext}
 #prev,#after{opacity:.35;font-size:22px}
 audio{width:100%;margin:16px 0}
 button,select{font:inherit;padding:8px 14px;margin:4px;background:#26242c;color:#eee;border:1px solid #444;border-radius:6px}
 kbd{border:1px solid #666;border-radius:4px;padding:1px 6px}
</style></head><body><main>
<p>Press <kbd>Space</kbd> as each line starts (hold it and let go to mark the end).
<kbd>Backspace</kbd> undoes one. <kbd>P</kbd> plays or pauses.</p>
<audio id="song" controls preload="auto" src="__AUDIO__"></audio>
<div><label>speed <select id="rate"><option>0.5</option><option selected>0.75</option><option>1</option></select></label>
<button id="play">play / pause</button><button id="undo">undo</button><button id="save">save taps</button></div>
<p id="count"></p>
<div class="line" id="prev"></div><div class="line" id="next"></div><div class="line" id="after"></div>
<p>When every line is tapped, save, then run<br><code>kaleidophone lyrics tap __NAME__ --taps __TAPS__</code></p>
</main><script>
"use strict";
const LINES = __LINES__, META = __META__, HELD = __HELD__;
const song = document.getElementById("song"), rate = document.getElementById("rate");
let taps = [], down = null;
function setRate() { song.preservesPitch = true; song.playbackRate = Number(rate.value); }
rate.onchange = setRate; song.onplay = setRate; setRate();
function show() {
  const n = taps.length;
  for (const [id, i] of [["prev", n - 1], ["next", n], ["after", n + 1]]) {
    const el = document.getElementById(id), line = LINES[i];
    el.textContent = line ? line.text : "";
    el.dir = line ? line.dir : "ltr";
  }
  document.getElementById("count").textContent =
    n < LINES.length ? "line " + (n + 1) + " of " + LINES.length : "all " + LINES.length + " lines tapped";
}
function play() { if (song.paused) song.play(); else song.pause(); }
function undo() {
  const last = taps.pop();
  if (last) song.currentTime = Math.max(0, last.t - 2);
  down = null; show();
}
function save() {
  const out = Object.assign({}, META, { rate: Number(rate.value), taps: taps });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
  a.download = "__TAPS__"; document.body.appendChild(a); a.click(); a.remove();
}
// capture, so the audio element's own controls never also act on a key
document.addEventListener("keydown", e => {
  if (["Space", "Backspace", "KeyP"].includes(e.code)) e.stopPropagation();
  if (e.code === "Space") {
    e.preventDefault();
    if (e.repeat || down || song.paused || taps.length >= LINES.length) return;
    down = { line: taps.length + 1, t: Math.round(song.currentTime * 1000) / 1000, release: null, at: performance.now() };
    taps.push(down); show();
  } else if (e.code === "Backspace") { e.preventDefault(); undo(); }
  else if (e.code === "KeyP") { e.preventDefault(); play(); }
}, true);
document.addEventListener("keyup", e => {
  if (e.code !== "Space") return;
  e.preventDefault();
  if (down && (performance.now() - down.at) / 1000 >= HELD) down.release = Math.round(song.currentTime * 1000) / 1000;
  if (down) delete down.at;
  down = null;
}, true);
for (const [id, fn] of [["play", play], ["undo", undo], ["save", save]]) {
  const b = document.getElementById(id);
  b.onclick = () => { b.blur(); fn(); };
}
rate.addEventListener("change", () => rate.blur());
show();
</script></body></html>
"""


def _js(value: object) -> str:
    """JSON that cannot end the script element it sits in."""
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace(
        "\u2029", "\\u2029")


def taps_name(lyrics_path: str | Path) -> str:
    return f"{model.stem_of(lyrics_path).name}.taps.json"


def page(doc: dict, lyrics_path: str | Path, audio: str | Path, out: str | Path | None = None) -> Path:
    out = model.require_private_name(out or f"{model.stem_of(lyrics_path)}.tap.html")
    lines = [{"text": line["display"], "dir": line["dir"]} for line in doc["lines"]]
    meta = {"kaleidophone": TAPS_FORMAT, "lines": len(lines),
            "master_sha256": (doc.get("master") or {}).get("sha256")}
    filled = (
        _PAGE.replace("__AUDIO__", html.escape(Path(audio).resolve().as_uri(), quote=True))
        .replace("__NAME__", html.escape(Path(lyrics_path).name))
        .replace("__TAPS__", html.escape(taps_name(lyrics_path), quote=True))
        .replace("__HELD__", repr(_HELD))
        .replace("__META__", _js(meta))
        .replace("__LINES__", _js(lines))  # last: the words are never searched for a placeholder
    )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(filled, encoding="utf-8")
    return out


def read_taps(path: str | Path) -> dict:
    """The tap pass in a file the page saved."""
    wrong = model.LyricsError(f"{path}: not a {TAPS_FORMAT} file saved by the tap page")
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if data["kaleidophone"] != TAPS_FORMAT:
            raise wrong
        taps = [
            {"line": int(t["line"]), "t": float(t["t"]),
             "release": None if t.get("release") is None else float(t["release"])}
            for t in data["taps"]
        ]
    except (json.JSONDecodeError, UnicodeDecodeError, KeyError, TypeError, ValueError):
        raise wrong from None
    if not all(t["line"] >= 1 and math.isfinite(t["t"]) and t["t"] >= 0 for t in taps):
        raise wrong
    if not taps:
        raise model.LyricsError(f"{path}: no taps in it")
    return {"kind": "tap", "rate": data.get("rate"), "master_sha256": data.get("master_sha256"),
            "lines": data.get("lines"), "taps": taps}


def apply(doc: dict, tap_pass: dict) -> dict:
    """Keep the pass, and give each tapped line its tapped times until `snap` improves them."""
    count = len(doc["lines"])
    if tap_pass.get("lines") not in (None, count):
        raise model.LyricsError(
            f"the taps were made on {tap_pass['lines']} lines and the file now has {count}: tap again"
        )
    beyond = [t["line"] for t in tap_pass["taps"] if t["line"] > count]
    if beyond:
        raise model.LyricsError(f"tap for line {beyond[0]}, and the file has {count} lines")
    master = (doc.get("master") or {}).get("sha256")
    if master and tap_pass.get("master_sha256") not in (None, master):
        raise model.LyricsError("these taps were made on a different master: tap again, or use `snap --offset`")
    doc["passes"].append({k: tap_pass[k] for k in ("kind", "rate", "master_sha256", "taps")})
    taps = {t["line"]: t for t in tap_pass["taps"]}
    for n, tap in sorted(taps.items()):
        line = doc["lines"][n - 1]
        following = [t["t"] for m, t in taps.items() if m > n]
        limit = min(following) - 0.02 if following else tap["t"] + 4.0
        release = tap["release"]
        end = min(release, limit) if release is not None else limit
        line.update(start=round(tap["t"], 3), end=round(max(end, tap["t"] + 0.2), 3), source="tap", clear=None)
    return {"tapped": len(taps), "untapped": [n for n in range(1, count + 1) if n not in taps]}
