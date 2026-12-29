"""What the fly-throughs need to know, written out from the records and models.

The fly-throughs in ``docs/fly/`` build their own geometry, because a camera
that goes inside needs more of it than a drawing does. They take every dimension
from here, so the drawing, the turnable model and the flight cannot disagree.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import captions
from records import GATHERINGS, NUMERALS, PARTS, ROOT, load

from . import enlightenment, late, modernism, newyork, power, revolution, visions

FILE = ROOT / "docs" / "fly" / "data" / "facts.json"
SUN = -8.9  # the Sun's declination on 16 October, the day the mile-high flight spends in Chicago


def _babel(rec) -> dict:
    n = visions.STEPS
    ramp = [visions._ramp(rec, i / n) for i in range(round(visions.TURNS * n) + 1)]
    return {
        "steps": n, "turns": round(visions.TURNS, 4), "ramp": [[round(r, 2), round(z, 2)] for r, z in ramp],
        "gaps": visions.GAPS, "bare": visions.BARE, "core": visions.CORE, "crags": visions.CRAGS,
    }  # fmt: skip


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
        "sun": SUN,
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


def _sundial(r) -> dict:
    """The shadow at noon, and how much later the Sun sets for someone at the top."""
    height, p, d = r.size["height"], math.radians(r.latitude), math.radians(SUN)

    def sets(altitude: float) -> float:
        rise = math.sin(math.radians(altitude)) - math.sin(p) * math.sin(d)
        return math.degrees(math.acos(rise / (math.cos(p) * math.cos(d)))) / 15

    dip = 0.0293 * math.sqrt(height)  # of the horizon, in degrees
    return {
        "noon": f"{height * math.tan(p - d) / 1000:.1f}",
        "later": round((sets(-dip) - sets(0)) * 60),
        "across": round(2 * modernism.KITE["corner"][0] * modernism.TAPER["tip"]),
        "bank": modernism.LIFTS["floors"][0],
        "garden": modernism.GARDEN["top"],
    }


def _cleared(r) -> dict:
    plan = json.loads((FILE.parent / "paris.json").read_text(encoding="utf-8"))
    return {"cleared": round(plan["cleared"], -2)}


def _gaps(r) -> dict:
    cube, pyramid = revolution.ROOMS["cube"]["z"], revolution.ROOMS["pyramid"]["z"]
    return {"lean": f"{math.degrees(revolution.LEAN):.1f}", "cubeFloor": cube[0], "slot": pyramid[0] - cube[1]}


# Figures the captions quote that are not in the record.
WORDS = {
    "mile-high": _sundial,
    "plan-voisin": _cleared,
    "tatlin": _gaps,
    "broadacre": lambda r: {"families": modernism.ACRES["families"]},
}


def say(v: float | str) -> str:
    """A figure as a caption gives it: 2,004 or 204 or 43.9."""
    return v if isinstance(v, str) else f"{v:,.0f}" if v >= 100 or v == int(v) else f"{v:g}"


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
        figures = {**out[slug]["size"], **WORDS.get(slug, lambda r: {})(r)}
        quoted = {k for s in captions.stops(slug) for k in captions.HOLE.findall(s["text"])}
        out[slug]["words"] = {k: say(figures[k]) for k in sorted(quoted)}
        if slug in SHAPES:
            out[slug]["shape"] = SHAPES[slug](r)
    for slug, g in GATHERINGS.items():
        size = newyork.size()
        quoted = {k for s in captions.stops(slug) for k in captions.HOLE.findall(s["text"])}
        out[slug] = {
            "name": g.name, "by": g.by, "dates": g.dates, "part": "Together",
            "page": g.page.removesuffix(".md") + "/", "latitude": g.latitude, "size": size,
            "words": {k: say(size[k]) for k in sorted(quoted)}, "shape": newyork.shape(),
        }  # fmt: skip
    return out


def write(path: Path = FILE) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = ",\n".join(
        f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in facts().items()
    )
    path.write_text(f"{{\n{text}\n}}\n", encoding="utf-8")
