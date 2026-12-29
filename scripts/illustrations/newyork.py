"""New York with everything in the catalog that was proposed for it, or shown there.

Where each thing stands is written here once, for the plan and for the flight.
Metres east and north of a point half way from river to river on 42nd Street,
which is the origin of the city plans ``midtown.json`` and ``lower.json``.
"""

from __future__ import annotations

import base64
import json
import math
import struct
from collections.abc import Iterator

from records import GATHERINGS, ROOT, Record, load

from .sheet import Sheet
from .solid import P2, ngon

DATA = ROOT / "docs" / "fly" / "data"
G = GATHERINGS["new-york"]
GRID = math.radians(29)  # how far the avenues lean from north

HOTEL = (-2390, -4786)  # the blocks later cleared for the World Trade Center
TURN = -0.226  # the streets there
# In the river: metres along the streets from Sixth Avenue, metres up the avenues
# from 42nd Street, and which way the snout points, from up the avenues.
BERTHS = [[-2370, 20, math.pi], [-2610, 330, math.pi + 0.32], [-2340, -385, math.pi - 0.08], [-2640, -90, -0.1], [-2560, -640, math.pi + 0.12]]  # fmt: skip
# Superstudio gave the squares no size, but Frassinelli did say what 30 m would make:
# "30 m and you had a city". Half the width, the height, the clearance over water and
# the gap are counted in those.
MONUMENT = {"square": 30, "mid": [-2125, -5330], "turn": -0.3, "half": 11, "high": 5, "under": 2, "gap": [-13, 9, 8]}  # fmt: skip


def size() -> dict[str, float]:
    rec = load()
    return {
        "hotel": rec["hotel-attraction"].size["height"],
        "dome": rec["dome-over-manhattan"].size["height"],
        "city": rec["walking-city"].assumed["length"],
        "square": MONUMENT["square"],
    }


def shape() -> dict:
    berths = [[a, b, round(turn, 5)] for a, b, turn in BERTHS]
    return {"hotel": HOTEL, "berths": berths, "monument": {k: v for k, v in MONUMENT.items() if k != "square"}}


# --- the plan ------------------------------------------------------------------------

S = 0.0615  # sheet units to a metre
WIDE, HIGH = 720, 388
AVENUES = [-1071, -796, -522, -248, 26, 338, 492, 804, 960, 1176]


def _turned(x: float, y: float) -> tuple[float, float]:
    """The same place along the streets and up the avenues."""
    c, s = math.cos(GRID), math.sin(GRID)
    return x * c - y * s, x * s + y * c


def _on(x: float, y: float) -> P2:
    """Its place on the sheet, with the avenues running to the right."""
    a, b = _turned(x, y)
    return (b + 9350) * S, (a + 3720) * S


def _street(a: float, b: float) -> P2:
    return (b + 9350) * S, (a + 3720) * S


def _clip(run: list[P2]) -> list[list[P2]]:
    """The parts of a line that are on the sheet."""
    out: list[list[P2]] = [[]]
    for p, q in zip(run, run[1:]):
        t0, t1 = 0.0, 1.0
        for k, top in ((0, WIDE), (1, HIGH)):
            d = q[k] - p[k]
            if not d:
                if not 0 <= p[k] <= top:
                    t1 = -1
                continue
            u, v = sorted(((0 - p[k]) / d, (top - p[k]) / d))
            t0, t1 = max(t0, u), min(t1, v)
        if t0 >= t1:
            continue
        at = lambda t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)  # noqa: B023, E731
        if out[-1] and math.dist(out[-1][-1], at(t0)) > 0.05:
            out.append([])
        out[-1] += [at(t1)] if out[-1] else [at(t0), at(t1)]
    return [r for r in out if len(r) > 1]


def _thin(ring: list[P2], least: float = 0.8) -> list[P2]:
    out = ring[:1]
    for p in ring[1:-1]:
        if math.dist(p, out[-1]) > least:
            out.append(p)
    return [*out, ring[-1]]


def _water(rings: list[list[P2]], gap: float = 3.4) -> list[list[P2]]:
    """Level lines wherever there is no land."""
    out = []
    for k in range(1, int(HIGH / gap) + 1):
        y = k * gap + 0.013
        cuts = [0.0, float(WIDE)]
        for ring in rings:
            for (ax, ay), (bx, by) in zip(ring, [*ring[1:], ring[0]]):
                if (ay > y) != (by > y):
                    cuts.append((bx - ax) * (y - ay) / (by - ay) + ax)
        cuts = sorted(c for c in cuts if 0 <= c <= WIDE)
        for a, b in zip(cuts, cuts[1:]):
            if b - a > 3 and not any(_inside(((a + b) / 2, y), ring) for ring in rings):
                out.append([(a + 1, y), (b - 1, y)])
    return out


def _tall(name: str, over: float) -> Iterator[list[P2]]:
    """The outlines of the buildings above some height."""
    plan = json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))
    raw = base64.b64decode(plan["solids"])
    v, q, i = struct.unpack(f"<{len(raw) // 2}h", raw), plan["quarter"], 0
    while i < len(v):
        height, rings = v[i] / q, v[i + 3]
        i += 4
        for k in range(rings):
            x = y = 0
            ring = []
            for j in range(v[i]):
                x, y = x + v[i + 1 + 2 * j], y + v[i + 2 + 2 * j]
                ring.append(_on(x / q, y / q))
            if height > over and not k:
                yield ring
            i += 1 + 2 * v[i]


