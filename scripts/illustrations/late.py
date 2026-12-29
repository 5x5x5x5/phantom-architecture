"""Part VIII. Late phantoms."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, lerp, lift, ngon, ring, sun
from .view import Ortho

# --- Mega-City Pyramid ------------------------------------------------------

LAYERS = 8


@model("mega-city-pyramid")
def pyramid(rec: Record) -> Model:
    """Eight layers of octahedra; every member is the same length."""
    m = Model()
    edge = rec.assumed["base"] / LAYERS
    rise = rec.size["height"] / LAYERS

    def node(k: int, i: int, j: int) -> V:
        half = (LAYERS - k) / 2
        return ((i - half) * edge, (j - half) * edge, k * rise)

    for k in range(LAYERS + 1):
        side = LAYERS - k
        for i in range(side + 1):
            for j in range(side + 1):
                p = node(k, i, j)
                if k:
                    m.revolve([(0, p[2] - 25), (25, p[2]), (0, min(p[2] + 25, rec.size["height"]))], p[:2], 6, style="f")
                for di, dj in ((1, 0), (0, 1)):
                    if i + di <= side and j + dj <= side:
                        rim = (dj and i in (0, side)) or (di and j in (0, side))
                        m.line([p, node(k, i + di, j + dj)], "o" if rim else "x", halo=True)
                if k:
                    for di, dj in ((0, 0), (1, 0), (0, 1), (1, 1)):
                        out = (i == 0 and di == 0) or (j == 0 and dj == 0) or (i == side and di == 1) or (j == side and dj == 1)
                        m.line([node(k - 1, i + di, j + dj), p], "o" if out else "x", halo=True)

    def tower(p: V, z0: float, z1: float) -> None:
        for a in (90, 210, 330):
            c = (p[0] + 26 * math.cos(math.radians(a)), p[1] + 26 * math.sin(math.radians(a)))
            m.prism(ngon(c, 25, 6), z0, z1, style="f", tone=1)

    for k in range(1, LAYERS):  # hung below a node and stood above it
        side = LAYERS - k
        for i in range(side + 1):
            for j in range(side + 1):
                x, y, z = node(k, i, j)
                inner = 0 < i < side and 0 < j < side
                if k in (1, 2) and (i + j + k) % 2 == 0 and not (i in (0, side) and j in (0, side)):
                    tower((x, y, z), z - 0.8 * rise, z - 32)
                elif k == 3 and inner:
                    m.revolve([(0, z - 60), (80, z - 38), (0, z - 26)], (x, y), 12, style="f")
                elif k == 6 and i in (0, 1) and j in (0, 1):
                    tower((x, y, z), z - 0.8 * rise, z - 32)
                elif k in (4, 5) and inner:
                    tower((x, y, z), z - 0.7 * rise, z - 32)
    b = rec.assumed["base"] / 2 + 90
    m.line([(-b, -b, 0), (b, -b, 0), (b, b, 0), (-b, b, 0), (-b, -b, 0)], "f")
    return m


@sheets("mega-city-pyramid")
def pyramid_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Tokyo Bay")
    scene = Model()
    scene.extend(m)
    g = 230.3 / 2
    at = (-1700, -1150)
    scene.prism([(at[0] - g, at[1] - g), (at[0] + g, at[1] - g), (at[0] + g, at[1] + g), (at[0] - g, at[1] + g)], 0, 139, top=0, style="c")
    h, b = rec.size["height"], rec.assumed["base"] / 2
    v = s.view(scene, Ortho(-24, 11, 0.155, (0, 0, 0), (356, 374)), sun=sun(35.5, 10, 9.3))
    s.dim(v, (0, 0, 0), (0, 0, h), (300, 0), "height", "{:,.0f} m")
    s.dim(v, (-b, -b, 0), (b, -b, 0), (0, 26), "base", "{:,.0f} m", side=-1)
    s.note(v, "Station at each joint", 60, 106, (-188, -200, 7 * h / 8), "start")
    s.note(v, "Towers hung\nin the frame", 60, 190, (-354 * 1.5, -354 * 2.5, 2 * h / 8 - 100), "start")
    s.note(v, "Great Pyramid, 139 m", 40, 448, (*at, 139))
    return [s]


# --- Cardiff Bay Opera House --------------------------------------------------


def _bar(m: Model, plan: list[P2], low: list[float], high: list[float], floors: int, **kw) -> None:
    """A run of building whose underside and roof may both slope."""
    m.loft([[(x, y, z) for (x, y), z in zip(plan, lv)] for lv in (low, high)], **kw)
    for i in range(1, floors):
        t = i / floors
        run = [(x, y, a + (b - a) * t) for (x, y), a, b in zip(plan, low, high)]
        m.line([*run, run[0]], "f")


def _front(x: float) -> float:
    """The front line, which runs out towards the Pierhead."""
    return -(98 + 33 / 135 * x)


# The band: the plan of each run, the height of its underside and roof at each corner, and its floors.
BAND = {
    "back": ([(0, 0), (0, -26), (134, -26), (134, 0)], [0] * 4, [25] * 4, 4),
    "west": ([(0, _front(0) + 14), (20, _front(20) + 14), (20, -26), (0, -26)], [9, 9, 4, 4], [24, 24, 25, 25], 3),
    "front": ([(0, _front(0)), (58, _front(58)), (58, _front(58) + 15), (0, _front(0) + 15)], [10.5] * 4, [24] * 4, 3),
    "prow": ([(110, -26), (134, -26), (135, -131), (110, -103)], [8, 8, 17, 14], [25, 25, 34, 31], 4),
}
# The auditorium, its glass front leaning out over the plaza, and the fly tower behind it.
HALL = [
    [(62, -92, 4), (96, -84, 4), (99, -48, 4), (64, -46, 4)],
    [(59, -99, 27), (99, -95, 41), (100, -47, 34), (63, -45, 25)],
]
TOWER = ((82, -33), 30, 24, 44)
# The larger rooms, hung from the band into the court: plan, underside, roof, and how far one corner is raised.
JEWELS = [
    ([(18, -52), (42, -40), (40, -30), (18, -32)], 9, 24, 3),
    ([(18, -76), (40, -68), (38, -57), (18, -58)], 8, 22, 4),
    ([(100, -92), (112, -99), (114, -82), (103, -76)], 9, 25, 3),
    ([(101, -66), (112, -68), (112, -50), (102, -50)], 6, 20, 2),
]
# The ground that tips up through the opening on to the foyer roof, and how high it gets.
TIPPED = ([(56, -122), (104, -138), (112, -28), (21, -28)], 5)


@model("cardiff-opera")
def cardiff(rec: Record) -> Model:
    """The 1994 model. The basin is to the south; the back of the site is y = 0."""
    m = Model()
    m.box((67, -13), 134, 26, 0, 25)  # the service range along the back
    for z in (6, 12, 18):
        m.line([(0, -26.05, z), (134, -26.05, z)], "x")
    _bar(m, *BAND["west"])
    _bar(m, *BAND["front"])
    for i in range(1, 12):  # glazing bars
        x = 58 * i / 12
        m.line([(x, _front(x) - 0.05, 10.5), (x, _front(x) - 0.05, 24)], "x")
    for x in (6, 40):  # raking legs and a core under the front wing
        for dx in (-5, 0, 5):
            m.tube((x, _front(x) + 7, 0), (x + dx, _front(x + dx) + 7, 10.5), 0.5, n=6)
    m.box((23, _front(23) + 8), 9, 8, 0, 10.5)
    # the long wing on Pierhead Street, rising to its prow
    _bar(m, *BAND["prow"])
    for t in (0.18, 0.34, 0.5, 0.66, 0.82):  # trusses along its flanks
        for s in (0, 1):
            a = lerp((110, -26, 8), (110, -103, 14), t + s * 0.08)
            b = lerp((110, -26, 25), (110, -103, 31), t + (1 - s) * 0.08)
            m.line([(a[0] - 0.05, a[1], a[2]), (b[0] - 0.05, b[1], b[2])], "x")
    for i in range(1, 14):
        t = i / 14
        a, b = lerp((110, -103, 14), (135, -131, 17), t), lerp((110, -103, 31), (135, -131, 34), t)
        m.line([(a[0] - 0.04, a[1] - 0.04, a[2]), (b[0] - 0.04, b[1] - 0.04, b[2])], "x")
    m.box((121, -62), 12, 20, 0, 11)
    low, high = HALL
    m.loft([low, high])
    for i in range(1, 9):
        t = i / 9
        a, b = lerp(low[0], low[1], t), lerp(high[0], high[1], t)
        m.line([(a[0], a[1] - 0.1, a[2]), (b[0], b[1] - 0.1, b[2])], "x")
        a, b = lerp(low[0], high[0], t), lerp(low[1], high[1], t)
        m.line([(a[0], a[1] - 0.1, a[2]), (b[0], b[1] - 0.1, b[2])], "x")
    at, wide, deep, tall = TOWER
    m.box(at, wide, deep, 0, tall)
    for plan, z0, z1, tip in JEWELS:
        cx, cy = sum(p[0] for p in plan) / 4, sum(p[1] for p in plan) / 4
        m.loft([[(cx + (x - cx) * 0.8, cy + (y - cy) * 0.8, z0) for x, y in plan],
                [(x, y, z1 + (tip if i == 1 else 0)) for i, (x, y) in enumerate(plan)]])  # fmt: skip
    plan, up = TIPPED
    foot = [(x, y, 0) for x, y in plan]
    m.loft([foot, [(x, y + 0.1, 0.05) for x, y, _ in foot[:2]] + [(x, y, up) for x, y in plan[2:]]], style="f")
    return m


@sheets("cardiff-opera")
def cardiff_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "From above the Oval Basin")
    scene = Model()
    scene.extend(m)
    quay = [(x, -168 - 26 * math.sin(math.pi * (x + 70) / 260)) for x in range(-70, 191, 10)]
    scene.line(lift(quay, 0), "o")
    scene.line([(x, y - 3, 0) for x, y in quay], "f")
    for x, y, t in ((20, -206, 60), (34, -212, 65), (92, -212, 100), (106, -207, 105), (128, -204, 110)):
        refs.ship(scene, (x, y), 11, t)
    scene.box((176, -140), 16, 34, 0, 15, style="c")  # the Pierhead, simplified
    scene.box((168, -152), 6, 6, 0, 27, style="c")
    rnd = random.Random(1994)
    for _ in range(46):
        scene.person(rnd.uniform(-10, 150), rnd.uniform(-164, -140))
    for _ in range(14):
        t = rnd.random()
        scene.person(rnd.uniform(60, 104), -120 + 26 * t, 0.2 + 1.3 * t)
    v = s.view(scene, Ortho(-13, 27, 2.5, (67, -80, 0), (338, 268)), sun=sun(51.5, 12, 10.0))
    s.dim(v, (0, -98, 0), (135, -131, 0), (0, 56), "site", "{:.0f} m", side=-1)
    s.note(v, "Auditorium", 330, 80, (72, -95.5, 25), "middle")
    s.note(v, "Service rooms\nin the raised band", 44, 118, (8, -60, 24.5))
    s.note(v, "The ground slopes up\nthrough the opening", 520, 420, (84, -112, 1.0))
    return [s]


# --- Crystal Island -------------------------------------------------------------

TENT = [(0, 310), (13, 205), (36, 149), (63, 104), (93, 81), (123, 58), (150, 45), (184, 34), (295, 10)]


TWIST = 0.9  # degrees that a rib winds round for each metre it climbs
RIBS = 10  # in each of the two families, and points on the star
DECKS = ((150, 43.7), (300, 12))
LODGE = (168, 210, 0.17, 14)  # the low buildings between the points: radii, half the angle, height


def _tent(z: float) -> float:
    """The radius of the skin at a height, read off the published elevation."""
    for (z0, r0), (z1, r1) in zip(TENT, TENT[1:]):
        if z <= z1:
            t = (z - z0) / (z1 - z0)
            return math.exp(math.log(r0) * (1 - t) + math.log(r1) * t)
    return TENT[-1][1]


def _storeys() -> list[float]:
    """The radius of each pair of floors, eight metres from one to the next."""
    return [_tent(8.0 * (i + 1)) * 0.9 - 4 if i > 2 else 150 - 9 * i for i in range(18)]


@model("crystal-island")
def crystal(rec: Record) -> Model:
    m = Model()
    h = rec.size["height"]
    top = 295.0

    def on(z: float, a: float, k: float = 1.0) -> V:
        r = _tent(z) * k
        return (r * math.cos(a), r * math.sin(a), z)

    # floors stepping back inside the skin
    prof: list[P2] = []
    for i, r in enumerate(_storeys()):
        prof += [(r, 8.0 * i), (r, 8.0 * (i + 1))]
    m.revolve(prof, n=60)
    zs = [0, 3, 6, 9, 13, 18, 24, 30, *range(38, 151, 8)]
    for d in (-1, 1):  # two families of ribs, winding opposite ways
        for i in range(RIBS):
            a0 = TAU * (i + 0.25) / RIBS
            m.line([on(z, a0 + d * math.radians(TWIST * z)) for z in zs], "o", halo=True)
        for i in range(2 * RIBS):  # finer ribs between them and higher up
            a0 = TAU * (i + 0.5) / (2 * RIBS)
            m.line([on(z, a0 + d * math.radians(TWIST * z)) for z in zs if z >= 13], "x", halo=True)
        for i in range(RIBS):
            a0 = TAU * (i + 0.25) / RIBS + d * math.radians(150 * TWIST)
            m.line([on(z, a0 + d * math.radians(TWIST * (z - 150))) for z in range(150, 296, 10)], "f", halo=True)
    for z in (24, 48, 72, 96, 120, 150, 200, 250, 295):
        m.line([on(z, TAU * i / 72) for i in range(73)], "f" if z < 295 else "e", halo=True)
    for z, r in DECKS:
        m.revolve([(r, z), (r, z + 5)], n=40)
    m.tube((0, 0, 145), (0, 0, 300), 6, 4, n=10)
    m.tube((0, 0, 305), (0, 0, h), 3.4, 0.4, n=8)
    near, far, wide, tall = LODGE
    for i in range(RIBS):
        a = TAU * (i + 0.75) / RIBS
        plan = [(far * math.cos(a + t), far * math.sin(a + t)) for t in (-wide, 0, wide)]
        inner = [(near * math.cos(a + t), near * math.sin(a + t)) for t in (wide, 0, -wide)]
        m.prism([*plan, *inner], 0, tall, style="f")
    return m


@sheets("crystal-island")
def crystal_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Nagatino, Moscow")
    scene = Model()
    scene.extend(m)
    scene.extend(refs.eiffel((392, 60)))
    rnd = random.Random(2007)
    for i in range(20):  # paths and planting that carry the ribs into the park
        a = TAU * (i + 0.5) / 20
        for r in range(330, 440, 16):
            for d in (-1, 1):
                x, y = r * math.cos(a + d * 0.05), r * math.sin(a + d * 0.05)
                if math.hypot(x - 392, y - 60) > 95 and rnd.random() < 0.8:
                    scene.tree((x, y), 15)
    v = s.view(scene, Ortho(-18, 13, 0.73, (0, 0, 0), (330, 390)), sun=sun(55.7, 12, 9.4))
    r = rec.size["diameter"] / 2
    s.dim(v, (0, 0, 0), (0, 0, rec.size["height"]), (-262, 0), "height", side=1)
    c, k = math.cos(math.radians(-18)), math.sin(math.radians(-18))
    s.dim(v, (-r * c, -r * k, 0), (r * c, r * k, 0), (0, 48), "diameter", side=-1)
    s.note(v, "Deck at 300 m", 400, 150, (0, -12, 302))
    s.note(v, "Deck at 150 m", 430, 262, (20, -40, 152))
    s.note(v, "Terraces under\nthe outer skin", 96, 236, (-70, -50, 84))
    s.note(v, "Eiffel Tower", 606, 138, (392, 60, 325))
    return [s]
