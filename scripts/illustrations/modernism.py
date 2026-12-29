"""Part V. The modernist scale."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, ccw, lift, ngon, rect, sun
from .view import Ortho

# --- Plan Voisin ------------------------------------------------------------

REACH = 165.0  # a tower from tip to tip, measured from the plan of 1925
ROW = 330.0  # rows of towers, south to north; columns are 400 m apart

# columns and rows of the eighteen towers, west to east and south to north
TOWERS = [
    *((c, r) for r in (0, 1) for c in range(4)),
    *((c, 2) for c in range(4)),
    (0, 3), (3, 3), (1, 4), (2, 4), (1, 5), (2, 5),
]  # fmt: skip


def _cruciform(c: P2) -> list[P2]:
    """Four arms with three bays a side, so that every office sees the sky."""
    s, b, e = 0.0415, 0.0935, 0.125
    side = [(0.082, s)]
    for i in range(3):
        u = 0.105 * (i + 1)
        side += [(u, s), (u + 0.014, b), (u + 0.086, b), (u + 0.1, s)]
    side += [(0.45, s), (0.45, e), (0.5, e)]
    arm = [*((u, -v) for u, v in side), *reversed(side)]
    out = []
    for k in range(4):
        ca, sa = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
        out += [(c[0] + (u * ca - v * sa) * REACH, c[1] + (u * sa + v * ca) * REACH) for u, v in arm]
    return ccw(out)


def _spot(rec: Record, col: float, row: float) -> P2:
    """Where a tower stands. The artery passes between rows 1 and 2."""
    return ((col - 1.5) * rec.size["spacing"], (row - 1.5) * ROW + (90 if row > 1 else -90))


@model("plan-voisin")
def voisin(rec: Record) -> Model:
    m = Model()
    h, gap = rec.size["height"], rec.size["spacing"]
    for col, row in TOWERS:
        c = _spot(rec, col, row)
        plan = _cruciform(c)
        m.prism(plan, 0, h)
        for k in range(1, 6):
            m.line(lift(plan, h * k / 6, close=True), "x")
    x0, x1 = -2.45 * gap, 2.45 * gap
    y0, y1 = _spot(rec, 0, -0.55)[1], _spot(rec, 0, 5.55)[1]
    for x in (-2, -1, 0, 1, 2):  # streets at ground level
        for d in (-25, 25):
            m.line([(x * gap + d, y0, 0.2), (x * gap + d, y1, 0.2)], "x")
    for r in (-0.5, 0.5, 2.5, 3.5, 4.5, 5.5):
        y = _spot(rec, 0, r)[1]
        for d in (-20, 20):
            m.line([(x0, y + d, 0.2), (x1, y + d, 0.2)], "x")
    for d in (-60, 60):  # the great artery, with its raised motor road
        m.line([(x0 - 260, d, 0.2), (x1 + 260, d, 0.2)], "e")
    m.box((0, 0), x1 - x0 + 520, 40, 5, 7)
    m.box((0, 0), 230, 170, 7, 10)  # over the central station

    def redent(x: float, y: float, steps: int, turn: int) -> None:
        """Housing six double storeys high, stepping in and out of the park."""
        pts, d = [(x, y)], [(1, 0), (0, 1), (1, 0), (0, -1)]
        for i in range(steps):
            u, v = d[i % 4]
            p = pts[-1]
            pts.append((p[0] + 95 * (u if turn else v), p[1] + 95 * (v if turn else u)))
        for p, q in zip(pts, pts[1:]):
            c = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            m.box(c, abs(q[0] - p[0]) + 16, abs(q[1] - p[1]) + 16, 0, 36, style="f")

    for y in (_spot(rec, 0, 4)[1] - 40, _spot(rec, 0, 5)[1] - 40):
        redent(-2.35 * gap, y, 9, 1)
        redent(1.28 * gap, y, 9, 1)
    rnd = random.Random(1925)
    spots = [_spot(rec, *t) for t in TOWERS]
    while len(m.trees) < 230:
        x, y = rnd.uniform(-2, 2) * gap, rnd.uniform(y0, y1)
        if abs(y) < 90 or min(math.dist((x, y), s) for s in spots) < 100:
            continue
        if min(abs(x - k * gap) for k in range(-2, 3)) > 40:
            if not (y > _spot(rec, 0, 3.6)[1] and abs(x) > 1.1 * gap):
                m.tree((x, y), 18)
    return m


def _old_paris(m: Model, x0: float, x1: float, y0: float, y1: float, seed: int, keep=lambda x, y: True) -> None:
    rnd = random.Random(seed)
    y = y0
    while y < y1:
        dy = rnd.uniform(50, 80)
        x = x0
        while x < x1:
            dx = rnd.uniform(55, 110)
            if keep(x + dx / 2, y + dy / 2):
                plan = rect((x + dx / 2, y + dy / 2), dx - 12, dy - 12, rnd.uniform(-3, 3))
                m.prism(plan, 0, rnd.uniform(16, 24), style="cf")
            x += dx
        y += dy


@sheets("plan-voisin")
def voisin_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Paris, the Right Bank")
    scene = Model()
    scene.extend(m)
    y0 = _spot(rec, 0, -0.62)[1]
    _old_paris(scene, -1050, 1050, y0 - 330, y0 - 40, 7, lambda x, y: math.hypot(x - 620, y - y0 + 190) > 120)
    _old_paris(scene, 1000, 1330, y0 - 40, 1500, 8, lambda x, y: abs(y) > 90)
    scene.extend(refs.notre_dame((620, y0 - 190), 25))
    v = s.view(scene, Ortho(-24, 40, 0.212, (0, 150, 0), (352, 268)), sun=sun(48.9, 8, 9.2))
    a, b = _spot(rec, 1, 0), _spot(rec, 2, 0)
    h = rec.size["height"]
    s.dim(v, (*a, 0), (*b, 0), (13, 40), "spacing", side=-1)
    q = (*_spot(rec, 3, 0), 0.0)
    s.dim(v, (q[0], q[1], 0), (q[0], q[1], h), (74, 0), "height", side=-1)
    s.note(v, "Housing, in\nstepped blocks", 44, 92, (-2.1 * 400, _spot(rec, 0, 4)[1], 36))
    s.note(v, "East–west artery", 44, 236, (-1050, -61, 0))
    s.note(v, "Notre-Dame", 610, 452, (620 + 10, y0 - 186, 80), "start")
    return [s]


# --- Mile-High --------------------------------------------------------------


# Measured from Wright's plan at the base and his three elevations. The tower is
# one straight taper; what goes up plumb comes out through its leaning faces.
KITE = {"prow": -88.0, "corner": (61.0, 17.7), "nose": 53.3}
TAPER = {"from": 37.5, "tip": 0.067, "about": -15.0, "nose_end": 1205.0}
LIFTS = {
    "x": (14.6, 29.0),
    "y": (-36.2, -28.7, -22.5, -16.0, -4.0),  # each bank's own strip of the wall
    "floors": (868.0, 1021.0, 1203.0, 1376.0),  # the last floor each one serves
    "parapet": 30.0,
    "last": {"x": (10.0, 14.6), "y": (-20.0, -10.0), "tops": (1609.0, 1563.0)},  # west, east
}
GARDEN = {"nose": 35.2, "slope": 1.377, "top": 1013.0}  # a sharp prow out of the blunt nose
BALCONIES = ((1368.0, 13.0, 33.0), (1602.0, 4.5, 30.0))  # height, half its width, its bracket
BASE = {
    "levels": 5, "drop": 7.5, "walk": 5.5, "tread": 15.3,
    "park": ((-62.2, 8.5), (-166.8, 36.5), (-12.7, -225.5), (-12.0, -94.0)),  # west side
    "deck": ((-8.4, 137.5), (-158.8, 51.0), (-88.0, 36.0), (-8.4, 84.0)),
    "ramps": (((61.0, 16.2), (170.0, 49.0)), ((0.0, 53.3), (0.0, 153.0)), ((-61.0, 16.2), (-170.0, 49.0)), ((0.0, -86.0), (0.0, -238.0))),
    "wide": 14.0,
}  # fmt: skip


def _drawn_in(z: float, top: float) -> float:
    """How far the plan has closed on its vanishing point at this height."""
    k = (z - TAPER["from"]) / (top - TAPER["from"])
    return 1 - (1 - TAPER["tip"]) * min(max(k, 0.0), 1.0)


def _kite(k: float) -> list[P2]:
    """The plan: a 60° prow to the south, a blunt 120° nose to the north."""
    (cx, cy), o = KITE["corner"], TAPER["about"]
    return [(x * k, o + (y - o) * k) for x, y in ((0, KITE["prow"]), (cx, cy), (0, KITE["nose"]), (-cx, cy))]


def _meets(x: float, y: float, top: float) -> float:
    """The height at which a plumb line comes out through a long face."""
    o, run = TAPER["about"], KITE["corner"][0] / (KITE["corner"][1] - KITE["prow"])
    k = (abs(x) / run - y + o) / (o - KITE["prow"])
    return TAPER["from"] + (1 - k) / (1 - TAPER["tip"]) * (top - TAPER["from"])


@model("mile-high")
def illinois(rec: Record) -> Model:
    m = Model()
    h = rec.size["height"]
    drop, n = BASE["drop"], BASE["levels"]
    deck = n * drop

    # terraces of cars on the long sides, landing decks on the short ones
    for e in (-1, 1):
        a, b, c, d = [(-e * x, y) for x, y in BASE["park"]]
        for i in range(n):
            def at(p: P2, q: P2, k: float) -> P2:
                return (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)

            m.prism([at(a, b, i / n), at(a, b, (i + 1) / n), at(d, c, (i + 1) / n), at(d, c, i / n)], 0, deck - drop * i)
        m.prism([(-e * x, y) for x, y in BASE["deck"]], 0, deck - drop)
    for (x0, y0), (x1, y1) in BASE["ramps"]:
        run = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (y1 - y0) / run * BASE["wide"] / 2, -(x1 - x0) / run * BASE["wide"] / 2
        lo = [(x0 + ux, y0 + uy, 0), (x0 - ux, y0 - uy, 0), (x1 - ux, y1 - uy, 0), (x1 + ux, y1 + uy, 0)]
        m.loft([lo, [(x, y, deck if i < 2 else 1.0) for i, (x, y, _) in enumerate(lo)]])
    m.prism(_kite(1.09), 0, deck)

    def plan(z: float) -> list[P2]:
        p = _kite(_drawn_in(z, h))
        return p if z < TAPER["nose_end"] - 0.5 else [p[0], p[1], p[3]]

    end = TAPER["nose_end"]
    m.loft([lift(_kite(_drawn_in(z, h)), z) for z in (deck, end)])
    m.loft([lift(plan(z), z) for z in (end, h - 0.5)])

    # the lifts go up plumb, so the faces lean away from them
    (x0, x1), ys = LIFTS["x"], LIFTS["y"]
    for e in (-1, 1):
        for lo, hi, top in zip(ys, ys[1:], LIFTS["floors"]):
            m.prism([(e * x0, lo), (e * x1, lo), (e * x1, hi), (e * x0, hi)], deck, top)
            m.prism([(e * (x1 - 4.4), lo), (e * x1, lo), (e * x1, lo + 4.4), (e * (x1 - 4.4), lo + 4.4)], top, top + LIFTS["parapet"])
        foot = [(e * x1, y, _meets(x1, y, h)) for y in ys]
        m.line([(e * x0, ys[0], _meets(x0, ys[0], h)), *foot], "e")
    (x0, x1), (y0, y1) = LIFTS["last"]["x"], LIFTS["last"]["y"]
    for e, top in zip((-1, 1), LIFTS["last"]["tops"]):
        m.prism([(e * x0, y0), (e * x1, y0), (e * x1, y1), (e * x0, y1)], LIFTS["floors"][-1] - 40, top)

    # the gardens
    nose, slope, top = GARDEN["nose"], GARDEN["slope"], GARDEN["top"]
    cx, cy = plan(top)[1]
    m.prism([(0, nose), (-cx, nose - cx * slope), (cx, nose - cx * slope)], 300, top)
    for z, half, bracket in BALCONIES:
        back = plan(z)[1][1] - 1
        rim = [(half, back), (0, back + half * 0.8), (-half, back)]
        m.loft([[(0, back, z - bracket)] * 3, lift(rim, z)])

    m.line([(0, -19.0, h - 0.5), (0, -19.0, h + 122)], "e")
    for i in range(1, 44):  # every twelfth floor
        z = deck + (h - deck) * i / 44
        m.line(lift(plan(z), z, close=True), "x")
    return m


@sheets("mile-high")
def illinois_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Chicago, by the lake")
    scene = Model()
    scene.extend(m)
    g = 230.3 / 2
    scene.extend(refs.empire((520, 60)))
    scene.extend(refs.eiffel((880, 90)))
    scene.prism([(1220 - g, -g), (1220 + g, -g), (1220 + g, g), (1220 - g, g)], 0, 139, top=0, style="c")
    h = rec.size["height"]
    v = s.view(scene, Ortho(-30, 5, 0.206, (0, 0, 0), (216, 422)), sun=sun(41.9, 10, 9.6))
    s.dim(v, (0, 0, 0), (0, 0, h), (-104, 0), "height")
    s.note(v, "Lift shafts end where\ntheir passengers do", 330, 190, (17, -40, 1360))
    s.note(v, "Aerial", 300, 78, (0, 0, h + 100))
    s.note(v, "Empire State\nBuilding", 322, 292, (520, 60, 441))
    s.note(v, "Eiffel Tower", 410, 340, (880, 90, 328))
    s.note(v, "Great\nPyramid", 500, 362, (1220, 0, 138))
    return [s]


# --- Broadacre --------------------------------------------------------------


# Read off the plan published in 1935, as fractions of its side from the top left.
ACRES = {
    "roads": {"x": (0.25, 0.865), "y": (0.21, 0.74)},
    "arterial": (0.925, 0.945),
    "field": (0.875, 0.42, 0.91, 0.55),
    "lake": (0.19, 0.35, 0.055, 0.125),
    "seat": (0.19, 0.205),
    "towers": ((0.33, 0.12), (0.6, 0.13), (0.34, 0.86), (0.72, 0.87)),
    "stadium": (0.19, 0.56),
    "temple": (0.42, 0.94),
    "school": (0.478, 0.27, 0.502, 0.047),
    "orchards": (0.705, 0.265, 0.0082, 0.0148),
    "hills": (0.115, 0.865, 0.115),
    "families": 1400,
}  # fmt: skip


@model("broadacre")
def broadacre(rec: Record) -> Model:
    m = Model()
    size = rec.size["side"]
    acre_x, acre_y = size / 40, size / 64  # 264 by 165 ft

    def at(x: float, y: float) -> P2:
        """From fractions of the published plan, whose origin is top left."""
        return ((x - 0.5) * size, (0.5 - y) * size)

    def strip(x0: float, y0: float, x1: float, y1: float, z: float, **kw) -> None:
        a, b = at(x0, y0), at(x1, y1)
        m.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), abs(b[0] - a[0]), abs(b[1] - a[1]), 0, z, **kw)

    q = size / 2
    m.line([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0), (-q, -q, 0)], "o")
    for x in ACRES["roads"]["x"]:
        strip(x - 0.004, 0, x + 0.004, 1, 0.5, style="e")
    for y in ACRES["roads"]["y"]:
        strip(0, y - 0.004, 1, y + 0.004, 0.5, style="e")
    for i in range(1, 8):  # lesser roads
        if i not in (2, 7):
            m.line([(*at(i / 8, 0), 0), (*at(i / 8, 1), 0)], "x")
            m.line([(*at(0, i / 8), 0), (*at(0.905, i / 8), 0)], "x")
    strip(ACRES["arterial"][0], 0, ACRES["arterial"][1], 1, 7)  # the arterial, with lorries beneath
    m.line([(*at(0.935, 0), 9), (*at(0.935, 1), 9)], "o")
    for i in range(24):
        y = 0.02 + 0.04 * i
        strip(0.952, y, 0.972, y + 0.028, 8, style="f")
        if i % 3:
            strip(0.89, y, 0.912, y + 0.022, 9, style="f")
    strip(*ACRES["field"], 3, style="f")  # the aerotor field
    lx, ly, rx, ry = ACRES["lake"]
    lake = [at(lx + rx * math.cos(a) * (1 + 0.16 * math.sin(3 * a)), ly + ry * math.sin(a)) for a in (TAU * i / 40 for i in range(40))]
    for k in (1.0, 0.9, 0.78):
        c = at(lx, ly)
        m.line(lift([(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in lake], 0.3, close=True), "e" if k == 1 else "x")
    stream = [at(0.245 + 0.07 * i, 0.29 - 0.028 * i + 0.012 * math.sin(i * 1.7)) for i in range(11)]
    m.line(lift(stream, 0.3), "f")
    c = at(*ACRES["seat"])  # the county seat, the one tall building
    for d in (-12, 12):
        m.box((c[0] + d, c[1] + 24), 14, 40, 0, 96)
    m.box((c[0], c[1] + 24), 70, 70, 0, 12)
    for x, y in ACRES["towers"]:
        m.prism(ngon(at(x, y), 11, 4, 20), 0, 52)
    m.lathe([(118, 0), (183, 0), (183, 20), (170, 20), (118, 3)], at(*ACRES["stadium"]), 40)  # stadium
    m.prism(ngon(at(*ACRES["temple"]), 62, 6), 0, 16)
    m.prism(ngon(at(*ACRES["temple"]), 34, 6), 16, 34, top=0.4)
    for i in range(9):  # the school group, along its pool
        strip(0.478, 0.27 + 0.047 * i, 0.502, 0.297 + 0.047 * i, 6 + 5 * (i % 3 == 1), style="f")
    strip(0.507, 0.27, 0.515, 0.69, 0.4, style="e")
    for i in range(18):  # orchards in rows
        for j in range(30):
            m.tree(at(0.705 + 0.0082 * i, 0.265 + 0.0148 * j), 11)
    for k in range(5):  # the hills
        r = 0.115 - 0.021 * k
        hill = [at(0.115 + r * math.cos(a) * (1 + 0.1 * math.sin(2 * a + k)), 0.865 + r * math.sin(a)) for a in (TAU * i / 36 for i in range(36))]
        m.line(lift(hill, 0.3 + 9 * k, close=True), "f")
    rnd = random.Random(1935)
    taken = [
        (0.24, 0.0, 0.26, 1), (0.85, 0, 1, 1), (0.0, 0.2, 1, 0.22), (0, 0.73, 1, 0.75), (0.12, 0.17, 0.26, 0.64),
        (0.47, 0.24, 0.53, 0.72), (0.695, 0.25, 0.86, 0.71), (0, 0.73, 0.25, 1), (0.38, 0.9, 0.46, 0.98),
    ]  # fmt: skip
    homes = 0
    for i in range(40):
        for j in range(64):
            fx, fy = (i + 0.5) / 40, (j + 0.5) / 64
            if any(a <= fx <= c_ and b <= fy <= d for a, b, c_, d in taken) or rnd.random() < 0.18:
                continue
            x, y = at(fx, fy)
            if homes < ACRES["families"] and rnd.random() < 0.8:
                homes += 1
                px, py = x + rnd.uniform(-22, 22), y + rnd.uniform(-10, 10)
                m.box((px, py), 22, 9, 0, 4.5, 90 * rnd.randrange(2), style="f")
                if rnd.random() < 0.25:
                    m.tree((px + 18, py - 6), 11)
            if rnd.random() < 0.3:  # a ploughed acre
                for k in range(1, 4):
                    v = y - acre_y / 2 + acre_y * k / 4
                    m.line([(x - acre_x * 0.45, v, 0.1), (x + acre_x * 0.45, v, 0.1)], "x")
    return m


@sheets("broadacre")
def broadacre_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "North at the top left")
    v = s.view(m, Ortho(-32, 40, 0.133, (0, 0, 0), (356, 256)), sun=sun(40, 8, 9.0))
    size = rec.size["side"]

    def at(x: float, y: float, z: float = 0.0) -> V:
        return ((x - 0.5) * size, (0.5 - y) * size, z)

    s.dim(v, at(0, 1), at(1, 1), (0, 22), "side", side=-1)
    s.note(v, "Arterial road\nand factories", 590, 150, at(0.935, 0.3, 9))
    s.note(v, "School", 300, 74, at(0.49, 0.332, 11))
    s.note(v, "County seat", 60, 130, at(0.19, 0.19, 96))
    s.note(v, "Stadium", 52, 330, at(0.147, 0.56, 20))
    s.note(v, "Orchards", 600, 400, at(0.8, 0.66, 5))
    return [s]
