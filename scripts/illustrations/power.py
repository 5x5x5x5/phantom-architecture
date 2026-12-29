"""Part VI. Monuments of power."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, ngon, rect, ring, sun
from .view import Ortho

# --- Palace of the Soviets ------------------------------------------------------

# width and top of each stage: three square terraces, a low drum, then cylinders
SQUARE = [(264.0, 21.5), (242.0, 50.0), (205.0, 68.0), (170.0, 84.0)]
ROUND = [(149.0, 105.0), (125.5, 142.0), (78.0, 203.0), (53.0, 283.0), (43.5, 315.0)]
RIBS = (0, 44, 36, 28, 0)  # round each cylinder


def _lenin(m: Model, z0: float) -> None:
    """The statue: a coat, a raised arm and a head, 100 m from boot to crown."""

    def oval(cx: float, cy: float, rx: float, ry: float, z: float) -> list[V]:
        return [(x, y, z0 + z) for x, y in ngon((cx, cy), rx, 14, 0, ry)]

    for x, y in ((-6, 1), (6, -3)):
        m.loft([oval(x, y - 2, 4.6, 7, 0), oval(x, y, 4.4, 5, 4), oval(x, y, 5, 5, 30)], soft=True)
    m.loft(
        [oval(0, -1, 14, 10, 24), oval(0, 0, 11.5, 8.5, 48), oval(0, 0, 13, 8.6, 62),
         oval(0, 0, 15.4, 8.2, 74), oval(0, 0, 13, 7, 80), oval(0, 0, 5, 5, 84), oval(0, -0.6, 4.6, 4.8, 86)],
        soft=True,
    )  # fmt: skip
    m.revolve([(3.4, z0 + 85), (5.6, z0 + 89), (6.2, z0 + 94), (4.6, z0 + 98.6), (0, z0 + 100)], (0, -1), 12)
    m.tube((-13, 0, z0 + 76), (-25, -8, z0 + 84), 4.6, 3.8, n=10)
    m.tube((-25, -8, z0 + 84), (-39, -16, z0 + 95), 3.8, 2.4, n=10)
    m.tube((14, 0, z0 + 75), (17.5, -2, z0 + 56), 4.6, 4.0, n=10)
    m.tube((17.5, -2, z0 + 56), (11, -11, z0 + 48), 4.0, 2.8, n=10)
    m.line([oval(0, 0, 12, 9.4, z)[10] for z in (25, 40, 56, 70)], "f")


@model("palace-of-soviets")
def palace(rec: Record) -> Model:
    m = Model()
    deep = 0.0
    for k, (w, z1) in enumerate(SQUARE):
        z0 = SQUARE[k - 1][1] if k else 0.0
        long = w + (150 if k == 0 else 118 if k == 1 else 0)
        c = (0.0, (long - w) / 2)  # the small hall lies behind the great one
        m.box(c, w, long, z0, z1)
        m.box(c, w + 3, long + 3, z1 - 2.2, z1, style="f")
        n = 30
        for i in range(1, n):  # pilasters
            u = -w / 2 + w * i / n
            m.line([(u, -w / 2 - 0.1, z0), (u, -w / 2 - 0.1, z1 - 2.2)], "x")
            for s in (-1, 1):
                y = -w / 2 + long * i / n
                m.line([(s * (w / 2 + 0.1), y, z0), (s * (w / 2 + 0.1), y, z1 - 2.2)], "x")
    z0 = SQUARE[-1][1]
    for k, (d, z1) in enumerate(ROUND):
        r = d / 2
        ribs = RIBS[k]
        m.revolve([(r, z0), (r, z1 - 3), (r + 1.6, z1 - 3), (r + 1.6, z1)], n=72)
        for i in range(ribs):
            a = TAU * i / ribs
            m.box((r * math.cos(a), r * math.sin(a)), 3.0, 2.2, z0, z1 - 5, math.degrees(a), style="f")
        for z in ([z0 + (z1 - z0) * t for t in (0.33, 0.66)] if ribs else []):
            m.line([*ring((0, 0), r + 0.1, 72, z), (r + 0.1, 0, z)], "x")
        z0 = z1
    _lenin(m, rec.size["height"] - rec.size["statue"])
    for i in range(6):  # the great stair, between its wings
        m.box((0, -132 - 9 * (6 - i) + 4.5), 150, 9 * (6 - i) * 2 - 9 * (6 - i) + 0.0, 0, 2.6 * (i + 1), style="f")
    for s in (-1, 1):
        m.box((s * 104, -168), 46, 72, 0, 21.5)
    return m


@sheets("palace-of-soviets")
def palace_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Moscow, seen from the river")
    scene = Model()
    scene.extend(m)
    scene.extend(refs.empire((330, 70), 12))
    h, st = rec.size["height"], rec.size["statue"]
    v = s.view(scene, Ortho(-22, 9, 0.77, (0, 0, 0), (300, 422)), sun=sun(55.7, 14, 9.4))
    s.dim(v, (0, 0, 0), (0, 0, h), (-216, 0), "height")
    s.dim(v, (0, 0, h - st), (0, 0, h), (72, 0), "statue", side=-1)
    s.note(v, "Lenin, in metal\nover a steel frame", 100, 130, (-10, -8, h - 40))
    s.note(v, "Great hall\nbehind the ribs", 92, 262, (-52, -34, 128))
    s.note(v, "Empire State\nBuilding, 1931", 610, 130, (341.2, 56.0, 346.7))
    return [s]


# --- Volkshalle -----------------------------------------------------------------

SPRING, CROWN = 98.0, 221.0
SHOULDER = 151.5  # radius of the round core inside the square block


def _arc(r0: float, z0: float, rise: float, to: float, k: int = 20) -> list[P2]:
    """A dome's profile from its springing in to radius ``to``."""
    end = math.acos(to / r0)
    return [(r0 * math.cos(end * i / k), z0 + rise * math.sin(end * i / k)) for i in range(k + 1)]


