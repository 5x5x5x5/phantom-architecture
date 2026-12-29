"""Set each page from its building's record.

The prose lives in ``docs/``; the facts live in ``catalog/``. When the site is
built this hook writes the sidebar, each entry's heading, metadata, drawings,
sources and next link, and the contents list on the front page, all from the
same records the drawings are made from. A building with a poster in
``docs/fly/posters/`` has a fly-through, and gets a link to it and its captions
in print, for anyone who cannot see the flight or would rather read. So does a
page that gathers several buildings in one place.
"""

from __future__ import annotations

import re
import sys
from html import escape, unescape
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from mkdocs.exceptions import PluginError  # noqa: E402
from mkdocs.utils import get_relative_url  # noqa: E402

import captions  # noqa: E402
from records import GATHERINGS, NUMERALS, PARTS, ROOT, Gathering, Record, load  # noqa: E402

SHEETS = ROOT / "docs" / "assets" / "illustrations"
POSTERS = ROOT / "docs" / "fly" / "posters"
CARDS = ROOT / "docs" / "assets" / "cards"


def on_config(config):
    parts = [
        {
            f"{NUMERALS[i]}. {title}": [
                {f"{r.short} ({r.dates or r.year})": r.page}
                for r in load().values()
                if r.part == i + 1
            ]
        }
        for i, title in enumerate(PARTS)
    ]
    config.nav = [
        {"Front matter": "index.md"},
        {"The line-up": "line-up.md"},
        *({g.name: g.page} for g in GATHERINGS.values()),
        {"Fly-throughs": "fly-throughs.md"},
        *parts,
        {"Method & sources": "about.md"},
        {"Project ideas": "ideas.md"},
    ]
    return config


def _record(page) -> Record | None:
    r = load().get(Path(page.file.src_uri).stem)
    return r if r and r.page == page.file.src_uri else None


def _gathering(page) -> Gathering | None:
    return next((g for g in GATHERINGS.values() if g.page == page.file.src_uri), None)


def _inline(text: str) -> str:
    """Escape a line of text, keeping *emphasis*."""
    return re.sub(r"\*(.+?)\*", r"<em>\1</em>", escape(text, quote=False))


def on_page_markdown(markdown, page, config, files):
    if r := _record(page):
        page.meta.setdefault("description", f"{r.name}, {r.by}, {r.year}. {r.caption}")
        rows = "\n".join(
            f"<dt>{escape(k)}</dt><dd>{_inline(r.fill(v))}</dd>"
            for k, v in r.header.items()
        )
        sources = "\n".join(
            f"- {s['text']}" + (f" [Link]({s['url']})" if "url" in s else "")
            for s in r.sources
        )
        every = list(load().values())
        i = every.index(r)
        if i + 1 < len(every):
            to = every[i + 1]
            onward = f"**Next:** [{to.name} →](../{to.page})"
        else:
            onward = "[← Back to the catalog](../index.md)"
        for g in GATHERINGS.values():
            if r.slug in g.of:
                onward = f"**With others:** [{g.name} →](../{g.page})\n\n{onward}"
        markdown = (
            f"# {r.name}\n\n"
            f'<dl class="entry-meta">\n{rows}\n'
            f'<dt>Status</dt><dd><span class="status-chip">{_inline(r.chip)}</span></dd>'
            f"\n</dl>\n\n"
            f"<!-- sheet: {r.slug} -->\n\n"
            f"{_flight(r, page)}{_words(r)}"
            f"{markdown.strip()}\n\n"
            f"## Sources\n\n{sources}\n\n---\n\n{onward}\n"
        )
    elif g := _gathering(page):
        markdown = markdown.replace("<!-- flight -->", _flight(g, page) + _words(g))
    elif page.file.src_uri == "index.md":
        markdown = markdown.replace("<!-- contents -->", _contents())
    elif page.file.src_uri == "line-up.md":
        markdown = markdown.replace("<!-- sizes -->", _sizes())
    elif page.file.src_uri == "fly-throughs.md":
        cards = "".join(_flight(r, page) for r in [*load().values(), *GATHERINGS.values()])
        markdown = markdown.replace("<!-- flights -->", f'<div class="flights">{cards}</div>')
    return re.sub(
        r"<!-- sheet: ([\w-]+)(?: \| (.+?))? -->",
        lambda f: f'<div data-sheet="{f[1]}" title="{escape(f[2] or "")}"></div>',
        markdown,
    )


