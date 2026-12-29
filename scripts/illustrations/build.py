"""Build one entry: model it, draw its sheets, export it for the viewer."""

from __future__ import annotations

import importlib
import time

from records import GATHERINGS, ROOT, load

from . import export
from .registry import MODELS, SHEETS

for _part in (
    "visions", "enlightenment", "industrial", "revolution",
    "modernism", "power", "utopias", "late",
):  # fmt: skip
    importlib.import_module(f".{_part}", __package__)


OUT = ROOT / "docs" / "assets"
LINE_UP = "line-up"  # not a building, but all of them


def everything() -> list[str]:
    return [*load(), LINE_UP, *GATHERINGS]


def draw(slug: str, draft: bool = False) -> dict[str, str]:
    """The files that belong to one entry, by name under ``docs/assets``."""
    if slug == LINE_UP:
        from . import lineup

        drawn, out = lineup.sheets(), {}
    elif slug in GATHERINGS:
        drawn, out = importlib.import_module(f".{slug.replace('-', '')}", __package__).sheets(), {}
    else:
        rec = load()[slug]
        m = MODELS[slug](rec)
        drawn = SHEETS[slug](rec, m)
        out = {f"models/{slug}.json": export.text(rec, m)}
    return {f"illustrations/{s.slug}.svg": s.finished(draft) for s in drawn} | out


def build(slug: str, draft: bool = False) -> str:
    """Draw an entry and write its files."""
    start = time.perf_counter()
    done = []
    for name, text in draw(slug, draft).items():
        path = OUT / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        done.append(f"{path.name} {len(text) // 1024} KB")
    return f"{', '.join(done)} in {time.perf_counter() - start:.1f} s"
