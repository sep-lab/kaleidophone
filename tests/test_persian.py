"""
The one Persian normaliser (kaleidophone/text/persian.py), shared with the deny-list check,
and the invented words the lyric tests are written from. Every word here is made up.
"""

from __future__ import annotations

import random
import sys
from pathlib import Path

import pytest

from kaleidophone.text import invented, persian

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".github" / "workflows" / "scripts"))

import check_deny_list as cdl

Z = persian.ZWNJ
ARABIC_YEH, ARABIC_KAF, ALEF_MAKSURA = "\u064a", "\u0643", "\u0649"
YEH, KEHEH = "ی", "ک"


def test_the_deny_list_compares_with_this_normaliser():
    raw = f"Zorp{Z}Kavi {ARABIC_YEH}{ARABIC_KAF}{ALEF_MAKSURA} a\u200bb\u200dc\u2060d\ufeffe\u00adf \ufb8e"
    for keep_case in (False, True):
        assert cdl.normalize(raw, keep_case) == persian.search_form(raw, keep_case)


def test_search_form_folds_what_the_deny_list_always_folded():
    # pinned: a weaker fold would let a private name through the deny list
    assert persian.search_form(f"A{Z}B\u200bC\u200dD\u2060E\ufeffF\u00adG") == "abcdefg"
    assert persian.search_form(f"{ARABIC_YEH}{ALEF_MAKSURA}{ARABIC_KAF}") == f"{YEH}{YEH}{KEHEH}"
    assert persian.search_form("Ｆｕｌｌ", keep_case=True) == "Full"  # NFKC


def test_display_keeps_the_half_space_inside_a_word_and_drops_strays():
    assert persian.display_form(f"  می{Z}{Z}زلوم   {Z}بنگار{Z} ") == f"می{Z}زلوم بنگار"
    assert persian.display_form(f"بنگار {Z} زلوش") == "بنگار زلوش"


def test_display_makes_the_letters_persian_and_leaves_the_writing_alone():
    assert persian.display_form(f"زلوش{ARABIC_YEH} {ARABIC_KAF}یوار، «تَر»!") == f"زلوش{YEH} {KEHEH}یوار، «تَر»!"
    assert persian.display_form("\ufb8e\u200b") == KEHEH  # a pre-shaped glyph becomes its letter


def test_align_drops_punctuation_marks_and_stretching_but_not_the_half_space():
    assert persian.align_form(f"«می{Z}زَل\u0640\u0640\u0640وم»، (Zorp)!") == f"می{Z}زلوم zorp"
    assert persian.align_form("\u0661\u0662") == "۱۲"  # Arabic digits become Persian


def test_words_split_at_spaces_only_and_a_lone_mark_joins_a_word():
    assert persian.words(f"می{Z}زلوم بنگار") == [f"می{Z}زلوم", "بنگار"]
    assert persian.words("— بنگار … زلوش —") == ["— بنگار …", "زلوش —"]


def test_every_invented_word_is_one_word_and_known():
    for word in (*invented.LEXICON, *invented.LATIN):
        assert len(persian.words(word)) == 1 and invented.is_invented(word)
    assert not invented.is_invented("bnuyk")


def test_invented_lines_come_from_the_seed():
    a = invented.lines(random.Random(3), 4)
    assert a == invented.lines(random.Random(3), 4)
    assert all(2 <= len(persian.words(line)) <= 7 for line in a)


def test_a_missing_normaliser_stops_the_deny_list_check(monkeypatch):
    monkeypatch.setattr(cdl, "_persian", None)
    monkeypatch.setattr(cdl.os.path, "abspath", lambda p: "/nowhere/.github/workflows/scripts/x.py")
    with pytest.raises(FileNotFoundError):
        cdl.normalize("zorp")
