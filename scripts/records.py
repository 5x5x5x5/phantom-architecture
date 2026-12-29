"""The catalog's facts: one TOML file per building, in ``catalog/``.

Everything that states a fact about a building reads it from here: the entry's
header, the sidebar, the front page, the drawings and the turnable models.
Numbers in ``[size]`` are metres. A header line may quote them with ordinary
format fields, as in ``"{height:,} m tall"``.
"""

from __future__ import annotations

import tomllib
from dataclasses import dataclass, field
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "catalog"

PARTS = [
    "Visions before modernity",
    "The Enlightenment",
    "Into the industrial",
    "Revolution",
    "The modernist scale",
    "Monuments of power",
    "Post-war utopias",
    "Late phantoms",
]
FOLDERS = [
    "visions-before-modernity",
    "enlightenment",
    "industrial",
    "revolution",
    "modernism",
    "power",
    "utopias",
    "late",
]
NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"]


@dataclass(frozen=True)
class Record:
    slug: str
    part: int  # 1 to 8
    order: int  # position within the part
    name: str  # full title, used as the page heading
    short: str  # for the sidebar, the front page and the line-up
    year: int
    by: str  # surname or practice, for lists
    header: dict[str, str]  # label -> text, in display order
    chip: str  # the status stamp
    caption: str  # under the main drawing
    size: dict[str, float]  # as published
    assumed: dict[str, float] = field(default_factory=dict)  # taken for the drawing
    dates: str = ""  # shown in the sidebar in place of the year
    latitude: float = 45.0  # sets the sun in the drawings
    form: str = ""  # how sure we are of the shape, when we are not
    captions: dict[str, str] = field(default_factory=dict)  # further sheets
    sources: list[dict[str, str]] = field(default_factory=list)
    model: dict[str, list] = field(default_factory=dict)  # viewer options

    @property
    def page(self) -> str:
        return f"{FOLDERS[self.part - 1]}/{self.slug}.md"

    def fill(self, text: str) -> str:
        return text.format_map({**self.assumed, **self.size})


@cache
def load() -> dict[str, Record]:
    """Every record, in catalog order."""
    out = []
    for path in sorted(DATA.glob("*.toml")):
        with path.open("rb") as f:
            out.append(Record(slug=path.stem, **tomllib.load(f)))
    out.sort(key=lambda r: (r.part, r.order))
    return {r.slug: r for r in out}
