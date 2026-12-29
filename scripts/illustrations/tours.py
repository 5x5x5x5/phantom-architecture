"""What the fly-throughs need to know, written out from the records and models.

The fly-throughs in ``docs/fly/`` build their own geometry, because a camera
that goes inside needs more of it than a drawing does. They take every dimension
from here, so the drawing, the turnable model and the flight cannot disagree.
"""

from __future__ import annotations

import json
from pathlib import Path

from records import NUMERALS, PARTS, ROOT, load

from . import enlightenment, late, modernism, power, revolution, visions

FILE = ROOT / "docs" / "fly" / "data" / "facts.json"


def _babel(rec) -> dict:
    n = visions.STEPS
    ramp = [visions._ramp(rec, i / n) for i in range(int(visions.TURNS * n) + 1)]
    return {"steps": n, "turns": visions.TURNS, "ramp": [[round(r, 2), round(z, 2)] for r, z in ramp]}


def _sforzinda(rec) -> dict:
    return {
        "star": [[round(v, 1) for v in p] for p in visions._star(rec.assumed["diameter"] / 2)],
        "blocks": [[round(v, 2) for v in b] for b in visions._blocks(rec)],
        "house": visions._place(rec),
    }


def _ideal(rec) -> dict:
    cut = visions._section(rec)
    ring = lambda pts: [[round(v, 2) for v in p] for p in pts]  # noqa: E731
    return {
        "house": visions.HOUSE,
        "canal": visions.CANAL,
        "section": [[name, ring(outline), [ring(h) for h in holes]] for name, outline, holes in cut],
    }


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


# The rest fly the catalog's own model, which has the dimensions in it.
def _voisin(rec: Record) -> dict:
    return {"reach": modernism.REACH, "row": modernism.ROW, "towers": modernism.TOWERS}


def _broadacre(rec: Record) -> dict:
    return modernism.ACRES


def _soviets(rec: Record) -> dict:
    return {"square": power.SQUARE, "round": power.ROUND, "ribs": power.RIBS}


def _volkshalle(rec: Record) -> dict:
    inside, outside = power._domes(rec)
    ring = lambda pts: [[round(v, 2) for v in p] for p in pts]  # noqa: E731
    return {"tiers": power.TIERS, "inside": ring(inside), "outside": ring(outside), "shoulder": power.SHOULDER}


def _cardiff(rec: Record) -> dict:
    ring = lambda pts: [[round(v, 2) for v in p] for p in pts]  # noqa: E731
    return {
        "band": {name: [ring(plan), low, high, floors] for name, (plan, low, high, floors) in late.BAND.items()},
        "hall": late.HALL,
        "tower": late.TOWER,
        "jewels": late.JEWELS,
        "tipped": late.TIPPED,
    }


def _crystal(rec: Record) -> dict:
    return {
        "tent": late.TENT,
        "twist": late.TWIST,
        "ribs": late.RIBS,
        "decks": late.DECKS,
        "storeys": [round(r, 2) for r in late._storeys()],
        "lodge": late.LODGE,
    }


SHAPES = {
    "babel": _babel,
    "sforzinda": _sforzinda,
    "ideal-city": _ideal,
    "newton-cenotaph": _newton,
    "tatlin": _tatlin,
    "plan-voisin": _voisin,
    "broadacre": _broadacre,
    "mile-high": _mile,
    "palace-of-soviets": _soviets,
    "volkshalle": _volkshalle,
    "cardiff-opera": _cardiff,
    "crystal-island": _crystal,
}


def facts() -> dict:
    out = {}
    for slug, r in load().items():
        out[slug] = {
            "name": r.name,
            "by": r.by,
            "dates": r.dates or str(r.year),
            "chip": r.chip,
            "part": f"{NUMERALS[r.part - 1]}. {PARTS[r.part - 1]}",
            "page": r.page.removesuffix(".md") + "/",
            "latitude": r.latitude,
            "size": {**r.assumed, **r.size},
        }
        if slug in SHAPES:
            out[slug]["shape"] = SHAPES[slug](r)
    return out


def write(path: Path = FILE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = ",\n".join(
        f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in facts().items()
    )
    path.write_text(f"{{\n{text}\n}}\n", encoding="utf-8")
