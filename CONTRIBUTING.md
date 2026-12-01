# Contributing to kaleidophone

Thanks for being here. This project turns a song and your own photos/clips
into a music video, cover art, and a promo pack — see the README for the
pitch and `AGENTS.md` for the ground rules (read that one regardless of
whether you're a person or an agent; it applies to both).

## Get oriented in 10 minutes

1. **[README.md](README.md)** — the pitch, the quick start, real numbers
   from the bundled demo.
2. **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — how a brief becomes a
   video: the pipeline stages and why the render step is split in two.
3. **[docs/decisions/](docs/decisions/)** — the ADRs. Read
   [0001](docs/decisions/0001-version-the-brief-not-the-render.md) and
   [0002](docs/decisions/0002-deterministic-edit-engine.md) first; they
   explain the two choices everything else follows from.
4. **[docs/CREATIVE-GUIDE.md](docs/CREATIVE-GUIDE.md)** — the visual/sonic
   language (stations, effects, the AM/FM structure) in
   `docs/case-studies/love.md` this framework generalizes from.
5. **[docs/CONFIG-SCHEMA.md](docs/CONFIG-SCHEMA.md)** — the brief format, if
   you're about to write or edit one.

## Set up and run something real

```bash
git clone https://github.com/sep-lab/kaleidophone && cd kaleidophone
pip install -e ".[dev]"
```

Needs a system `ffmpeg` on PATH (`brew install ffmpeg` / `apt install
ffmpeg`) — kaleidophone shells out to it rather than depending on a Python video
library; see [ADR-0002](docs/decisions/0002-deterministic-edit-engine.md).

**See the whole pipeline run, no real media required:**

```bash
bash examples/demo/run_demo.sh
```

Generates a synthetic song and synthetic placeholder photos, then runs
`analyze -> compose -> preview -> render -> promo` for real. **Measured**
(24s @ 640x360, 37 cuts, Apple M1 Pro / macOS 15.7 / ffmpeg 7.1): 18.1s end
to end; **inferred** for a CI runner: roughly 30-60s. Note which of those two
is which -- the range is a guess, and this file's own rules say to say so.
This is the fastest way to find out whether a change broke anything that
touches `ffmpeg` -- `pytest` alone never calls it.

**Try it on your own song and photos** (never commit either — see
`AGENTS.md`):

```bash
kaleidophone auto ~/Music/your_song.mp3 ~/Pictures/some_folder -o /tmp/kaleidophone_out --preview-only
open /tmp/kaleidophone_out/preview_contact_sheet.jpg   # sanity-check the edit
kaleidophone run /tmp/kaleidophone_out/generated_brief.yaml -o /tmp/kaleidophone_out   # then render for real
```

## Ways to contribute that we especially want

**1. More effects.** `render/effects.py` is deliberately small, composable
filter-string builders — a new effect is one function plus a registry entry,
not a rewrite. See the module docstring for the linear-vs-graph-filter
split before adding one that uses `split`/named pads.

**2. Better auto-curation.** `assets/curation.py`'s hue/saturation/brightness
scorer is a first pass, honestly described as one in
[ADR-0004](docs/decisions/0004-default-mode-and-auto-curation.md). If you
have a photo library it curates badly, a failing test case built from
synthetic fixtures reproducing the failure mode is extremely welcome.

**3. A case study from your own release.** There are eight in
`docs/case-studies/`, all from one artist's practice. A project by someone
else, written up with the same care taken to scrub identifying details (see
`love.md`'s notes on what was removed and why), would do more to prove this
framework travels than anything else on the roadmap.

**3b. A canvas piece of your own.** Copy `canvas/pieces/template`, find the
rule that generates your film (see `docs/CREATIVE-GUIDE.md`, "Drawn pieces"),
and ship it with a `synthetic.json` twin of your song
(`node tools/synth.mjs --twin`) — never the real song pack. It will build and
render in CI like the others. Reusable parts belong in `canvas/lib/`, with a
test in `canvas/test/`. The shipped pieces are frozen reference
implementations: don't refactor them. CI checks their pages byte for byte and
their frames pixel for pixel ([canvas/README.md](canvas/README.md#frozen-pieces)).

**3c. Frame-program effects.** `src/kaleidophone/frames/effects.py` — numpy,
seeded, stateful effects implement `state_dict()`/`load_state_dict()`. If
ffmpeg's filter language can say it, it belongs in `render/effects.py` instead.

**4. Smarter auto-sectioning.** `timeline/autobrief.py`'s boundary picker
falls back to even slicing when a song hands back too many or too few
candidate boundaries — see its docstring and ROADMAP.md. Keeping the
*strongest* detected boundaries instead of discarding all of them is real,
tractable work.

**5. Adversarial review of the privacy guardrails.** If you can get a real
path, a media file or a real song pack past `check_no_personal_paths.py` /
`check_no_media.sh` / `check_no_real_songpacks.py` / `check_no_lyrics.py` / review, that's a report we want — see
[ADR-0003](docs/decisions/0003-public-framework-private-assets.md) and
[ADR-0007](docs/decisions/0007-three-engines-one-contract.md). The same goes
for [the deny list](#the-deny-list): a spelling of a listed name it misses, or
output that gives a term away, is a security report ([SECURITY.md](SECURITY.md)).

## The deny list

Some names are private without looking private: an unreleased song's title, a
collaborator, a real place a piece was drawn from. No pattern catches them, so
the artist keeps a list of them outside the repository, and two checks read it.

- **CI** (the `deny-list` job) reads it from the `KP_DENY_LIST` repository
  secret on every pull request from this repository and every push to `main`.
  Without the secret it fails: the check fails closed. GitHub gives no secrets
  to a pull request from a fork or from Dependabot, so there it is skipped with
  a notice, and it runs when the change reaches `main`.
- **The pre-push hook** reads it before anything leaves your machine, from
  `~/.kaleidophone-private/deny-list.txt` (or the file `$KP_DENY_LIST_FILE`
  names). Turn it on once per clone with `git config core.hooksPath .githooks`.
  It also refuses a commit whose message has a Claude Code session URL in it,
  and a lyric file (`check_no_lyrics.py`, which needs no list).
  `git push --no-verify` skips it, on purpose; CI still runs.

Both read every commit being pushed (its message, and every path and file it
adds or changes, so a name added and removed again in one push is still
caught) and the whole tree at the tip. They print where, never what:
`file:line` and a hash of the term, keyed by the whole list so it can't be
reversed by hashing guesses (`term #3f9a0c1b2d`). Never the term, the line it
is on, or a path that contains one: this repository and its CI logs are
public. `python3 .github/workflows/scripts/check_deny_list.py --list-hashes`
shows which line of your list a hash stands for, and `--fingerprint` prints the
list's size and fingerprint, so you can check that the secret and your file
agree.

**The list** is one term per line, with `#` comments: the artist site's
format, so one file can serve both. A term matches in any case, and its words
match across any spaces, punctuation, underscores or line breaks between them,
or none (`Some Name`, `some-name`, `SomeName`). `word:` makes a term whole-word
only, as any term of four characters or fewer already is; `case:` makes it a
whole word with its capitals as written, for a name that is also an ordinary
word (this repository's addition to the format); `re:` makes it a Python
regular expression. Text and terms are normalised first: NFKC, Arabic
yeh and kaf folded to Persian, zero-width characters and soft hyphens removed.
A list of fewer than five terms looks truncated, and fails. A word that is
private on the site but public here belongs on the site's list, not this one.

If a check finds something, remove or reword it and amend or rebase the commit
that added it; a commit message counts. Never paste a term into an issue, a
pull request or a commit message to ask about it — that publishes it. You only
need the list if you are the artist: a fork's pull request is checked when it
lands.

## Ground rules for claims

Like its sibling project [Wit](https://github.com/sep-lab/Wit), this repo's
docs make numeric claims (render times, file sizes, detection accuracy).
They must be reproducible:

- State how you measured a number and on what material — `examples/demo/`'s
  synthetic fixtures, or your own (never committed).
- Label **measured** / **cited** / **inferred**, and don't blur them.
- "Should be about" is inferred, not measured.

## Pull requests

`scripts/preflight.sh` runs what CI runs on this machine (`lint`, `tests`, `guard`, `canvas` or
`demo` to run one group).

1. Open an issue first for anything non-trivial.
2. Update the relevant doc in the same PR — undocumented behavior is a bug
   here, same as Wit.
3. If your change touches the render pipeline, run
   `bash examples/demo/run_demo.sh` and mention the result in the PR; `ruff`
   and `pytest` alone don't exercise `ffmpeg`.
4. If you change a number in `docs/`, include the command that produced it.

## Reporting bugs

Include your OS, ffmpeg version (`ffmpeg -version`), and Python version.
Never attach real media to an issue — describe it, or build a minimal
synthetic reproduction using `tests/factories/` or
`examples/demo/generate_fixtures.py`'s pattern.

## Security

Please don't open public issues for security problems — see
[SECURITY.md](SECURITY.md).

## Code of Conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).

## License

Contributions are licensed under [Apache 2.0](LICENSE), matching the
project.
