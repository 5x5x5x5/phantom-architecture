"""Part I. Visions before modernity."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, ccw, lift, ngon, rect, ring, sun
from .view import Ortho

# --- Babel ----------------------------------------------------------------------

STEPS = 48  # facets in one turn of the ramp
TURNS = 6 + 1 / 12
# Read off the panel in Vienna, in turns of the ramp from its foot. The pale facing is
# unfinished in front and to the right; beyond the gaps some of it stands in bare brick.
GAPS = ((1.13, 1.23), (2.17, 2.23), (3.23, 3.42), (4.13, 4.35), (5.10, 5.35))
BARE = ((3.42, 3.55), (4.35, 4.55), (5.35, 5.60))
# The red core: radius, foot and top of each drum, for a tower 125 m high.
CORE = ((40, 0, 61), (27, 61, 89), (18.5, 89, 98.5), (17, 98.5, 105), (14.5, 105, 117))
# Living rock: bearing, distance from the middle, breadth, foot, top.
CRAGS = (
    (255, 74, 9, 0, 24), (263, 76, 10, 0, 33), (272, 74, 10, 0, 45), (281, 73, 8, 0, 38), (268, 86, 10, 0, 13), (280, 85, 8, 0, 10),
    (300, 54, 7, 44, 60), (309, 51, 8, 44, 70), (318, 49, 8, 44, 82), (327, 49, 8, 44, 76), (337, 52, 8, 44, 66), (345, 56, 6, 44, 60),
)  # fmt: skip


def _ramp(rec: Record, t: float) -> tuple[float, float]:
    """Radius and height of the ramp after t turns: curves through the six ledges at the
    left edge of the panel, taking the base as 156 m and the height as 125 m."""
    u = max(t, 0.0)
    wide, high = rec.assumed["base"] / 156, rec.assumed["height"] / 125
    return (78 - 5.269 * u + 0.071 * u * u) * wide, (29.946 * u - 3.549 * u * u + 0.226 * u**3) * high


def _state(t: float) -> str:
    """What stands under the ramp at t turns: facing, bare brick, or nothing yet."""
    if any(a <= t < b for a, b in GAPS):
        return ""
    return "brick" if any(a <= t < b for a, b in BARE) else "stone"


def _core(z: float, h: float) -> float:
    return next((r for r, _, top in CORE if z < top * h / 125 - 1), 14.5)


@model("babel")
def babel(rec: Record) -> Model:
    m = Model()
    h, base = rec.assumed["height"], rec.assumed["base"] / 2
    tower = Model()

    def at(t: float, z: float, out: float = 0.0) -> V:
        r = _ramp(rec, t)[0] + out
        a = TAU * t + math.radians(205)
        return (r * math.cos(a), r * math.sin(a), z)

    body = tower.body()
    k = int(TURNS * STEPS)
    for i in range(-STEPS, k):
        t0, t1 = i / STEPS, (i + 1) / STEPS
        n0, n1 = t0 + 1, t1 + 1  # the same place one turn later
        lo0, lo1 = _ramp(rec, t0)[1], _ramp(rec, t1)[1]
        hi0, hi1 = _ramp(rec, n0)[1], _ramp(rec, n1)[1]
        if n1 > TURNS + 1e-6 or not _state((n0 + n1) / 2):
            continue
        brick = _state((n0 + n1) / 2) == "brick"
        a, b = at(n0, lo0), at(n1, lo1)
        c, d = at(n1, hi1), at(n0, hi0)
        for tri in ((a, b, c), (a, c, d)):  # the wall of this turn
            tower.face(tri, body, soft=True, open=True, **({"tone": 2} if brick else {}))
        e, f = at(n0 + 1, hi0), at(n1 + 1, hi1)
        if n1 + 1 > TURNS:
            e, f = at(n0, hi0, -13), at(n1, hi1, -13)
        elif not _state((n0 + n1) / 2 + 1):  # nothing above: the ledge runs back to the core
            e, f = ((lambda k_: (k_ * math.cos(TAU * q + math.radians(205)), k_ * math.sin(TAU * q + math.radians(205)), z_))(_core(z_, h)) for q, z_ in ((n0, hi0), (n1, hi1)))
        for tri in ((d, c, f), (d, f, e)):  # and the ramp on top of it
            tower.face(tri, body, soft=True, open=True)
        tower.line([d, c], "o")
        tower.line([at(n0, hi0 - 1.6, 0.05), at(n1, hi1 - 1.6, 0.05)], "x")
        if i % 2 == 0:  # an arch in every bay, square to the ramp and not to the ground
            mid = (n0 + n1) / 2
            zl, zh = (lo0 + lo1) / 2, (hi0 + hi1) / 2
            tall = zh - zl
            if tall > 5:
                w = 0.72 / STEPS
                slope = (_ramp(rec, mid + 0.01)[1] - _ramp(rec, mid - 0.01)[1]) / 0.02
                for x0, wide, y0, high in ((0, w, 0.12, 0.62), (-w / 2.3, w / 2.9, 0.12, 0.40), (w / 2.3, w / 2.9, 0.12, 0.40)):
                    pts = []
                    for q in range(9):
                        th = math.pi * q / 8
                        u = x0 - wide * math.cos(th) * 0.8
                        z = zl + tall * (y0 + high * (0.62 + 0.38 * math.sin(th)))
                        pts.append(at(mid + u, z + slope * u, 0.12))
                    foot0 = at(mid + x0 - wide * 0.8, zl + tall * y0 + slope * (x0 - wide * 0.8), 0.12)
                    foot1 = at(mid + x0 + wide * 0.8, zl + tall * y0 + slope * (x0 + wide * 0.8), 0.12)
                    tower.line([foot0, *pts, foot1], "f" if x0 == 0 else "x")
            if i % 4 == 0:  # buttresses
                u0, u1 = n1 - 0.2 / STEPS, n1 + 0.2 / STEPS
                zl1, zh1 = _ramp(rec, n1 - 1)[1], _ramp(rec, n1)[1]
                tower.loft([
                    [at(u0, zl1, -1), at(u0, zl1, 3.4), at(u1, zl1, 3.4), at(u1, zl1, -1)],
                    [at(u0, zl1 + (zh1 - zl1) * 0.8, -1), at(u0, zl1 + (zh1 - zl1) * 0.8, 1.2),
                     at(u1, zl1 + (zh1 - zl1) * 0.8, 1.2), at(u1, zl1 + (zh1 - zl1) * 0.8, -1)],
                ], style="f")  # fmt: skip
    # the brick core, which has got ahead of everything else
    c = (3.0, 2.0)
    k = h / 125
    for r, z0, z1 in CORE:
        tower.revolve([(r, z0 * k), (r, z1 * k)], c, 44, tone=2)
        rows = 1 if z1 - z0 < 15 else 2
        n = max(10, round(TAU * r / 7.5))
        for row in range(rows):
            if z1 < 62:
                continue
            tall = (z1 - z0) * k / rows
            for i in range(n):
                a = TAU * i / n
                q = (c[0] + (r + 0.15) * math.cos(a), c[1] + (r + 0.15) * math.sin(a), z0 * k + tall * (row + 0.14))
                tower.line(refs.arch(q, (-math.sin(a), math.cos(a), 0), min(4.6, 0.62 * TAU * r / n), tall * 0.62, 6), "e")
    for i in range(9):  # raking walls between the core and the unfinished front
        a = math.radians(254 + 9 * i)
        u, v = (math.cos(a), math.sin(a)), (-math.sin(a) * 0.9, math.cos(a) * 0.9)
        side = [[(u[0] * r + e * v[0], u[1] * r + e * v[1], z * k) for r, z in ((26, 64), (51, 64), (50, 69), (28, 88))] for e in (-1, 1)]
        tower.loft(side, tone=2, style="f")
    rnd = random.Random(1563)
    stump = [(c[0] + 13 * math.cos(TAU * i / 18), c[1] + 13 * math.sin(TAU * i / 18)) for i in range(18)]
    for i, p in enumerate(stump):  # broken off at different heights
        q = stump[(i + 1) % 18]
        z = h * (0.945 + 0.05 * max(math.sin(i * 0.7), 0) * (0.6 + 0.4 * rnd.random()))
        z = h if i == 11 else z
        inner = [(c[0] + (x - c[0]) * 0.76, c[1] + (y - c[1]) * 0.76) for x, y in (q, p)]
        tower.prism([p, q, *inner], 117 * k, z, tone=2, style="f")
    # it leans, because the ramp does
    m.extend(tower.mapped(lambda p: (p[0] - 0.05 * p[2], p[1], p[2])))
    # living rock, not yet cut away, at the front and to the right
    for a, r, wide, foot, top in CRAGS:
        x, y = r * math.cos(math.radians(a)), r * math.sin(math.radians(a))
        rings = []
        for z, big in ((0, 1.25), (0.45, 1.0), (0.8, 0.72), (1.0, 0.36)):
            zz = (foot + (top - foot) * z) * k
            rings.append([(x - 0.05 * zz + (u + rnd.uniform(-1.6, 1.6)) * big, y + (v + rnd.uniform(-1.6, 1.6)) * big, zz + (rnd.uniform(-1.5, 1.5) if z else 0)) for u, v in ngon((0, 0), wide, 7, rnd.uniform(0, 50))])
        m.loft(rings, style="f")
    # cranes and huts on the ramp
    for t in (1.36, 2.36, 3.16, 1.62, 2.66, 4.06, 5.02):
        r, z = _ramp(rec, t)
        x, y, _ = at(t, z, -4)
        x -= 0.05 * z
        m.line([(x, y, z), (x, y, z + 11)], "e")
        a = TAU * t + math.radians(205)
        m.line([(x - 3 * math.cos(a), y - 3 * math.sin(a), z + 8), (x + 9 * math.cos(a), y + 9 * math.sin(a), z + 14)], "e")
        m.line([(x + 9 * math.cos(a), y + 9 * math.sin(a), z + 14), (x + 9 * math.cos(a), y + 9 * math.sin(a), z + 3)], "x")
    for _ in range(60):
        t = rnd.uniform(0.6, 5.9)
        if _state(t):
            r, z = _ramp(rec, t)
            x, y, _ = at(t, z, -rnd.uniform(1.5, 5))
            m.person(x - 0.05 * z, y, z)
    return m


@sheets("babel")
def babel_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "After the panel in Vienna")
    scene = Model()
    scene.extend(m)
    rnd = random.Random(7)
    for _ in range(120):  # the town on the left
        x, y = rnd.uniform(-190, -96), rnd.uniform(-20, 150)
        if math.hypot(x, y) > 96:
            refs.ridge(scene, (x, y), rnd.uniform(8, 13), rnd.uniform(6, 8), 5, 9, rnd.choice("xy"), style="cf", tone=-1)
    shore = [(66 + 10 * math.sin(i * 0.9) + i * 9, -128 + i * 15) for i in range(15)]
    scene.line(lift(shore, 0), "e")
    scene.line(lift([(x + 4, y - 3) for x, y in shore], 0), "f")
    for x, y, n, t in ((112, -112, 15, 30), (136, -84, 17, 60), (128, -128, 11, 10), (168, -60, 14, 80), (180, -96, 12, 45)):
        refs.ship(scene, (x, y), n, t)
    for i in range(16):  # the king's party
        scene.person(-52 + rnd.uniform(-12, 12), -104 + rnd.uniform(-6, 6))
    h = rec.assumed["height"]
    v = s.view(scene, Ortho(-6, 13, 2.35, (0, 0, 0), (336, 386)), sun=sun(51.2, 14, 9.3))
    s.dim(v, (0, 0, 0), (0, 0, h), (302, 0), "height", "about {:.0f} m, by its figures")
    s.note(v, "Brick core", 470, 108, (3 + 18.7 * math.cos(-0.9) - 0.05 * 0.75 * h, 2 + 18.7 * math.sin(-0.9), 0.75 * h))
    s.note(v, "Ramp", 96, 176, (*_edge(rec, 3.02), _ramp(rec, 3.02)[1] + 0.1), "start")
    s.note(v, "Uncut rock", 500, 446, (74 * math.cos(math.radians(281)) - 0.05 * 24 + 4.2, -73 - 5.2, 20))
    s.note(v, "The king", 96, 452, None)
    return [s]


def _edge(rec: Record, t: float) -> P2:
    r, z = _ramp(rec, t)
    a = TAU * t + math.radians(205)
    return ((r - 2) * math.cos(a) - 0.05 * z, (r - 2) * math.sin(a))


# --- Sforzinda --------------------------------------------------------------------


def _star(r: float) -> list[P2]:
    """Two squares, one turned 45°: eight points and eight inner angles."""
    inner = r * math.cos(math.radians(45)) / math.cos(math.radians(22.5))
    return [
        ((r if i % 2 == 0 else inner) * math.cos(math.radians(22.5 * i)),
         (r if i % 2 == 0 else inner) * math.sin(math.radians(22.5 * i)))
        for i in range(16)
    ]  # fmt: skip


def _within(p: P2, r: float) -> bool:
    """Inside either of the two squares, each with sides at r·cos 45°."""
    a = r * math.cos(math.radians(45))
    x, y = p
    u, v = (x + y) / math.sqrt(2), (x - y) / math.sqrt(2)
    return max(abs(x), abs(y)) < a or max(abs(u), abs(v)) < a


def _blocks(rec: Record) -> list[tuple[float, ...]]:
    """The blocks between the streets: two radii, two bearings in degrees, a height."""
    r, br = rec.assumed["diameter"] / 2, rec.assumed["braccio"]
    main, ring_road = 20 * br, 0.57 * r
    rnd = random.Random(1464)
    hx, hy = _place(rec)
    out = []
    q = 330.0
    while q < r:
        deep = 118 + 0.018 * q
        if abs(q + deep / 2 - ring_road) < 80:
            q += deep
            continue
        for i in range(16):
            a0, a1 = 22.5 * i, 22.5 * (i + 1)
            margin = math.degrees((main + 14) / q)
            wide = math.radians(a1 - a0 - 2 * margin) * q
            if wide < 50:
                continue
            n = max(1, round(wide / 190))
            for j in range(n):
                gap = math.degrees(14 / q)
                b0 = a0 + margin + (a1 - a0 - 2 * margin) * j / n + gap * (j > 0)
                b1 = a0 + margin + (a1 - a0 - 2 * margin) * (j + 1) / n - gap * (j < n - 1)
                q1 = q + deep - 24
                plan = [(rr * math.cos(math.radians(b)), rr * math.sin(math.radians(b)))
                        for rr, b in ((q, b0), (q1, b0), (q1, b1), (q, b1))]  # fmt: skip
                if all(_within(p, r - 260 * br) for p in plan) and rnd.random() < 0.96:
                    high = rnd.uniform(11, 18)
                    x, y = (sum(p[k] for p in plan) / 4 for k in (0, 1))
                    if math.hypot(x - hx, y - hy) > 150:  # room for the House of Virtue and Vice
                        out.append((q, q1, b0, b1, high))
        q += deep
    return out


@model("sforzinda")
def sforzinda(rec: Record) -> Model:
    m = Model()
    r, br = rec.assumed["diameter"] / 2, rec.assumed["braccio"]
    star = _star(r)
    inner = _star(r - 60 * br)
    m.slab(star, [inner], 0, 24 * br, style="e")
    for d in (0, 70):  # the moat passes through the points
        m.line([(*p, 0) for p in [*ngon((0, 0), r + 30 + d, 120), (r + 30 + d, 0)]], "f" if d else "e")
    for i, (x, y) in enumerate(star):
        if i % 2 == 0:
            m.revolve([(52, 0), (52, 42), (40, 42), (40, 60), (0, 74)], (x * 0.985, y * 0.985), 16)
        else:
            m.box((x * 0.99, y * 0.99), 30 * br * 3, 30 * br * 3, 0, 40, 22.5 * i)
    # sixteen streets, each broken by a small square halfway
    main = 20 * br  # half the width: 40 braccia, with a walk under arches on each side
    ring_road = 0.57 * r
    for i in range(16):
        a = math.radians(22.5 * i)
        ca, sa = math.cos(a), math.sin(a)
        end = r * 0.94 if i % 2 == 0 else r * 0.735
        for s in (-1, 1):
            m.line([(q * ca - s * main * sa, q * sa + s * main * ca, 0) for q in (230, end)], "x")
        if i % 2 == 1:
            m.line([(q * ca, q * sa, 0) for q in (230, end)], "f")  # a canal
        q = ring_road
        if i % 2 == 0:  # a church on every tower street, a market on every gate street
            t = (q + 90, 0)
            c = (t[0] * ca, t[0] * sa)
            m.box(c, 90, 44, 0, 30, 22.5 * i)
            m.revolve([(20, 30), (20, 44), (12, 56), (0, 62)], c, 10)
        else:
            m.line([*lift(rect((q * ca, q * sa), 160 * br, 80 * br, 22.5 * i), 0, close=True)], "e")
    for q0, q1, b0, b1, high in _blocks(rec):
        m.prism([(rr * math.cos(math.radians(b)), rr * math.sin(math.radians(b)))
                 for rr, b in ((q0, b0), (q1, b0), (q1, b1), (q0, b1))], 0, high, style="f")  # fmt: skip
    # the piazza: cathedral at the east end, palace at the west, a tower between
    m.line(lift(rect((0, 0), 300 * br, 150 * br), 0, close=True), "e")
    m.box((150 * br + 60, 0), 110, 62, 0, 34)
    m.revolve([(26, 34), (26, 52), (16, 70), (0, 80)], (150 * br + 66, 0), 12)
    m.box((-150 * br - 60, 0), 108, 96, 0, 30)
    m.box((0, 0), 12, 12, 0, 92)
    for y, w in ((150 * br, 130), (-150 * br, 130)):
        m.box((0, y + (40 if y > 0 else -40)), w, 44, 0, 20)
    house = _house(rec)
    m.add(house, (*_place(rec), 0.0), 11.25)
    return m


def _place(rec: Record) -> P2:
    return (0.0, 0.0) if rec is None else (-980.0, -200.0)


def _house(rec: Record) -> Model:
    """The House of Virtue and Vice: a round tower of ten storeys on a square."""
    br = rec.assumed["braccio"]
    m = Model()
    side, r, high = 200 * br, 75 * br, 150 * br
    m.box((0, 0), side, side, 0, 30 * br)
    for i in range(4):
        a = math.pi / 2 * i
        nx, ny = round(math.cos(a)), round(math.sin(a))
        for j in range(15):
            u = side * ((j + 0.5) / 15 - 0.5)
            p = (nx * (side / 2 + 0.05) - ny * u, ny * (side / 2 + 0.05) + nx * u, 0.0)
            wide = 5.4
            m.line(refs.arch(p, (-ny, nx, 0), wide, 9.4, 8), "f")
            if j != 7:
                m.line(refs.arch((p[0], p[1], 12.0), (-ny, nx, 0), 2.4, 3.8, 6), "x")
        m.line([(nx * (side / 2 + 0.05) - ny * u, ny * (side / 2 + 0.05) + nx * u, 11.0) for u in (-side / 2, side / 2)], "f")
    z0 = 30 * br
    m.revolve([(r, z0), (r, z0 + high)], n=72)
    for k in range(10):  # ten storeys
        z = z0 + high * k / 10
        m.line([*ring((0, 0), r + 0.06, 72, z), (r + 0.06, 0, z)], "e")
        for j in range(28):
            a = TAU * (j + 0.5) / 28
            p = ((r + 0.08) * math.cos(a), (r + 0.08) * math.sin(a), z + 0.3)
            m.line(refs.arch(p, (-math.sin(a), math.cos(a), 0), 5.6, 6.6, 7), "f")
    top = z0 + high
    m.revolve([(r + 1.2, top - 1), (r + 1.2, top)], n=72, style="f")
    m.revolve([(r * 0.44, top), (r * 0.44, top + 7), (r * 0.3, top + 13), (4, top + 17), (4, top + 20)], n=32)
    # Virtue, armed, on the summit
    m.revolve([(1.6, top + 20), (2.0, top + 26), (1.7, top + 30), (0.6, top + 31), (0.95, top + 32.4), (0, top + 33.6)], n=10)
    m.line([(2.8, 0, top + 20), (2.8, 0, top + 37)], "e")
    return m


@sheets("sforzinda")
def sforzinda_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "The valley Inda")
    d = rec.assumed["diameter"]
    v = s.view(m, Ortho(-10, 44, 0.084, (0, 0, 0), (356, 252)), sun=sun(45.5, 14, 9.0), ground=False)
    a = math.radians(-10)
    e = (d / 2 * math.cos(0), 0.0)
    s.dim(v, (-e[0], 0, 0), (e[0], 0, 0), (0, 183), "diameter", "28 stadia, about 6 km", side=-1)
    star = _star(d / 2)
    s.note(v, "Tower street", 570, 88, (0.80 * star[2][0], 0.80 * star[2][1], 0))
    s.note(v, "Gate", 60, 100, (star[7][0] * 0.99, star[7][1] * 0.99, 40))
    s.note(v, "Piazza", 44, 200, (-40, 30, 0))
    h = Sheet(rec, "Elevation", "Storeys as in Book XVIII", slug=f"{rec.slug}-house", title="House of Virtue and Vice — Filarete, c. 1464")
    house = _house(rec)
    br = rec.assumed["braccio"]
    for i in range(14):
        house.person(-52 + 8.1 * i + (i * 7 % 5), -200 * br / 2 - 8 - (i * 5 % 9))
    v = h.view(house, Ortho(0, 0, 2.62, (0, 0, 0), (340, 436)), sun=sun(45.5, 12, 9.2), ground=False)
    h.ground(436)
    z0, high = 30 * br, 150 * br
    h.dim(v, (75 * br, 0, z0), (75 * br, 0, z0 + high), (150, 0), "", "150 braccia", side=-1)
    h.dim(v, (100 * br, 0, 0), (100 * br, 0, z0), (112.4, 0), "", "30", side=-1)
    floors = ("Taverns, gaming\nand the brothel", "Lodgings", "Guards", "Logic", "Rhetoric", "Grammar", "Arithmetic", "Geometry", "Music", "Astrology")
    for k, text in enumerate(floors):
        if k in (0, 3, 9):
            h.note(v, text, 40, 436 - 2.62 * (z0 + high * (k + 0.45) / 10), (-30 * br, -68 * br, z0 + high * (k + 0.5) / 10))
    h.note(v, "Virtue", 440, 84, (1, -1.5, z0 + high + 27))
    h.note(v, "Lecture rooms", 40, 410, (-88 * br, -100 * br - 0.1, 8))
    return [s, h]


# --- Ideal City -------------------------------------------------------------------


def _along(m: Model, outline: list[P2], holes: list[list[P2]], y0: float, y1: float, **kw) -> None:
    """Extrude an (x, z) cross-section from y0 back to y1."""
    flat = Model()
    flat.slab(ccw([(x, z) for x, z in outline]), holes, -y1, -y0, **kw)
    m.extend(flat.mapped(lambda p: (p[0], -p[2], p[1])))


def _vault(c: float, wide: float, z0: float, high: float, k: int = 10) -> list[P2]:
    """A barrel-vaulted passage in cross-section."""
    r = wide / 2
    rise = min(r, high)  # a wide, low vault is flattened
    top = [(c + r * math.cos(math.pi * i / k), z0 + high - rise + rise * math.sin(math.pi * i / k)) for i in range(k + 1)]
    return top if rise == high else [(c - r, z0), (c + r, z0), *top]


HOUSE = 13.0  # from front to back, behind the arcade
CANAL = (13.0, -3.6)  # width, and the level of its bed


def _section(rec: Record) -> list[tuple[str, list[P2], list[list[P2]]]]:
    """The street in cross-section: name, outline and voids, as (x, z)."""
    wide, drop = rec.size["street"], rec.size["drop"]
    tall = wide  # a street is as wide as its houses are high
    e0 = wide / 2 + drop  # house front, the arcade being as deep as it is raised
    e1 = e0 + HOUSE
    bank, bed = CANAL
    deep = -6.0
    # ground, with the drain below everything and the canal on the right
    ground = [(-e1 - wide - 5, deep), (e1 + bank + 3, deep), (e1 + bank + 3, 0), (e1 + bank, 0), (e1 + bank, bed), (e1, bed), (e1, 0),
              (-e1 - wide - 5, 0)]  # fmt: skip
    # the raised street on its vaults, sloping to the slots along the middle
    deck = [(-e1, 0), (e1, 0), (e1, drop), (wide / 2, drop), (0, drop - 0.3), (-wide / 2, drop), (-e1, drop)]
    out = [
        ("ground", ground, [_vault(0, 2.6, -4.4, 3.2), _vault(e0 + HOUSE / 2 - 1, 7.0, -3.6, 3.3)]),
        ("deck", deck, [_vault(-4.6, 6.2, 0.02, 3.0), _vault(4.6, 6.2, 0.02, 3.0), _vault(-e0 - 4.6, 6.4, 0.02, 3.0), _vault(e0 + 6.4, 9.0, 0.02, 3.0)]),
    ]  # fmt: skip
    for s in (-1, 1):
        z, front = drop + tall, wide / 2
        shell = [(e0, drop), (e1, drop), (e1, z), (front, z), (front, drop + 4.6), (e0, drop + 4.6)]
        rooms = [(e0, drop + 0.05, drop + 4.2), (front, drop + 4.9, drop + 8.2), (front, drop + 8.6, drop + 11.6)]
        voids = [[(x0 + 0.7, a), (e1 - 0.7, a), (e1 - 0.7, b), (x0 + 0.7, b)] for x0, a, b in rooms]
        flip = lambda ring: ccw([(s * x, w) for x, w in ring])  # noqa: B023, E731
        out.append(("house", flip(shell), [flip(v) for v in voids]))
    return out


@model("ideal-city")
def ideal(rec: Record) -> Model:
    """Upper street over vaults, houses either side, carts and water outside."""
    m = Model()
    wide, drop = rec.size["street"], rec.size["drop"]
    tall = wide
    back, near = 46.0, -4.0
    e0 = wide / 2 + drop
    e1 = e0 + HOUSE
    for _, outline, voids in _section(rec):
        _along(m, outline, voids, near, back)
    for i in range(-3, 46):
        m.line([(-0.12, i, drop - 0.28), (0.12, i, drop - 0.28), (0.12, i + 0.6, drop - 0.28), (-0.12, i + 0.6, drop - 0.28), (-0.12, i, drop - 0.28)], "x")
    for s in (-1, 1):
        z = drop + tall
        x1, front = s * e1, s * wide / 2
        refs.ridge(m, ((front + x1) / 2, (near + back) / 2), abs(x1 - front) + 1, back - near, z, z + 4.2, "y", z0=z)
        # columns and round arches under the overhang
        step = 4.6
        for j in range(11):
            y = near + 0.5 + step * j
            m.tube((front - s * 0.35, y, drop), (front - s * 0.35, y, drop + 3.0), 0.3, n=8, style="f")
            if j < 10:
                m.line(refs.arch((front - s * 0.02, y + step / 2, drop + 3.0 - 1.9), (0, 1, 0), step - 0.5, 3.3, 10, feet=False), "e")
            for zz, hh in ((drop + 5.6, 2.2), (drop + 9.1, 1.9)):
                m.line(refs.arch((front - s * 0.02, y + step / 2, zz), (0, 1, 0), 1.3, hh, 6), "f")
                m.line(refs.arch((x1 + s * 0.02, y + step / 2, zz), (0, 1, 0), 1.3, hh, 6), "f")
            m.line(refs.arch((x1 + s * 0.02, y + step / 2, 0.02), (0, 1, 0), 2.6, 3.0, 8), "f")
        m.line([(front - s * 0.02, near, drop + 4.7), (front - s * 0.02, back, drop + 4.7)], "f")
    # a round stair between the levels, on the cart street
    c = (-e1 - 3.2, 30.0)
    m.revolve([(2.6, 0), (2.6, drop + 3.2), (0, drop + 5.4)], c, 20)
    m.line(refs.arch((c[0], c[1] - 2.62, 0), (1, 0, 0), 1.5, 2.5, 6), "f")
    m.box((-e1 - 0.6, 30), 1.4, 1.8, drop - 0.3, drop)
    # carts below, boats on the water, people above
    for x, y in ((-e1 - 7.4, 8), (-e1 - 9.5, 24), (-4.6, 0.8)):
        m.box((x, y), 1.5, 3.0, 0.8, 1.7)
        for dx in (-0.85, 0.85):
            w = [(x + dx, y + 0.65 * math.cos(TAU * i / 12), 0.65 + 0.65 * math.sin(TAU * i / 12)) for i in range(13)]
            m.line(w, "e")
        m.box((x, y - 3.1), 0.7, 2.0, 0.7, 1.7)
    for x, y in ((e1 + 6.5, 12), (e1 + 5.0, 31)):
        m.loft([[(x + u * 0.8, y + w * 0.9, -2.7) for u, w in ((-1, -3), (0, -4.4), (1, -3), (1, 3), (0, 4), (-1, 3))],
                [(x + u, y + w, -1.9) for u, w in ((-1, -3), (0, -4.4), (1, -3), (1, 3), (0, 4), (-1, 3))]])  # fmt: skip
        m.person(x, y, -1.9)
    m.line([(e1, near, -2.6), (e1 + 13, near, -2.6)], "a")
    rnd = random.Random(1487)
    for _ in range(26):
        m.person(rnd.uniform(-7.5, 7.5), rnd.uniform(9, 44), drop)
    for _ in range(9):
        m.person(-e1 - rnd.uniform(3, 11), rnd.uniform(1, 44))
    return m


@sheets("ideal-city")
def ideal_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Cutaway", "One stretch of street")
    wide, drop = rec.size["street"], rec.size["drop"]
    half = m.cut((0, 0, 0), (0, -1, 0))
    v = s.view(half, Ortho(-24, 26, 6.5, (0, 0, 0), (330, 378)), sun=sun(45.5, 14, 10.2))
    e1 = wide / 2 + drop + 13.0
    s.dim(v, (-wide / 2, 0, drop), (wide / 2, 0, drop), (0, -22), "street")
    s.dim(v, (-e1 - 3, 0, 0), (-e1 - 3, 0, drop), (-16, 0), "drop", "{:.1f} m")
    s.note(v, "Houses over\nthe arcades", 240, 76, (6.0, 25.9, 15.8))
    s.note(v, "For carts", 40, 200, (-e1 - 8, 18, 0))
    s.note(v, "Drain", 356, 460, (0, 0.5, -3))
    s.note(v, "Boats reach\nthe cellars", 610, 440, (e1 + 6, 0.5, -3))
    return [s]
