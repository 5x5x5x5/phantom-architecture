"""What the fly-throughs need to know, written out from the records and models.

The fly-throughs in ``docs/fly/`` build their own geometry, because a camera
that goes inside needs more of it than a drawing does. They take every dimension
from here, so the drawing, the turnable model and the flight cannot disagree.
"""

from __future__ import annotations

import json
from pathlib import Path

from records import ROOT, load

from . import enlightenment, modernism, revolution

FILE = ROOT / "docs" / "fly" / "data" / "facts.json"


def _tatlin(rec) -> dict:
    return {
        "lean": revolution.LEAN,
        "bandA": revolution.BAND_A,
        "bandB": revolution.BAND_B,
        "girth": revolution.GIRTH,
        "mast": revolution.MAST,
        "rungs": revolution.RUNGS,
        "rooms": revolution.ROOMS,
    }


def _newton(rec) -> dict:
    return {
        "globe": enlightenment.GLOBE,
        "way": enlightenment.WAY,
        "steps": enlightenment.STEPS,
        "beasts": enlightenment.BEASTS,
    }


def _mile(rec) -> dict:
    return {
        "kite": modernism.KITE,
        "taper": modernism.TAPER,
        "lifts": modernism.LIFTS,
        "garden": modernism.GARDEN,
        "balconies": modernism.BALCONIES,
        "base": modernism.BASE,
    }


SHAPES = {"tatlin": _tatlin, "newton-cenotaph": _newton, "mile-high": _mile}


def facts() -> dict:
    out = {}
    for slug, shape in SHAPES.items():
        r = load()[slug]
        out[slug] = {
            "name": r.name,
            "by": r.by,
            "dates": r.dates or str(r.year),
            "chip": r.chip,
            "page": r.page.removesuffix(".md") + "/",
            "latitude": r.latitude,
            "size": {**r.assumed, **r.size},
            "shape": shape(r),
        }
    return out


def write(path: Path = FILE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = ",\n".join(
        f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in facts().items()
    )
    path.write_text(f"{{\n{text}\n}}\n", encoding="utf-8")
