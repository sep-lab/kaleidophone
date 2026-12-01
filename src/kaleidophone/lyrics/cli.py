"""
`kaleidophone lyrics check | tap | snap | propose | cards | proof`.

Nothing printed here is ever a word of a lyric: lines and words are numbers.
See docs/LYRICS.md.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from kaleidophone import agent
from kaleidophone.lyrics import cards, check, model, proof, tap, timing

EXIT_PROBLEMS = 3


def add_parser(sub: argparse._SubParsersAction) -> None:
    parent = sub.add_parser("lyrics", help="Time lyric lines to the song and put them on screen.")
    verbs = parent.add_subparsers(dest="lyrics_verb", required=True, metavar="check|tap|snap|propose|cards|proof")

    def verb(name: str, func, text: str) -> argparse.ArgumentParser:
        p = verbs.add_parser(name, help=text, description=text)
        p.add_argument("--json", dest="agent", action="store_true",
                       help="One JSON line (1000 characters at most); the rest goes to a log file.")
        p.set_defaults(func=func)
        return p

    def voice_args(p: argparse.ArgumentParser) -> None:
        p.add_argument("--pack", help="a song pack with a vocal stem (`kaleidophone envelope --stem vocals=...`)")
        p.add_argument("--stem", help="which of the pack's stems is the voice")
        p.add_argument("--master", help="with --instrumental: the voice is the difference of the two")
        p.add_argument("--instrumental")

    def look_args(p: argparse.ArgumentParser) -> None:
        d = cards.Look()
        p.add_argument("--brief", help="the brief the cards are for: its resolution and window are used")
        p.add_argument("--window", type=float, nargs=2, metavar=("A", "B"), help="the part of the song rendered")
        p.add_argument("--size", type=float, default=d.size, help="text size, of the frame height")
        p.add_argument("--y", type=float, default=d.y, help="the text's centre, of the frame height")
        p.add_argument("--color", default=d.color)
        p.add_argument("--lead", type=float, default=d.lead, help="seconds a line shows before it is sung")
        p.add_argument("--tail", type=float, default=d.tail, help="seconds it stays after it ends")
        p.add_argument("--fade", type=float, default=d.fade)

    p = verb("check", _check, "Lint a lyrics file, or make one from a text file of one sung line per line.")
    p.add_argument("source", help="a lyrics/1 file, or the text file to start one from")
    p.add_argument("-o", "--out", help="the lyrics file to make (default: <name>.lyrics.json beside the text)")
    p.add_argument("--audio", help="the master the times are on")
    p.add_argument("--language", default="fa")
    p.add_argument("--synthetic", action="store_true", help="the words are invented test words")
    p.add_argument("--video", help="a render without the cards: measure the text's contrast against it")
    p.add_argument("--force", action="store_true", help="write over an existing lyrics file and its times")
    look_args(p)

    p = verb("tap", _tap, "Write the tapping page, or read back the taps it saved.")
    p.add_argument("lyrics")
    p.add_argument("--audio", help="the master to tap along to (writes the page)")
    p.add_argument("-o", "--out", help="the page (default: <name>.tap.html beside the lyrics)")
    p.add_argument("--taps", help="the file the page saved")

    p = verb("snap", _snap, "Move each tapped line to the voice's nearest clear onset.")
    p.add_argument("lyrics")
    voice_args(p)
    p.add_argument("--offset", type=float, default=0.0,
                   help="with a new master: seconds it starts later than the old one (the times move with it)")
    p.add_argument("--accept-new-master", action="store_true",
                   help="--master is a new bounce: record it, and move the times by --offset")
    p.add_argument("--force", action="store_true", help="also move lines whose times were set by hand")

    p = verb("propose", _propose, "A first guess at the line times from the voice alone, with no taps.")
    p.add_argument("lyrics")
    voice_args(p)
    p.add_argument("--force", action="store_true", help="write over tapped or hand-set times")

    p = verb("cards", _cards, "Put the timed lines into a brief as fading overlay cards.")
    p.add_argument("lyrics")
    p.add_argument("-o", "--out", help="default: <brief>.lyrics.yaml, or <name>.cards.yaml with no brief")
    look_args(p)

    p = verb("proof", _proof, "Draw the timing lanes, and with --animatic a small preview video.")
    p.add_argument("lyrics")
    voice_args(p)
    p.add_argument("-o", "--out", help="the timing image (default: <name>.timing.png)")
    p.add_argument("--animatic", action="store_true", help="also write <name>.animatic.mp4 (it shows the words)")
    p.add_argument("--audio", help="the animatic's sound")
    p.add_argument("--backdrop", help="a silent render to put the animatic's cards on")
    look_args(p)


def _say(message: str, **facts: object) -> None:
    print(message)
    agent.note(**facts)


def _numbers(lines: list[int]) -> str:
    shown = ", ".join(str(n) for n in lines[:20])
    return shown + (f" and {len(lines) - 20} more" if len(lines) > 20 else "")


def _voice(args: argparse.Namespace, *, required: bool = True) -> timing.Voice | None:
    if args.pack:
        try:
            pack = json.loads(Path(args.pack).read_text(encoding="utf-8"))
            return timing.from_pack(pack, args.stem)
        except (json.JSONDecodeError, KeyError):
            raise ValueError(f"{args.pack} is not a song pack") from None
    if args.master and args.instrumental:
        return timing.from_audio(args.master, args.instrumental)
    if required or args.master or args.instrumental:
        raise ValueError("give the voice: --pack with a vocal stem, or both --master and --instrumental")
    return None


def _same_master(doc: dict, args: argparse.Namespace, voice: timing.Voice) -> None:
    """Times belong to one master; another has to be said out loud, and its offset is
    applied once, when it is recorded."""
    master = doc.get("master")
    accept = getattr(args, "accept_new_master", False)
    offset = getattr(args, "offset", 0.0)
    new = bool(args.master and master and master["sha256"] != model.sha256_file(args.master))
    if accept and not args.master:
        raise ValueError("--accept-new-master needs --master, so the new one is recorded")
    if offset and not (new and accept):
        raise ValueError(
            "--offset moves the times onto a new master, once: give it with --accept-new-master and a "
            "--master these lyrics are not already timed to"
        )
    if new:
        if not accept:
            raise ValueError(
                "--master is not the file these lyrics are timed to. If it is a new bounce, run "
                "`kaleidophone master-check`, then snap again with --accept-new-master (and --offset)."
            )
        model.set_master(doc, args.master)
        timing.move(doc, offset, doc["master"]["sha256"])
    elif args.master and not master:
        model.set_master(doc, args.master)
    elif not args.master and master and master.get("dur") and abs(master["dur"] - voice.dur) > 0.5:
        raise ValueError(
            f"the voice is {voice.dur:.2f}s long and the lyrics' master {master['dur']:.2f}s: another master? "
            f"Give it with --master and --accept-new-master."
        )


def _look(args: argparse.Namespace) -> tuple[cards.Look, tuple[float, float] | None, dict | None]:
    brief, resolution, window = None, (1080, 1920), tuple(args.window) if args.window else None
    if args.brief:
        from kaleidophone.timeline.schema import CreativeBrief

        brief = cards.read_brief(args.brief)
        output = CreativeBrief.model_validate(brief).output
        resolution, window = output.resolution, window or output.window
    look = cards.Look(resolution=tuple(resolution), lead=args.lead, tail=args.tail, fade=args.fade,
                      size=args.size, min_size=min(args.size, cards.Look().min_size), y=args.y, color=args.color)
    if len(look.color) != 7 or look.color[0] != "#" or any(c not in "0123456789abcdefABCDEF" for c in look.color[1:]):
        raise ValueError("--color must be a 6-digit hex colour like '#eeeeea'")
    return look, window, brief


def _report(findings: list[check.Finding]) -> int:
    for finding in findings:
        print(finding)
    problems = [f for f in findings if f.level == "problem"]
    warnings = len(findings) - len(problems)
    _say(f"{len(problems)} problem(s), {warnings} warning(s)", problems=len(problems))
    agent.warn(*[str(f) for f in findings[:8]])
    return EXIT_PROBLEMS if problems else 0


def _check(args: argparse.Namespace) -> int:
    source = Path(args.source)
    look, window, _ = _look(args)
    if source.suffix.lower() == ".json":
        doc = model.load(source)
        path = source
    else:
        stem = source.stem if "lyrics" in source.stem.lower() else f"{source.stem}.lyrics"
        path = Path(args.out) if args.out else source.with_name(f"{stem}.json")
        model.require_private_name(path)
        if path.exists() and not args.force:
            raise ValueError(f"{path} exists and may hold times: --force writes a new, untimed one over it")
        if not model.PRIVATE_NAME.search(source.name):
            print(f"warning: git does not refuse a file named {source.name!r}: rename it *.lyrics.txt")
            agent.warn("the text file's name is not one git refuses: rename it *.lyrics.txt")
        try:
            text = source.read_text(encoding="utf-8-sig")
        except UnicodeDecodeError:
            raise ValueError(f"{source} is not UTF-8 text") from None
        doc = model.from_text(text, language=args.language, synthetic=args.synthetic)
        if args.audio:
            model.set_master(doc, args.audio)
        model.save(doc, path)
        _say(f"wrote {path}: {len(doc['lines'])} lines, {sum(len(li['words']) for li in doc['lines'])} words",
             lines=len(doc["lines"]))
        agent.wrote(path)

    findings = check.text_findings(doc) + check.timing_findings(doc) + check.layout_findings(doc, look)
    master = doc.get("master")
    if args.audio and master and master["sha256"] != model.sha256_file(args.audio):
        findings.insert(0, check.Finding("problem", None, "--audio is not the master these lyrics are timed to"))
    elif args.audio and not master:
        model.set_master(doc, args.audio)
        model.save(doc, path)
    if args.video:
        findings += check.contrast_findings(doc, look, args.video, window=window)
    return _report(findings)


def _tap(args: argparse.Namespace) -> int:
    doc = model.load(args.lyrics)
    if args.taps:
        result = tap.apply(doc, tap.read_taps(args.taps))
        model.save(doc, args.lyrics)
        _say(f"tapped {result['tapped']} of {len(doc['lines'])} lines into {args.lyrics}", tapped=result["tapped"])
        if result["untapped"]:
            _say(f"not tapped: line {_numbers(result['untapped'])}")
        _say(f"next: kaleidophone lyrics snap {args.lyrics} --pack <songpack.json>")
        agent.wrote(args.lyrics)
        return 0
    if not args.audio:
        raise ValueError("give --audio to write the tapping page, or --taps to read the file it saved")
    if not Path(args.audio).is_file():
        raise FileNotFoundError(2, "No such file", args.audio)
    if doc.get("master") and doc["master"]["sha256"] != model.sha256_file(args.audio):
        raise ValueError("--audio is not the master these lyrics are timed to")
    if not doc.get("master"):
        model.set_master(doc, args.audio)
        model.save(doc, args.lyrics)
    page = tap.page(doc, args.lyrics, args.audio, args.out)
    _say(f"wrote {page} -- open it in a browser, tap, save, then:")
    _say(f"  kaleidophone lyrics tap {args.lyrics} --taps <downloads>/{tap.taps_name(args.lyrics)}")
    agent.wrote(page)
    return 0


def _snap(args: argparse.Namespace) -> int:
    doc = model.load(args.lyrics)
    voice = _voice(args)
    _same_master(doc, args, voice)
    result = timing.snap(doc, voice, force=args.force)
    model.save(doc, args.lyrics)
    _say(f"snapped {result['snapped']} line(s); taps ran {-result['bias']:+.2f}s late on average", **result)
    if result["unclear"]:
        _say(f"no clear onset near the tap, check by ear: line {_numbers(result['unclear'])}")
    agent.wrote(args.lyrics)
    return 0


def _propose(args: argparse.Namespace) -> int:
    doc = model.load(args.lyrics)
    voice = _voice(args)
    _same_master(doc, args, voice)
    result = timing.propose(doc, voice, force=args.force)
    model.save(doc, args.lyrics)
    _say(f"proposed times for {result['proposed']} line(s) from {result['phrases']} sung phrase(s). "
         f"A guess: look at `lyrics proof`, and tap the lines it gets wrong.", proposed=result["proposed"])
    agent.wrote(args.lyrics)
    return 0


def _cards(args: argparse.Namespace) -> int:
    doc = model.load(args.lyrics)
    look, window, brief = _look(args)
    overlays, warnings = cards.build(doc, look, window=window)
    if args.out:
        out = Path(args.out)
    elif args.brief:
        out = Path(args.brief).with_name(f"{Path(args.brief).stem}.lyrics.yaml")
    else:
        out = Path(f"{model.stem_of(args.lyrics)}.cards.yaml")
    if args.brief and out.resolve() == Path(args.brief).resolve():
        raise ValueError("-o is the brief itself: the cards go in a file of their own")
    cards.write(overlays, out, brief)
    for warning in warnings:
        print(f"warning: {warning}")
    agent.warn(*warnings)
    what = "a brief with" if brief else "an overlays: block of"
    _say(f"wrote {out}: {what} {len(overlays)} lyric card(s). It holds the words: keep it private.",
         cards=len(overlays))
    agent.wrote(out)
    return 0


def _proof(args: argparse.Namespace) -> int:
    doc = model.load(args.lyrics)
    look, window, _ = _look(args)
    voice = _voice(args, required=False)
    findings = check.timing_findings(doc) + check.layout_findings(doc, look)
    problems = {f.line for f in findings if f.level == "problem" and f.line}
    out = proof.timing_image(doc, args.out or f"{model.stem_of(args.lyrics)}.timing.png", voice, problems)
    _say(f"wrote {out} (line numbers only, no words)")
    agent.wrote(out)
    to_check = sorted(proof.flagged(doc, problems))
    if to_check:
        _say(f"to check: line {_numbers(to_check)}", to_check=to_check[:20])
    if args.animatic:
        overlays, _ = cards.build(doc, look, window=window)
        audio = args.audio or args.master
        video = proof.animatic(
            overlays, f"{model.stem_of(args.lyrics)}.animatic.mp4", audio=audio, window=window,
            backdrop=args.backdrop, dur=(doc.get("master") or {}).get("dur"),
        )
        _say(f"wrote {video} (it shows the words)")
        agent.wrote(video)
    return 0