def sheets() -> list[Sheet]:
    page = Record(slug=G.slug, part=1, order=0, name=G.name, short=G.name, year=0, by="", header={}, chip="", caption="", size={})  # fmt: skip
    s = Sheet(page, "Plan", slug=G.slug, title=G.name, frame=False, h=HIGH, w=WIDE)
    rec = load()

    # the city as it is
    land = json.loads((DATA / "midtown.json").read_text(encoding="utf-8"))["land"]
    rings = [[_on(*p) for p in zip(r[0][::2], r[0][1::2])] for r in land]
    s.path("cf", _water(rings))
    for ring in rings:
        s.path("e", _clip(_thin([*ring, ring[0]])))
    isle = next(r for r in rings if _inside(_street(26, 0), r))
    streets = [((a, -2110), (a, 1385 if -400 < a < 300 else 2400)) for a in AVENUES]
    streets += [((-1900, b), (1700, b)) for b in (-2140, -1450, -590, 26, 1223, 1385)]
    for p, q in streets:
        steps = [_street(p[0] + (q[0] - p[0]) * i / 200, p[1] + (q[1] - p[1]) * i / 200) for i in range(201)]
        run: list[P2] = []
        for at in [*steps, (-1.0, -1.0)]:
            if _inside(at, isle):
                run.append(at)
            elif run:
                s.path("x", _clip([run[0], run[-1]]))
                run = []
    s.path("f", _clip([_street(*p) for p in ((-478, 2400), (-478, 1392), (310, 1392), (310, 2400))]))
    for ring in (*_tall("lower", 50), *_tall("midtown", 75)):
        if all(0 < x < WIDE and 0 < y < HIGH for x, y in ring):
            s.path("solid", [ring], close=True)

    # what was proposed for it
    r = rec["dome-over-manhattan"].size["diameter"] / 2
    s.path("a", _clip([_on(*p) for p in [*ngon((0, 0), r, 120), ngon((0, 0), r, 120)[0]]]))
    inn = rec["hotel-attraction"].size
    c, d = math.cos(TURN), math.sin(TURN)
    oval = [(inn["width"] / 2 * math.cos(t), inn["length"] / 2 * math.sin(t)) for t in (math.tau * i / 24 for i in range(24))]
    s.path("cut", [[_on(HOTEL[0] + x * c - y * d, HOTEL[1] + x * d + y * c) for x, y in oval]], close=True)
    long = rec["walking-city"].assumed["length"]
    for a, b, turn in BERTHS:
        hull = [(long / 2 * math.copysign(abs(math.cos(t)) ** 0.5, math.cos(t)), long * 0.17 * math.copysign(abs(math.sin(t)) ** 0.5, math.sin(t))) for t in (math.tau * i / 28 for i in range(28))]
        s.path("cut", [[_street(a + x * math.sin(turn) + y * math.cos(turn), b + x * math.cos(turn) - y * math.sin(turn)) for x, y in hull]], close=True)
    u, half, (g0, g1, gq) = MONUMENT["square"], MONUMENT["half"], MONUMENT["gap"]
    mc, ms = math.cos(MONUMENT["turn"]), math.sin(MONUMENT["turn"])

    def along(p: float, q: float) -> P2:
        x0, y0 = MONUMENT["mid"]
        return _on(x0 + u * (p * mc - q * ms), y0 + u * (p * ms + q * mc))

    for q in (-half, half):
        s.path("a", _clip([along(-400, q), along(400, q)]))
    s.path("a", [[along(*p) for p in ((g0, -gq), (g1, -gq), (g1, gq), (g0, gq))]], close=True)
    for p in range(-240, 240, 2):
        for a, b in [(-half, -gq), (gq, half)] if g0 <= p <= g1 else [(-half, half)]:
            s.path("ax", _clip([along(p, a), along(p, b)]))

    # words
    for text, x, y, lead in (
        ("Dome over\nManhattan", *_street(-1000, 560), None),
        ("Walking City", *_street(-3330, -160), None),
        ("Hotel\nAttraction", *_street(-1120, -4700), (_street(-820, -4760), _street(110, -5290))),
        ("Continuous\nMonument", *_street(-2250, -7150), None),
    ):
        if lead:
            s.path("g", [list(lead)])
        s.note(None, text, x, y, anchor="middle")
    for text, a, b in (("New Jersey", -3300, -3300), ("Hudson", -1900, -2900), ("East River", 2010, -330), ("Brooklyn", 2450, -6050), ("Upper Bay", -150, -7750)):
        s.note(None, text, *_street(a, b), anchor="middle")
    s.path("c", [[(24, 26), (24 + 1000 * S, 26)], *([(x, 23), (x, 29)] for x in (24, 24 + 1000 * S))])
    nx, ny = math.cos(GRID), -math.sin(GRID)  # north
    x0, y0 = 106, 28
    tip = (x0 + 30 * nx, y0 + 30 * ny)
    s.path("c", [[(x0, y0), tip], [(tip[0] - 7 * nx - 3 * ny, tip[1] - 7 * ny + 3 * nx), tip, (tip[0] - 7 * nx + 3 * ny, tip[1] - 7 * ny - 3 * nx)]])
    for text, x, y in (("1 km", 24 + 500 * S, 20), ("N", tip[0] + 9, tip[1] + 3)):
        s.marks.append(f'<g class="d"><text x="{x:.1f}" y="{y:.1f}" text-anchor="middle">{text}</text></g>')
    return [s]


def _inside(p: P2, ring: list[P2]) -> bool:
    odd = False
    for (ax, ay), (bx, by) in zip(ring, [*ring[1:], ring[0]]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            odd = not odd
    return odd


__all__ = ["BERTHS", "shape", "sheets", "size"]
