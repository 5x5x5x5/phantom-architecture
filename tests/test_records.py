"""The facts, and the prose that goes with them."""

import re

import pytest

from records import FOLDERS, PARTS, ROOT, load

RECORDS = list(load().values())
SLUGS = [r.slug for r in RECORDS]
each = pytest.mark.parametrize("r", RECORDS, ids=SLUGS)


def test_the_catalog_is_complete():
    assert len(RECORDS) == 25
    assert len(PARTS) == len(FOLDERS) == 8
    for part in range(1, 9):
        orders = [r.order for r in RECORDS if r.part == part]
        assert orders == list(range(1, len(orders) + 1))


def test_no_page_is_without_a_record():
    pages = {
        str(p.relative_to(ROOT / "docs"))
        for folder in FOLDERS
        for p in (ROOT / "docs" / folder).glob("*.md")
    }
    assert pages == {r.page for r in RECORDS}


@each
def test_header(r):
    assert "Height / scale" in r.header
    for text in (*r.header.values(), r.chip, r.caption, r.form):
        filled = r.fill(text)
        assert "{" not in filled
        assert filled.count("*") % 2 == 0
    assert not set(r.size) & set(r.assumed), "a size is published or assumed, not both"


@each
def test_sources(r):
    assert len(r.sources) >= 2
    for s in r.sources:
        assert set(s) <= {"text", "url"}
        assert s["text"].endswith((".", "translation", ")"))
        assert s.get("url", "https://").startswith("https://")
    assert any("url" in s for s in r.sources)


@each
def test_prose(r):
    text = (ROOT / "docs" / r.page).read_text(encoding="utf-8")
    heads = re.findall(r"^## (.+)$", text, re.M)
    assert heads == ["What it was", "Why it failed", "What-if"]
    assert "\n# " not in f"\n{text}", "the title comes from the record"
    prose = re.sub(r"<!--.*?-->|^#.*$|\]\(.*?\)", " ", text, flags=re.M)
    assert 400 <= len(prose.split()) <= 600


@each
def test_further_sheets_are_placed_once(r):
    text = (ROOT / "docs" / r.page).read_text(encoding="utf-8")
    placed = re.findall(r"<!-- sheet: ([\w-]+) -->", text)
    assert sorted(placed) == sorted(f"{r.slug}-{k}" for k in r.captions)
