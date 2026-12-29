"""The built site."""

import json
import re
import struct

import pytest

import cards
from records import GATHERINGS, load


@pytest.mark.parametrize("slug", load())
def test_entry(slug, site):
    r = load()[slug]
    page = (site / r.page).with_suffix("") / "index.html"
    html = page.read_text(encoding="utf-8")
    assert html.count("<h1") == 1
    assert html.count('class="sheet-figure"') == 1 + len(r.captions)
    assert "data-sheet=" not in html and "<!-- sheet" not in html
    model = re.search(r'data-model="([^"]+)"', html)[1]
    assert (page.parent / model).resolve().is_file()
    assert 'id="sources"' in html
    for s in r.sources:
        if "url" in s:
            assert s["url"].replace("&", "&amp;") in html
    head = re.search(r'<dl class="entry-meta">.*?</dl>', html, re.S)[0]
    assert "*" not in head and "{" not in head


def test_front_page_lists_everything(site):
    html = (site / "index.html").read_text(encoding="utf-8")
    listing = html.split('class="toc-listing"')[1].split("</div>")[0]
    for r in load().values():
        assert f'href="{r.page.removesuffix(".md")}/"' in listing
    assert 'class="sheet-figure"' in html


def test_gatherings(site):
    for g in GATHERINGS.values():
        html = (site / g.slug / "index.html").read_text(encoding="utf-8")
        assert html.count('class="sheet-figure"') == 1 and "<!--" not in html.split("<article")[1].split("</article")[0]
        for slug in g.of:
            page = (site / load()[slug].page).with_suffix("") / "index.html"
            assert f'href="../../{g.slug}/"' in page.read_text(encoding="utf-8").split("</article")[0].split("<article")[1]


def test_line_up(site):
    html = (site / "line-up" / "index.html").read_text(encoding="utf-8")
    assert html.count('class="sheet-figure"') == 3
    assert html.count("<tr>") == 26


def test_every_page_has_a_preview_picture(site):
    home = "https://danielsiegle.com/phantom-architecture/"
    pages = [p for p in site.rglob("*.html") if p.name != "404.html"]
    assert len(pages) > 30
    for page in pages:
        html = page.read_text(encoding="utf-8")
        tags = dict(re.findall(r'<meta property="(og:[\w:]+)" content="([^"]*)">', html))
        assert all(tags.get(f"og:{k}") for k in ("title", "description", "url", "image")), page
        assert tags["og:image"].startswith(home)
        picture = (site / tags["og:image"].removeprefix(home)).read_bytes()
        frame = re.search(rb"\xff[\xc0\xc2]..\x08(....)", picture, re.S)[1]
        assert struct.unpack(">HH", frame) == (630, 1200)
    for r in load().values():
        html = (site / r.page).with_suffix("") / "index.html"
        assert f'content="{home}assets/cards/{r.slug}.jpg"' in html.read_text(encoding="utf-8")


def test_preview_pictures_are_up_to_date():
    made = json.loads(cards.LIST.read_text(encoding="utf-8"))
    stale = [k for k, body in cards.pages().items() if made.get(k) != cards.fingerprint(body)]
    assert not stale, "run scripts/cards.py"