# the floor and the three tiers round it, as a profile from the middle outwards
TIERS = [(0, 0), (70, 0), (70, 8), (88, 8), (88, 16), (106, 16), (106, 24), (122, 24), (122, 30), (140, 30), (140, 56)]


def _domes(rec: Record) -> tuple[list[P2], list[P2]]:
    """The hung dome within and the steel dome without, from the springing up."""
    r = rec.size["span"] / 2
    inside = _arc(r, SPRING, (CROWN - SPRING) / math.sin(math.acos(23 / r)), 23)
    outside = _arc(138.5, 99, 135 / math.sin(math.acos(30 / 138.5)), 30)
    return inside, outside


@model("volkshalle")
def volkshalle(rec: Record) -> Model:
    m = Model()
    base, h, podium = rec.size["base"], rec.size["height"], rec.size["podium"]
    r = rec.size["span"] / 2
    inside, outside = _domes(rec)
    core = [
        (0, -10), *TIERS, (r, 56), *inside, (23, 241), (30, 241), *outside[::-1],
        (145.5, 97), (145.5, 77), (SHOULDER, 77), (SHOULDER, -10),
    ]  # fmt: skip
    m.lathe(core, n=88)
    m.slab(rect((0, 0), base, base), [ngon((0, 0), SHOULDER, 88)], 0, podium)
    m.slab(rect((0, 0), base + 4, base + 4), [ngon((0, 0), SHOULDER, 88)], podium - 4, podium, style="f")
    for i in range(100):  # the pillars above the gallery
        a = TAU * (i + 0.5) / 100
        m.box((131 * math.cos(a), 131 * math.sin(a)), 3, 3, 30, 56, math.degrees(a), style="x")
    for i in range(100):  # and those of the drum outside
        a = TAU * (i + 0.5) / 100
        m.box((149 * math.cos(a), 149 * math.sin(a)), 3, 2.6, 77, 95, math.degrees(a), style="x")
    m.lathe([(145.6, 95), (151, 95), (151, 98), (145.6, 98)], n=88, style="f")
    for i in range(48):  # coffers within, standing seams without
        a = TAU * i / 48
        m.line([((x - 0.4) * math.cos(a), (x - 0.4) * math.sin(a), z) for x, z in inside[:15]], "x")
        if i % 12 or True:
            m.line([((x + 0.4) * math.cos(a), (x + 0.4) * math.sin(a), z) for x, z in outside[1:]], "f")
    for x, z in inside[1:15]:
        q = ring((0, 0), x - 0.4, 64, z)
        m.line([*q, q[0]], "x")
    # lantern, globe and eagle
    m.lathe([(17, 240), (18.5, 240), (18.5, 262), (17, 262)], n=24, tone=2)
    for i in range(24):
        a = TAU * i / 24
        m.tube((22 * math.cos(a), 22 * math.sin(a), 241), (22 * math.cos(a), 22 * math.sin(a), 262), 1.3, n=6, style="x")
    m.revolve([(25, 262), (25, 266), (20, 269), (6, 274), (6, 276)], n=32)
    m.revolve([(0.5, 276), (3.4, 278), (4, 280), (3, 282.6), (0, 283.4)], n=12)
    wings = [(-10, 287.5), (-3, 285), (-1.4, 283), (1.4, 283), (3, 285), (10, 287.5), (3.5, 288), (1, h), (-1, h), (-3.5, 288)]
    m.face([(x, 0, z) for x, z in wings], open=True)
    # the south front: portico, columns and corner towers
    y = -base / 2
    m.box((0, y - 5), 224, 10, 0, 60)
    m.box((0, y - 5), 228, 13, 56, 60, style="f")
    m.face([(-90, y - 10.1, 6), (90, y - 10.1, 6), (90, y - 10.1, 36), (-90, y - 10.1, 36)], open=True, tone=3, style="e")
    for i in range(17):
        x = -80 + 10 * i
        m.tube((x, y - 12.5, 6), (x, y - 12.5, 36), 1.5, n=8, style="f", tone=-1)
    m.box((0, y - 13), 190, 9, 36, 41, style="f")
    for i in range(3):
        m.box((0, y - 14 - 4 * (3 - i) / 2), 196, 8 + 4 * (3 - i), 0, 2.0 * (i + 1), style="f")
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * (base / 2 - 11), sy * (base / 2 - 11))
            m.box(c, 28, 28, 0, 82)
            m.box(c, 31, 31, 78, 82, style="f")
            m.box(c, 13, 9, 82, 89, style="f")
        cx = sx * (base / 2 + 30)
        walls = [rect((cx, 0), 52, 84)]
        m.slab(rect((cx, 0), 60, 96), walls, 0, 44)
        m.box((cx, 0), 60, 96, 44, 48)
        m.box((sx * (base / 2 + 24), 0), 48, 60, 48, 57)
        m.box((cx, 0), 52, 84, 0, 8, style="f")
        m.box((sx * 104, y - 24), 7, 7, 0, 8, style="f")
        m.tube((sx * 104, y - 24, 8), (sx * 104, y - 24, 23), 2.2, 1.2, n=8)
    # the niche at the north end, with its eagle
    n0 = r - 0.6
    niche = refs.arch((0, n0, 27), (1, 0, 0), 28, 50, 10)
    m.line([*niche, niche[0]], "e")
    m.line([*[(x * 0.86, y, 27 + (z - 27) * 0.93) for x, y, z in niche]], "f")
    m.box((0, n0 - 7), 22, 12, 24, 38)
    bird = [(-11, 58), (-3, 52), (-2.4, 40), (2.4, 40), (3, 52), (11, 58), (4, 61), (1.4, 65), (-1.4, 65), (-4, 61)]
    m.face([(x, n0 - 7, z) for x, z in bird], open=True, tone=2)
    return m


