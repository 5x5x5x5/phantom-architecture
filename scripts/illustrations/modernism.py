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


def _kite(k: float, nose: float = 1.0) -> list[P2]:
    """The plan: a 60° prow to the south, a blunt 120° nose to the north."""
    return [(0, -88 * k), (61 * k, 17.7 * k), (0, 17.7 * k + 35.6 * k * nose), (-61 * k, 17.7 * k)]


@model("mile-high")
def illinois(rec: Record) -> Model:
    m = Model()
    h = rec.size["height"]
    for i in range(5):  # terraces of parking and entrances
        m.prism(_kite(2.75 - 0.32 * i), 9 * i, 9 * (i + 1))
    for x, y, a in ((-1, -1, 30), (1, -1, -30), (-1, 1, -45), (1, 1, 45)):
        c = (x * 128, -40 if y < 0 else 78)
        m.box(c, 34, 120, 0, 10, a, style="f")

    def at(z: float) -> float:  # how far the plan has drawn in at this height
        return 1.0 - 0.545 * min((z - 45) / 955, 1.0)

    def lower(z: float) -> list[P2]:
        return _kite(at(z), 1.0)

    m.loft([lift(lower(z), z) for z in (45, 1000)])
    m.loft([lift(_kite(0.452, 0.35), 1000), lift(_kite(0.44, 0.35), 1372)])
    m.loft([lift(_kite(0.23, 0.6), 1372), lift(_kite(0.16, 0.6), h - 30), lift(_kite(0.05, 0.6), h)])
    m.line([(0, 0, h), (0, 0, h + 122)], "e")
    # lift shafts ride up the faces and stop, each at the last floor it serves
    for (x, y), top in (((-0.62, -0.02), 896), ((0.62, -0.02), 1061), ((-0.36, -0.42), 1234), ((0.36, -0.42), 1402), ((0, 0.24), 1576)):
        lo, hi = at(45), 0.455
        rings = []
        for z, k in ((45, lo), (1000, hi), (top, hi)) if top > 1000 else ((45, lo), (top, at(top))):
            rings.append(lift(rect((x * 61 * k * 1.12, y * 88 * k * 1.06), 15, 15, 30 if x < 0 else -30), z))
        m.loft(rings)
    for i in range(1, 44):  # every twelfth floor
        z = 45 + (h - 45) * i / 44
        plan = lower(z) if z < 1000 else _kite(0.445, 0.35) if z < 1372 else _kite(0.23 - 0.07 * (z - 1372) / (h - 1402), 0.6)
        if z < h - 35:
            m.line(lift(plan, z, close=True), "x")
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
    for x in (0.25, 0.865):
        strip(x - 0.004, 0, x + 0.004, 1, 0.5, style="e")
    for y in (0.21, 0.74):
        strip(0, y - 0.004, 1, y + 0.004, 0.5, style="e")
    for i in range(1, 8):  # lesser roads
        if i not in (2, 7):
            m.line([(*at(i / 8, 0), 0), (*at(i / 8, 1), 0)], "x")
            m.line([(*at(0, i / 8), 0), (*at(0.905, i / 8), 0)], "x")
    strip(0.925, 0, 0.945, 1, 7)  # the arterial, with lorries beneath
    m.line([(*at(0.935, 0), 9), (*at(0.935, 1), 9)], "o")
    for i in range(24):
        y = 0.02 + 0.04 * i
        strip(0.952, y, 0.972, y + 0.028, 8, style="f")
        if i % 3:
            strip(0.89, y, 0.912, y + 0.022, 9, style="f")
    strip(0.875, 0.42, 0.91, 0.55, 3, style="f")  # the aerotor field
    lake = [at(0.19 + 0.055 * math.cos(a) * (1 + 0.16 * math.sin(3 * a)), 0.35 + 0.125 * math.sin(a)) for a in (TAU * i / 40 for i in range(40))]
    for k in (1.0, 0.9, 0.78):
        c = at(0.19, 0.35)
        m.line(lift([(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in lake], 0.3, close=True), "e" if k == 1 else "x")
    stream = [at(0.245 + 0.07 * i, 0.29 - 0.028 * i + 0.012 * math.sin(i * 1.7)) for i in range(11)]
    m.line(lift(stream, 0.3), "f")
    c = at(0.19, 0.205)  # the county seat, the one tall building
    for d in (-12, 12):
        m.box((c[0] + d, c[1] + 24), 14, 40, 0, 96)
    m.box((c[0], c[1] + 24), 70, 70, 0, 12)
    for x, y in ((0.33, 0.12), (0.6, 0.13), (0.34, 0.86), (0.72, 0.87)):
        m.prism(ngon(at(x, y), 11, 4, 20), 0, 52)
    m.lathe([(118, 0), (183, 0), (183, 20), (170, 20), (118, 3)], at(0.19, 0.56), 40)  # stadium
    m.prism(ngon(at(0.42, 0.94), 62, 6), 0, 16)
    m.prism(ngon(at(0.42, 0.94), 34, 6), 16, 34, top=0.4)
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
            if homes < 1400 and rnd.random() < 0.8:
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