def _flight(r: Record | Gathering, page) -> str:
    """A link to the building's fly-through, if it has one."""
    own = page.file.src_uri == r.page
    if not (POSTERS / f"{r.slug}.webp").exists():
        return ""
    fly = get_relative_url("fly/", page.url)
    return (
        f'<a class="flight" href="{fly}#{r.slug}">'
        f'<img src="{fly}posters/{r.slug}.webp" alt="" width="1000" height="1300" loading="lazy">'
        f"<span><strong>{'Fly through it' if own else escape(r.name)}</strong>"
        f"<small>{'At full size, in a minute or two' if own else escape(f'{r.by}, {r.dates or r.year}')}</small></span></a>\n\n"
    )


def _words(r: Record | Gathering) -> str:
    """What the fly-through says at each stop."""
    if r.slug not in captions.flights():
        return ""
    said = "\n".join(
        f"<p><b>{escape(s['title'], quote=False)}</b> {escape(s['text'], quote=False)}</p>"
        for s in captions.filled(r.slug)
    )
    return f'<details class="tour" id="tour">\n<summary>Read the fly-through instead</summary>\n{said}\n</details>\n\n'


def on_post_page(output, page, config):
    """Say what a link to the page should look like where it is shared."""
    r = _record(page) or _gathering(page)
    card = r.slug if r else "fly-throughs" if page.file.src_uri == "fly-throughs.md" else "phantom-architecture"
    if not (CARDS / f"{card}.jpg").is_file():
        raise PluginError(f"{card} has no preview picture: run scripts/cards.py")
    tags = {
        "og:type": "article" if r else "website",
        "og:site_name": config.site_name,
        "og:title": r.name if r else page.title if page.url else config.site_name,
        "og:description": page.meta.get("description") or config.site_description,
        "og:url": page.canonical_url,
        "og:image": f"{config.site_url}assets/cards/{card}.jpg",
        "og:image:width": "1200",
        "og:image:height": "630",
        "og:image:alt": f"{r.name}: the drawing, and a still from the fly-through" if r else "Drawings of buildings that were never built",
    }
    head = "".join(f'<meta property="{k}" content="{escape(unescape(str(v)))}">\n' for k, v in tags.items())
    return output.replace("</head>", f'{head}<meta name="twitter:card" content="summary_large_image">\n</head>', 1)


def _contents() -> str:
    out = []
    for i, title in enumerate(PARTS):
        out.append(f"**{NUMERALS[i]}. {title}**\n")
        for r in load().values():
            if r.part == i + 1:
                out.append(
                    f'- <span class="year">{r.year}</span> [{r.short}]({r.page}) — {r.by}'
                )
        out.append("")
    return "\n".join(out)


def _sizes() -> str:
    rows = ["| | Height or scale |", "|---|---|"]
    for r in load().values():
        rows.append(f"| [{r.short}]({r.page}) | {r.fill(r.header['Height / scale'])} |")
    return "\n".join(rows)


def on_page_content(html, page, config, files):
    r = _record(page)

    def place(found: re.Match) -> str:
        slug = found[1]
        svg = (SHEETS / f"{slug}.svg").read_text(encoding="utf-8").strip()
        extra = ""
        if r and slug == r.slug:
            caption, note = r.caption, r.form
            url = get_relative_url(f"assets/models/{r.slug}.json", page.url)
            extra = f' data-model="{url}" data-name="{escape(r.name)}"'
        elif r:
            caption, note = r.captions[slug.removeprefix(f"{r.slug}-")], ""
        else:
            caption, note = unescape(found[2]) or GATHERINGS[slug].caption, ""
        words = re.findall(r'<g class="n">.*?<text [^>]*>(.*?)</text>', svg)
        key = "".join(
            f"<li>{re.sub('<[^>]+>', ' ', w).strip()}</li>" for w in words
        )
        return (
            f'<figure class="sheet-figure" data-search-exclude{extra}>'
            f'<div class="sheet-slot">{svg}</div><div class="model-slot"></div>'
            + (f'<ol class="sheet-key">{key}</ol>' if key else "")
            + (f'<figcaption><span class="caption">{_inline(caption)}</span>' if caption else "")
            + (f' <span class="form">{_inline(note)}</span>' if note else "")
            + ("</figcaption>" if caption else "")
            + "</figure>"
        )

    return re.sub(r'<div data-sheet="([\w-]+)"(?: title="(.*?)")?></div>', place, html)
