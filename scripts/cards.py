"""The picture that goes with a link to a page when somebody shares it.

One for each building: its drawing beside a still from its fly-through. Two
more serve the rest of the site and the fly-throughs. ``mkdocs_hook.py`` puts
the address of the right one in each page's head.

Sites that show previews want a JPEG or PNG of about 1200 by 630, so these are
photographs of a small page, taken with Chrome. They are committed, and
``made-from.json`` keeps a fingerprint of what each was made from, which the
tests compare. After a drawing, a poster or a name has changed:

    uv run --with pillow python scripts/cards.py              those that are out of date
    uv run --with pillow python scripts/cards.py --all
"""

from __future__ import annotations

import base64
import hashlib
import io
import json
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from html import escape
from pathlib import Path

from records import GATHERINGS, ROOT, load

CARDS = ROOT / "docs" / "assets" / "cards"
LIST = CARDS / "made-from.json"
SHEETS = ROOT / "docs" / "assets" / "illustrations"
POSTERS = ROOT / "docs" / "fly" / "posters"
WIDE, HIGH = 1200, 630
STRIP = ["tatlin", "newton-cenotaph", "crystal-island", "citta-nuova", "babel"]  # on the fly-throughs' card

PAGE = """<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400&display=block">
<style>
body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; display: flex; background: #f4ecd8;
  color: #1f1a14; font: 26px/1.2 "EB Garamond", serif; }}
main {{ flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; }}
svg.sheet {{ display: block; width: 100%; }}
svg.sheet :is(text, .n, .k, .g, .fr) {{ display: none !important; }} /* no labels at this size */
p {{ margin: 0 40px 34px; color: #6e6352; }}
b {{ display: block; margin-bottom: 4px; color: #1f1a14; font-size: 44px; font-weight: 400; line-height: 1.05; }}
img {{ display: block; height: 630px; object-fit: cover; }}
</style>
{body}"""


def _still(slug: str, width: int) -> str:
    data = base64.b64encode((POSTERS / f"{slug}.webp").read_bytes()).decode()
    return f'<img src="data:image/webp;base64,{data}" style="width:{width}px">'


def _sheet(name: str) -> str:
    return (SHEETS / f"{name}.svg").read_text(encoding="utf-8")


def pages() -> dict[str, str]:
    """Card name to the body of the page it is a photograph of."""
    title = lambda name, by: f"<p><b>{escape(name)}</b>{escape(by)}</p>"  # noqa: E731
    out = {
        slug: f"<main>{_sheet(slug)}{title(r.name, f'{r.by}, {r.dates or r.year}')}</main>{_still(slug, 470)}"
        for slug, r in [*load().items(), *GATHERINGS.items()]
    }
    out["phantom-architecture"] = (
        f"<main>{_sheet('line-up')}{title('Phantom Architecture', 'Twenty-five designs that never left the page')}</main>"
    )
    out["fly-throughs"] = "".join(_still(s, WIDE // len(STRIP)) for s in STRIP)
    return out


def fingerprint(body: str) -> str:
    return hashlib.sha256(body.encode()).hexdigest()[:16]


def _photograph(chrome: str, name: str, body: str) -> None:
    from PIL import Image

    with tempfile.TemporaryDirectory() as tmp:
        page, shot = Path(tmp) / "card.html", Path(tmp) / "card.png"
        page.write_text(PAGE.format(body=body), encoding="utf-8")
        subprocess.run(
            [chrome, "--headless", "--hide-scrollbars", f"--window-size={WIDE},{HIGH + 200}", "--virtual-time-budget=8000",
             f"--user-data-dir={tmp}/profile", f"--screenshot={shot}", page.as_uri()],
            check=True, capture_output=True, timeout=90,
        )  # fmt: skip
        out = io.BytesIO()
        Image.open(shot).convert("RGB").crop((0, 0, WIDE, HIGH)).save(out, "JPEG", quality=80, optimize=True, progressive=True)
    (CARDS / f"{name}.jpg").write_bytes(out.getvalue())


def main() -> None:
    chrome = next(filter(None, map(shutil.which, ["google-chrome", "chromium", "chromium-browser", "chrome"])), None)
    if not chrome:
        sys.exit("cards.py needs Chrome or Chromium on the path")
    CARDS.mkdir(parents=True, exist_ok=True)
    before = json.loads(LIST.read_text(encoding="utf-8")) if LIST.exists() and "--all" not in sys.argv else {}
    todo = {k: b for k, b in pages().items() if before.get(k) != fingerprint(b) or not (CARDS / f"{k}.jpg").exists()}
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda kv: _photograph(chrome, *kv), todo.items()))
    LIST.write_text(json.dumps({k: fingerprint(b) for k, b in pages().items()}, indent=1) + "\n", encoding="utf-8")
    print(f"{len(todo)} made: {', '.join(todo) or 'nothing had changed'}")


if __name__ == "__main__":
    main()
