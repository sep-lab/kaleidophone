"""
One Persian normaliser, for the lyric tools and the deny-list check.

Persian text typed on an Arabic keyboard carries other code points for yeh and
kaf than Persian text typed on a Persian one; the two look alike and compare
unequal. The half-space (U+200C, ZWNJ) joins a prefix or suffix to its stem:
it is part of the word, and a plain space in its place makes two words of one.

Three forms, because three jobs:

    search_form()   for matching a name wherever it hides: invisibles removed,
                    case folded. What .github/workflows/scripts/check_deny_list.py
                    uses, which loads this file by its path -- so it must stay
                    standard library only, with no imports from the package.
    display_form()  for what goes on screen: the words as written, with the
                    letters made Persian and the half-space kept.
    align_form()    for lining text up with a voice: no punctuation, no vowel
                    marks, no stretching -- and still the half-space, so a word
                    stays one word.
"""

from __future__ import annotations

import re
import unicodedata

ZWNJ = "\u200c"
TATWEEL = "\u0640"

# Arabic yeh and alef maksura -> Persian yeh; Arabic kaf -> keheh.
PERSIAN_LETTERS = {ord("\u064a"): "ی", ord("\u0649"): "ی", ord("\u0643"): "ک"}
# ZWSP, ZWNJ, ZWJ, word joiner, byte order mark, soft hyphen.
INVISIBLES = "\u200b\u200c\u200d\u2060\ufeff\u00ad"
_ARABIC_DIGITS = {0x0660 + i: chr(0x06F0 + i) for i in range(10)}

_SEARCH_FOLD = {**PERSIAN_LETTERS, **{ord(c): None for c in INVISIBLES}}
_NOISE = {ord(c): None for c in "\u200b\u2060\ufeff\u00ad"}
_ZWNJ_RUN = re.compile(f"{ZWNJ}{{2,}}")
_ZWNJ_AT_EDGE = re.compile(rf"(?<!\S){ZWNJ}|{ZWNJ}(?!\S)")


def search_form(text: str, keep_case: bool = False) -> str:
    """`text` as the deny list compares it: NFKC, Persian yeh and kaf, no
    invisible characters (the half-space among them), case folded."""
    text = unicodedata.normalize("NFKC", text).translate(_SEARCH_FOLD)
    return text if keep_case else text.casefold()


def _tidy(text: str) -> str:
    """One space between words, and a half-space only inside one."""
    text = _ZWNJ_AT_EDGE.sub("", _ZWNJ_RUN.sub(ZWNJ, text))
    return " ".join(text.split())


def display_form(text: str) -> str:
    """The words as they go on screen. Only what cannot be seen, or is the same
    letter spelt two ways, changes: presentation forms become letters, yeh and
    kaf become Persian, stray invisibles go. Punctuation, vowel marks and
    tatweel stay -- they are the writer's."""
    text = unicodedata.normalize("NFC", text)
    # presentation forms (U+FB50-U+FEFF) are pre-shaped glyphs; shaping needs letters
    text = "".join(unicodedata.normalize("NFKC", c) if "\ufb50" <= c < "\ufeff" else c for c in text)
    return _tidy(text.translate(PERSIAN_LETTERS).translate(_NOISE))


def align_form(text: str) -> str:
    """The words as an aligner reads them: letters, digits, spaces and the
    half-space. Punctuation, symbols, vowel marks, tatweel and joiners go;
    Arabic digits become Persian ones; Latin is case folded."""
    text = unicodedata.normalize("NFKC", text).translate(PERSIAN_LETTERS).translate(_ARABIC_DIGITS)
    out = []
    for ch in text.casefold():
        if ch == ZWNJ or ch.isspace():
            out.append(ch)
        elif ch != TATWEEL and unicodedata.category(ch)[0] in ("L", "N"):
            out.append(ch)
        elif unicodedata.category(ch)[0] in ("P", "S"):
            out.append(" ")
    return _tidy("".join(out))


def words(text: str) -> list[str]:
    """The words of a line, split at spaces only -- never at a half-space. A mark
    standing alone (a dash, an ellipsis) belongs to the word before it, so word
    numbers count words."""
    out: list[str] = []
    waiting = ""
    for token in display_form(text).split(" "):
        if not token:
            continue
        if align_form(token):
            out.append(f"{waiting} {token}" if waiting else token)
            waiting = ""
        elif out:
            out[-1] += f" {token}"
        else:
            waiting = f"{waiting} {token}".strip()
    if waiting:
        out.append(waiting)
    return out
