"""
Invented Persian: words that look and shape like Persian and mean nothing.

No lyric enters this repository, so tests, demos and synthetic lyric files are
written from this list and nothing else. A `lyrics/1` file marked synthetic is
refused if it holds any other word (kaleidophone/lyrics/model.py), which is
what stops a real line from being committed to a fixture under that mark.

The line counts, word counts and timings of a synthetic song come from a
seeded random generator -- never from a real song's.
"""

from __future__ import annotations

import random

from kaleidophone.text.persian import ZWNJ, align_form

# Made-up stems; the last few carry a half-space, as Persian prefixes and plurals do.
LEXICON = (
    "زلوش", "بنگار", "تَرپوک", "شیمند", "گلافه", "پوژن", "چکاوه", "نرموک", "سپیدار", "فَرنوش",
    "دالَک", "مهتور", "کیوار", "لاژبن", "روشک", "خَمند", "یاسور", "وَرگا", "هُمار", "ژینوک",
    f"می{ZWNJ}زلوم", f"می{ZWNJ}پوژم", f"گلافه{ZWNJ}ها", f"نمی{ZWNJ}تَرپم", f"کیوار{ZWNJ}تر",
)
# Latin words a mixed line may hold, also invented.
LATIN = ("zorp", "meluna", "kavi")

_KNOWN = frozenset(align_form(w) for w in (*LEXICON, *LATIN))


def is_invented(word: str) -> bool:
    """Whether every word in `word` is one of the invented ones."""
    return all(part in _KNOWN for part in align_form(word).split())


def lines(rng: random.Random, count: int, *, shortest: int = 2, longest: int = 7) -> list[str]:
    """`count` invented lines of `shortest` to `longest` words each."""
    return [" ".join(rng.choice(LEXICON) for _ in range(rng.randint(shortest, longest))) for _ in range(count)]
