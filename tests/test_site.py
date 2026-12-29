"""The built site."""

import re
import subprocess
import sys

import pytest

from records import ROOT, load


@pytest.fixture(scope="session")
def site(tmp_path_factory):
    out = tmp_path_factory.mktemp("site")
    done = subprocess.run(
        [sys.executable, "-m", "mkdocs", "build", "--strict", "--site-dir", str(out)],
        cwd=ROOT, capture_output=True, text=True,
    )  # fmt: skip
    assert done.returncode == 0, done.stderr
    return out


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


def test_line_up(site):
    html = (site / "line-up" / "index.html").read_text(encoding="utf-8")
    assert html.count('class="sheet-figure"') == 3
    assert html.count("<tr>") == 26
