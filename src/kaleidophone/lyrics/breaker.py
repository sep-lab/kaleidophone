"""
One lyric line onto a card of one or two lines.

Breaks only at spaces, never at a half-space. When a line needs two, they are as
even as they can be, the lower one the longer (bottom-heavy), and the break
avoids the places Netflix's Arabic style guide rules out that can be seen in the
words themselves: after a preposition, a conjunction, a determiner or a number,
before the object marker, and after a written ezafe. It cannot tell a noun from
its adjective, which needs a model: put ` | ` in the text file to choose a break.
"""

from __future__ import annotations

from typing import Callable

# Words a line should not end on: they belong to what follows.
_BINDS_NEXT = frozenset("در به از با برای تا بی بر زیر روی سر که و یا یک هر این آن هیچ چند همین همان".split())
# Words a line should not start with: they belong to what came before.
_BINDS_PREVIOUS = frozenset({"را", "رو"})
_KASRA = "\u0650"


def bad_break(words: list[str], k: int) -> bool:
    """Whether breaking before `words[k]` splits two words that read as one."""
    before, after = words[k - 1], words[k]
    return (
        before in _BINDS_NEXT
        or after in _BINDS_PREVIOUS
        or before.endswith(_KASRA)
        or before.rstrip("،.").isdigit()
    )


def split(
    words: list[str], width_of: Callable[[str], float], max_width: float, forced: int | None = None
) -> tuple[list[str], bool]:
    """(the card's lines, whether each fits `max_width`). `forced` breaks after that many words."""
    whole = " ".join(words)
    if forced is not None and 0 < forced < len(words):
        parts = [" ".join(words[:forced]), " ".join(words[forced:])]
        return parts, all(width_of(p) <= max_width for p in parts)
    if width_of(whole) <= max_width or len(words) < 2:
        return [whole], width_of(whole) <= max_width

    def cost(k: int) -> tuple[bool, bool, float]:
        top, bottom = width_of(" ".join(words[:k])), width_of(" ".join(words[k:]))
        uneven = abs(top - bottom) + (0.1 * max_width if top > bottom else 0.0)
        return (max(top, bottom) > max_width, bad_break(words, k), uneven)

    k = min(range(1, len(words)), key=cost)
    parts = [" ".join(words[:k]), " ".join(words[k:])]
    return parts, all(width_of(p) <= max_width for p in parts)