def _reichstag(c: P2) -> Model:
    m = Model()
    m.box(c, 137, 90, 0, 27, style="c")
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.box((c[0] + sx * 60, c[1] + sy * 37), 17, 17, 27, 42, style="c")
    m.prism(rect(c, 34, 34), 27, 62, top=0.55, style="c")
    m.revolve([(4, 62), (4, 70), (0, 75)], c, 8, style="c")
    return m


@sheets("volkshalle")
def volkshalle_sheets(rec: Record, m: Model) -> list[Sheet]:
    size = rec.size
    s = Sheet(rec, "Axonometric", "The bend of the Spree, Berlin")
    scene = Model()
    scene.extend(m)
    scene.extend(refs.st_peters((-262, -176)))
    scene.extend(_reichstag((262, -236)))
    v = s.view(scene, Ortho(-14, 14, 1.02, (0, 0, 0), (356, 372)), sun=sun(52.5, 15, 9.4))
    s.dim(v, (0, 0, 0), (0, 0, size["height"]), (292, 0), "height")
    s.note(v, "Corner tower", 60, 196, (-155, -159, 82))
    s.note(v, "St Peter's, Rome", 40, 268, (-262, -136, 135))
    s.note(v, "Reichstag", 628, 300, (262, -236, 74))
    c = Sheet(rec, "Section, looking north", "Some of the 180,000", slug=f"{rec.slug}-section")
    half = m.cut((0, 0, 0), (0, -1, 0))
    half.extend(refs.st_peters((-56, 62)))
    rnd = random.Random(1937)
    for _ in range(620):
        a, q = rnd.uniform(0, math.pi), 70 * math.sqrt(rnd.random())
        if q * math.sin(a) > 1:
            half.person(q * math.cos(a), q * math.sin(a), 0)
    for q, z in ((79, 8), (97, 16), (114, 24)):
        for _ in range(110):
            a = rnd.uniform(0.03, math.pi - 0.03)
            half.person((q + rnd.uniform(-6, 5)) * math.cos(a), q * math.sin(a), z)
    v = c.view(half, Ortho(0, 0, 1.24, (0, 0, 0), (360, 436)), ground=False)
    r = size["span"] / 2
    c.dim(v, (-r, 0, SPRING), (r, 0, SPRING), (0, 0), "span")
    c.note(v, "Opening, 46 m wide", 480, 92, (22.9, 1, 230))
    c.note(v, "St Peter's, Rome,\n136 m", 72, 180, (-56, 102, 134))
    c.note(v, "Podium and eagle", 512, 210, (6, 118, 58.6))
    return [s, c]
