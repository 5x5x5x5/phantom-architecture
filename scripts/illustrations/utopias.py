"""Part VII. Post-war utopias."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, add, key, lift, ngon, rect, ring, sun, unit
from .view import Ortho, Persp

# --- Dome over Manhattan ----------------------------------------------------

STREET = 80.5  # metres between numbered streets
AVENUES = [
    -1550, -1464, -1220, -976, -732, -488, -244, 0, 280, 420, 560, 690, 830, 1015,
    1215, 1400,
]  # fmt: skip


def _geodesic(r: float, f: int) -> list[tuple[V, V]]:
    """Struts of the upper half of an icosahedron subdivided f times."""
    a = math.atan(0.5)
    top, low = (0.0, 0.0, 1.0), (0.0, 0.0, -1.0)
    up = [(math.cos(a) * math.cos(TAU * i / 5), math.cos(a) * math.sin(TAU * i / 5), math.sin(a)) for i in range(5)]
    dn = [(math.cos(a) * math.cos(TAU * (i + 0.5) / 5), math.cos(a) * math.sin(TAU * (i + 0.5) / 5), -math.sin(a)) for i in range(5)]
    tris = []
    for i in range(5):
        j = (i + 1) % 5
        tris += [(top, up[i], up[j]), (up[i], dn[i], up[j]), (up[j], dn[i], dn[j]), (dn[i], low, dn[j])]
    struts: dict = {}
    for p, q, s in tris:

        def at(i: int, j: int, p: V = p, q: V = q, s: V = s) -> V:
            k = f - i - j
            v = unit(tuple((p[c] * k + q[c] * i + s[c] * j) / f for c in range(3)))
            return (v[0] * r, v[1] * r, v[2] * r)

        for i in range(f):
            for j in range(f - i):
                o, x, y = at(i, j), at(i + 1, j), at(i, j + 1)
                for a_, b_ in ((o, x), (x, y), (y, o)):
                    ka, kb = key(a_), key(b_)
                    struts[min(ka, kb), max(ka, kb)] = (a_, b_)
    out = []
    for a_, b_ in struts.values():
        if a_[2] < 0 and b_[2] < 0:
            continue
        if (a_[2] < 0) != (b_[2] < 0):
            t = a_[2] / (a_[2] - b_[2])
            c = tuple(a_[i] + (b_[i] - a_[i]) * t for i in range(3))
            a_, b_ = (a_, c) if a_[2] >= 0 else (c, b_)
        out.append((a_, b_))
    return out


def _midtown(m: Model) -> None:
    """The island river to river, x along the streets and y up the avenues."""
    rnd = random.Random(1960)
    for n in range(20, 67):
        y = (n + 0.5 - 43) * STREET
        for x0, x1 in zip(AVENUES, AVENUES[1:]):
            x, dx = (x0 + x1) / 2, x1 - x0 - 28
            core = math.exp(-(((x - 330) / 420) ** 2) - ((n - 47) / 9) ** 2)
            south = 0.55 * math.exp(-(((x - 200) / 380) ** 2) - ((n - 34) / 5) ** 2)
            h = rnd.uniform(14, 30) + (core + south) * rnd.uniform(40, 150)
            parts = 1 if dx < 160 else 2
            for k in range(parts):
                w = dx / parts
                m.box((x - dx / 2 + w * (k + 0.5), y), w - 6, STREET - 20, 0,
                      h * rnd.uniform(0.7, 1.15), style="cf")  # fmt: skip
    m.extend(refs.empire((205, (33.5 - 43) * STREET)))
    for x, n, dx, dy, h in ((715, 42.6, 45, 45, 282), (150, 49.6, 100, 32, 259), (1290, 42.6, 88, 24, 154)):
        m.box((x, (n - 43) * STREET), dx, dy, 0, h, style="c")
    m.revolve([(14, 282), (9, 300), (0, 319)], (715, -0.4 * STREET), 8, style="c")


@model("dome-over-manhattan")
def dome(rec: Record) -> Model:
    """A hemisphere, by Fuller's figures; the lattice is conjecture."""
    m = Model()
    r = rec.size["diameter"] / 2
    for a, b in _geodesic(r, 10):
        m.line([a, b], "a", veil=True)
    m.line(lift(ngon((0, 0), r, 96), 0, close=True), "o")
    _midtown(m)
    return m


@sheets("dome-over-manhattan")
def dome_sheets(rec: Record, m: Model) -> list[Sheet]:
    r = rec.size["diameter"] / 2
    s = Sheet(rec, "Axonometric", "Midtown, looking up the avenues")
    v = s.view(m, Ortho(-14, 12, 0.18, (0, 0, 0), (352, 404)), sun=sun(40.7, 5, 9.5), fade=True)
    s.dim(v, (0, 0, 0), (0, 0, r), (316, 0), "height")
    c = Sheet(rec, "Section across the island", "Looking uptown from 33rd Street", slug=f"{rec.slug}-section")
    street = Model()
    street.extend(m)
    # the section plane passes just south of the Empire State Building
    half = street.cut((0, (32.6 - 43) * STREET, 0), (0, -1, 0))
    half.lines = [g for g in half.lines if not g.veil and g.w != "o"]
    arc = [(r * math.cos(math.radians(a)), 0, r * math.sin(math.radians(a))) for a in range(181)]
    half.line(arc, "o")
    v = c.view(half, Ortho(0, 0, 0.19, (0, 0, 0), (360, 410)), ground=False, window=(30, 58, 690, 411))
    c.dim(v, (0, 0, 0), (0, 0, r), (-120, 0), "height")
    c.dim(v, (-r, 0, 0), (r, 0, 0), (0, 26), "diameter", side=-1)
    c.note(v, "Empire State Building, 381 m", 470, 318, (205, (33.5 - 43) * STREET, 440))
    return [s, c]


# --- Plan for Tokyo Bay --------------------------------------------------------


def _leaves(m: Model, c: P2, wide: float, high: float, long: float, bays: int, turn: float) -> None:
    """Terraced housing: two concave leaves that nearly meet at a slotted ridge."""
    out = Model()
    ridge = high * 0.15
    a, thick = wide / 2 - ridge, high * 0.085
    k = 14

    def skin(t: float, off: float) -> P2:
        """t runs from the ridge (0) to the water (1)."""
        q = math.pi / 2 * t
        return (wide / 2 - (a + off) * math.cos(q), max(high - (high + off) * math.sin(q), 0.0) if t < 1 else 0.0)

    outer = [skin(i / k, 0) for i in range(k + 1)]
    inner = [skin(i / k, thick) for i in range(k + 1)]
    bay = long / bays
    for i in range(bays):
        y0, y1 = -long / 2 + bay * i + 3, -long / 2 + bay * (i + 1) - 3
        for s in (-1, 1):
            b = out.body()
            loop = [(s * x, z) for x, z in [*outer, *inner[::-1]]]
            clean = [p for j, p in enumerate(loop) if math.dist(p, loop[j - 1]) > 0.01]
            clean = clean if s < 0 else clean[::-1]
            # the end walls, split into convex strips so that they fill cleanly
            for y, flip in ((y0, s > 0), (y1, s < 0)):
                for j in range(k):
                    quad = [outer[j], outer[j + 1], inner[j + 1], inner[j]]
                    pts = [(s * x, y, z) for x, z in quad]
                    out.face(pts if flip else pts[::-1], b, soft=True)
            for j in range(k):
                for edge, flip in ((outer, s < 0), (inner, s > 0)):
                    (xa, za), (xb, zb) = edge[j], edge[j + 1]
                    if math.dist((xa, za), (xb, zb)) < 0.01:
                        continue
                    pts = [(s * xa, y0, za), (s * xb, y0, zb), (s * xb, y1, zb), (s * xa, y1, za)]
                    out.face(pts if flip else pts[::-1], b, soft=True)
            top = [(s * outer[0][0], y0, high), (s * inner[0][0], y0, high),
                   (s * inner[0][0], y1, high), (s * outer[0][0], y1, high)]  # fmt: skip
            out.face(top if s > 0 else top[::-1], b)
            for j in range(1, 3 * k):  # floors, every third one a street
                x, z = skin(j / (3 * k), -0.3)
                if z > 1:
                    out.line([(s * x, y0, z), (s * x, y1, z)], "f" if j % 6 == 0 else "x")
            for q in range(1, 6):
                y = y0 + (y1 - y0) * q / 6
                out.line([(s * skin(j / k, -0.3)[0], y, skin(j / k, -0.3)[1]) for j in range(k)], "x")
    out.box((0, 0), wide * 0.62, long - 4, 0, 4, style="f")
    m.add(out, (*c, 0.0), turn)


def _suspended_road(m: Model, x: float, y0: float, y1: float, span: float, wide: float) -> None:
    deck, top = 40.0, 150.0
    m.box((x, (y0 + y1) / 2), wide, y1 - y0, deck - 4, deck)
    k = round((y1 - y0) / span)
    for i in range(k + 1):
        y = y0 + (y1 - y0) * i / k
        for s in (-1, 1):
            m.box((x + s * (wide / 2 + 4), y), 8, 12, 0, top)
        m.box((x, y), wide, 8, top - 14, top - 6)
        if i == k:
            break
        for s in (-1, 1):
            xs = x + s * (wide / 2 + 4)
            step = (y1 - y0) / k
            cable = [(xs, y + step * t / 24, deck + 6 + (top - deck - 8) * (t / 12 - 1) ** 2) for t in range(25)]
            m.line(cable, "e")
            for p in cable[1:-1]:
                m.line([p, (p[0], p[1], deck)], "x")


def _offices(m: Model, c: P2, rec: Record, plan: list[str]) -> None:
    """Service cores on a square grid, with lattice slabs bridging between them."""
    core, pitch = rec.size["core"], rec.size["pitch"]
    rnd = random.Random(1961)
    at = {}
    for j, row in enumerate(plan):
        for i, ch in enumerate(row):
            if ch != ".":
                at[i, j] = (c[0] + i * pitch, c[1] + j * pitch, 150.0 + 100 * rnd.random())
    for (i, j), (x, y, h) in at.items():
        m.box((x, y), core, core, 0, h)
        for di, dj in ((1, 0), (0, 1)):
            if (i + di, j + dj) not in at or rnd.random() < 0.12:
                continue
            z = 65.29 if (i + j + di) % 2 else 65.29 + 65.32 + 8
            over = pitch * 0.28
            lo, hi = -over * 0.72, pitch + over
            for a, b in ((lo, hi),):
                deep, k = 65.32 * 0.72, 9
                ring_ = []
                for zz, more in ((z, 0.0), (z + deep, 14.0)):
                    p = [(a - more, -core * 0.36), (b + more, -core * 0.36), (b + more, core * 0.36), (a - more, core * 0.36)]
                    ring_.append([(x + u, y + v, zz) if di else (x - v, y + u, zz) for u, v in p])
                m.loft(ring_)
                for s in (-1, 1):  # the lattice on its long faces
                    for q in range(1, k):
                        u = a + (b - a) * q / k
                        v = s * (core * 0.36 + 0.2)
                        m.line([(x + u, y + v, z), (x + u, y + v, z + deep)] if di else
                               [(x - v, y + u, z), (x - v, y + u, z + deep)], "x")  # fmt: skip
                    for q in range(1, 5):
                        zz = z + deep * q / 5
                        v = s * (core * 0.36 + 0.2)
                        m.line([(x + a, y + v, zz), (x + b, y + v, zz)] if di else
                               [(x - v, y + a, zz), (x - v, y + b, zz)], "x")  # fmt: skip


@model("tokyo-bay")
def tokyo(rec: Record) -> Model:
    m = Model()
    big = (rec.size["width"], rec.size["height"], 640, 4)
    small = (rec.size["small_width"], rec.size["small_height"], 490, 4)
    road = 0.0
    m.box((-560, road), 1500, 46, 6, 12)
    for x, side, unit_ in ((-60, 1, big), (-620, -1, big), (-60, -1, small), (-560, 1, small), (-1080, -1, small)):
        long = unit_[2]
        y = road + side * (long / 2 + 95)
        _leaves(m, (x, y), *unit_, 0.0)
        m.box((x, road + side * 60), 22, 76, 5, 11)
    _suspended_road(m, 380, -900, 1100, 1000, 40)
    _suspended_road(m, 1330, -900, 1100, 1000, 40)
    _offices(m, (520, -640), rec, ["XXXX", "XX.X", "XXXX", ".XXX", "XXXX", "XX.X", "XXX."])
    m.box((855, 100), 860, 1700, 0, 5, style="f")
    return m


@sheets("tokyo-bay")
def tokyo_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "One branch road and one link of the axis")
    scene = Model()
    scene.extend(m)
    for x, y, t in ((-900, 260, 20), (-330, -330, -30), (-1150, 330, 60), (150, -700, 10)):
        refs.ship(scene, (x, y), 60, t)
    v = s.view(scene, Ortho(-32, 24, 0.24, (160, 0, 0), (360, 290)), sun=sun(35.6, 10, 9.2))
    big = (-620, -(320 + 95))
    w = rec.size["width"] / 2
    s.dim(v, (big[0] - w, big[1] - 320, 0), (big[0] + w, big[1] - 320, 0), (7, 34), "width", side=-1)
    s.note(v, "Terraced housing", 44, 110, (-96.8, 493.3, 56.8))
    s.note(v, "Branch road", 44, 216, (-1180, 0, 12))
    s.note(v, "Offices between\ncores 200 m apart", 560, 92, (1119.3, 158.1, 158.7))
    s.note(v, "Axis, on\nsuspension bridges", 560, 400, (380, -700, 40))
    return [s]


# --- Fun Palace -------------------------------------------------------------------

FT = 0.3048


@model("fun-palace")
def fun_palace(rec: Record) -> Model:
    m = Model()
    long, wide, h = rec.size["length"], rec.size["width"], rec.size["height"]
    bay = 60 * FT
    t = 15 * FT
    lines = [y * FT for y in (-180, -120, 0, 120, 180)]  # rows of towers, across
    x0 = -7 * bay
    m.box((0, 0), long + 6, wide + 6, -7, -0.6)
    m.box((0, 0), long, wide, -0.6, 0)

    def tower(x: float, y: float) -> None:
        q = t / 2
        for a, b in ((-q, -q), (q, -q), (q, q), (-q, q)):
            m.line([(x + a, y + b, 0), (x + a, y + b, h)], "e")
        k = 7
        for a, b in (((-q, -q), (q, -q)), ((q, -q), (q, q))):
            m.line([(x + (a, b)[i % 2][0], y + (a, b)[i % 2][1], h * i / k) for i in range(k + 1)], "x")
        m.line([(x - q, y - q, h), (x + q, y - q, h), (x + q, y + q, h), (x - q, y + q, h), (x - q, y - q, h)], "e")

    for j, y in enumerate(lines):
        for i in range(15):
            if j != 2 or i % 2 == 0:
                tower(x0 + i * bay, y)
        for z in (h, h - 3):  # rails and the girder beneath them
            m.line([(x0 - t / 2, y, z), (-x0 + t / 2, y, z)], "e")
        m.line([(x0 + (i / 2) * bay, y, h - 3 * (i % 2)) for i in range(29)], "x")

    def gantry(x: float) -> None:
        reach = 415 * FT / 2
        for s in (-2.2, 2.2):
            for z in (h + 1, h + 5):
                m.line([(x + s, -reach, z), (x + s, reach, z)], "o")
            m.line([(x + s, -reach + reach * i / 12, h + 1 + 4 * (i % 2)) for i in range(25)], "f")
        for y in (lines[1], lines[3]):
            m.box((x, y), 6, 3, h, h + 1.2)
        m.box((x, 22), 7, 7, h - 1.5, h + 1)
        for a, b in ((-2, -2), (2, 2)):
            m.line([(x + a, 22 + b, 26), (x, 22, h - 1.5)], "f")

    gantry(-78)
    gantry(52)
    # hung from them, or standing: auditoria, decks, screens
    m.box((-76, 20), 38, 24, 10, 26)
    m.box((-76, 20), 30, 16, 26, 27)
    m.box((8, -17), 30, 26, 4, 18)
    m.box((52, 22), 16, 13, 14, 26)
    m.box((88, -20), 34, 20, 7, 8)
    m.box((88, -20), 34, 1, 8, 19)
    for x in (-100, -64, -10, 27, 63, 100):  # suspended walkways across
        m.box((x, 0), 3, lines[3] - lines[1], 21.4, 22)
        for s in (-1.4, 1.4):
            m.line([(x + s, lines[1], 23.2), (x + s, lines[3], 23.2)], "x")
    rnd = random.Random(1964)
    for s in (0, 1):  # small decks stacked in the side aisles
        y = (lines[0] + lines[1]) / 2 if s == 0 else (lines[3] + lines[4]) / 2
        for i in range(14):
            for z in (8, 16, 24):
                if rnd.random() < 0.45:
                    x = x0 + (i + 0.5) * bay
                    m.box((x, y), bay - t - 1, 60 * FT - t, z, z + 0.6)
                    if rnd.random() < 0.5:
                        m.box((x, y), 8, 8, z + 0.6, z + 4.2)
    for x0_, y0_, y1_ in ((-40, -32, 0), (40, 0, 32)):  # folding sky-blinds
        k = 16
        pts = [(x0_ + 34 * i / k, h - 1.6 * (i % 2)) for i in range(k + 1)]
        m.ribbon([(x, y0_, z) for x, z in pts], [(x, y1_, z) for x, z in pts])
    for x, y, a, z in ((-100, -20, 35, 8), (-34, 12, 205, 10), (26, -30, 60, 8), (70, 6, 160, 14), (112, 14, 200, 8)):
        r = 80 * FT
        d = (math.cos(math.radians(a)), math.sin(math.radians(a)))
        m.line([(x + r * math.cos(TAU * i / 48), y + r * math.sin(TAU * i / 48), 0.05) for i in range(49)], "ad")
        m.beam((x, y, 1), (x + d[0] * r, y + d[1] * r, z), 2.4, 1.6)
        m.revolve([(2.6, 0), (2.6, 1)], (x, y), 16)
    for _ in range(90):
        m.person(rnd.uniform(-125, 125), rnd.uniform(-34, 34), 0)
    return m


@sheets("fun-palace")
def fun_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Towers 60 and 120 ft apart")
    v = s.view(m, Ortho(-33, 33, 2.12, (0, 0, 0), (360, 268)), sun=sun(51.5, 15, 9.5))
    x, y = rec.size["length"] / 2, rec.size["width"] / 2
    s.dim(v, (-x, -y, 0), (x, -y, 0), (12, 34), "length", side=-1)
    s.dim(v, (-x, y, 0), (-x, -y, 0), (-14, 30), "width", side=-1)
    s.note(v, "Travelling crane", 200, 92, (59.9, 11.7, 36))
    s.note(v, "Floors hung\nas needed", 44, 130, (-28.7, -18.3, 35.9))
    s.note(v, "Lattice tower", 590, 400, (5.5 * 60 * FT - 7.5 * FT + 30 * FT, -187.5 * FT, 10))
    return [s]


# --- Walking City --------------------------------------------------------------------


@model("walking-city")
def walking(rec: Record) -> Model:
    m = Model()
    long = rec.assumed["length"]
    hull = long / 2.65
    belly = hull * 0.44
    zc = belly + hull / 2
    deep = hull * 0.46

    # half-height and droop of the section at stations along the hull
    table = [(0, 0.10), (0.03, 0.17), (0.08, 0.27), (0.16, 0.40), (0.26, 0.48), (0.4, 0.5),
             (0.62, 0.5), (0.8, 0.49), (0.9, 0.47), (0.96, 0.42), (1.0, 0.33)]  # fmt: skip

    def girth(t: float) -> float:
        for (t0, r0), (t1, r1) in zip(table, table[1:]):
            if t <= t1 + 1e-9:
                q = (t - t0) / (t1 - t0)
                return (r0 + (r1 - r0) * q) * hull
        return table[-1][1] * hull

    def skin(t: float, a: float, k: float = 1.0) -> V:
        """Angle a runs from the keel (−90°) up either side to the spine."""
        r = girth(t) * k
        c, s = math.cos(a), math.sin(a)
        y = math.copysign(abs(c) ** 0.7, c) * r / (0.5 * hull) * deep
        z = math.copysign(abs(s) ** 0.8, s) * r * (0.86 if s < 0 else 1.0)
        return (-long / 2 + long * t, y, zc + z - hull * 0.05 * (1 - t) * (t < 0.3))

    n, stations = 40, [t for t, _ in table]
    fine = sorted({*stations, 0.05, 0.12, 0.2, 0.33, 0.5, 0.7})
    b = m.body()
    rings = [[skin(t, TAU * i / n) for i in range(n)] for t in fine]
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            for tri in ((r0[i], r0[j], r1[j]), (r0[i], r1[j], r1[i])):
                m.face(tri, b, soft=True)
    m.face(rings[0][::-1], b)
    m.face(rings[-1], b)

    lines = 22
    for s in (-1, 1):  # storeys of windows, two of them dark
        for i in range(1, lines):
            a = -1.15 + 2.1 * i / lines
            ang = a if s > 0 else math.pi - a
            run = [skin(0.05 + 0.92 * q / 30, ang, 1.004) for q in range(31)]
            m.line(run, "f" if i % 7 else "e")
        for lo in (0.05, 0.42):
            up = [skin(0.07 + 0.88 * q / 30, (lo + 0.07) if s > 0 else math.pi - lo - 0.07, 1.006) for q in range(31)]
            dn = [skin(0.07 + 0.88 * q / 30, lo if s > 0 else math.pi - lo, 1.006) for q in range(31)]
            m.ribbon(dn, up, tone=3, style="x")
        for q in range(1, 44):  # mullions
            t = 0.06 + 0.9 * q / 44
            run = [skin(t, (-1.0 + 1.85 * i / 8) if s > 0 else math.pi + 1.0 - 1.85 * i / 8, 1.004) for i in range(9)]
            m.line(run, "x")
        for t, a in ((0.13, 0.05), (0.13, 0.5), (0.24, -0.35), (0.5, -0.35), (0.545, -0.35), (0.5, 0.24),
                     (0.55, 0.24), (0.76, 0.24), (0.76, -0.35), (0.9, 0.0)):  # fmt: skip
            c0 = skin(t, a if s > 0 else math.pi - a, 1.0)
            m.tube((c0[0], c0[1] - s * 2, c0[2]), (c0[0], c0[1] + s * 2.2, c0[2]), hull * 0.026, n=16, tone=1)
        for t in (0.3, 0.46, 0.71, 0.86):  # lifts climbing the outside
            run = [skin(t, (-0.9 + 2.1 * i / 7) if s > 0 else math.pi + 0.9 - 2.1 * i / 7, 1.03) for i in range(8)]
            for p, q in zip(run, run[1:]):
                m.tube(p, q, hull * 0.018, n=8)
    # two shells of roof with the superstructure standing in the gap
    for t0, t1, up in ((0.27, 0.62, 1.20), (0.69, 0.95, 1.16)):
        ks, js = 9, 8
        grid = [[skin(t0 + (t1 - t0) * i / ks, 0.38 + (math.pi - 0.76) * j / js,
                      up - 0.10 * abs(i / ks - 0.45) * 2 - 0.05 * (j % 2)) for j in range(js + 1)]
                for i in range(ks + 1)]  # fmt: skip
        for i in range(ks):
            m.ribbon(grid[i], grid[i + 1], tone=3)
        for i in range(ks + 1):
            m.line(grid[i], "f")
        for j in range(js + 1):
            m.line([g[j] for g in grid], "f")
    top = zc + hull / 2
    for x, y, dx, dy, z1 in ((0.655, 0, 14, 30, 9), (0.655, 8, 9, 10, 16), (0.655, -9, 9, 9, 13)):
        m.box((-long / 2 + long * x, y), dx, dy, top - 8, top + z1)
    for t, y, tall in ((0.3, -16, 26), (0.42, 14, 40), (0.61, -4, 32), (0.665, 12, 46), (0.79, -10, 34), (0.93, 8, 30)):
        x = -long / 2 + long * t
        m.tube((x, y, top - 14), (x, y, top + tall - 7), 1.5, n=8)
        m.revolve([(2.9, top + tall - 7), (3.3, top + tall - 4), (2.6, top + tall - 1), (0, top + tall)], (x, y), 12)
    x = -long / 2 + long * 0.93
    m.box((x, 8), 20, 2.4, top + 30, top + 31.5)
    # pods under the belly
    for t, y, r in ((0.3, 0, 9), (0.5, 0, 14), (0.72, 0, 10)):
        x = -long / 2 + long * t
        m.revolve([(r * 0.6, belly - 6), (r, belly - 2), (r, belly + 9)], (x, y), 20)
    # eight legs, each in telescoping sections, and their feet
    for s in (-1, 1):
        for t, lean in ((0.22, -33), (0.46, -10), (0.66, 10), (0.91, 33)):
            hip = skin(t, -0.62 if s > 0 else math.pi + 0.62, 0.94)
            drop = hip[2] - 4
            foot = (hip[0] + drop * math.tan(math.radians(lean)), hip[1] + s * drop * 0.42, 4.0)
            m.tube(tuple(hip[i] - (0, s * 4, 0)[i] for i in range(3)),
                   tuple(hip[i] + (0, s * 5, -2)[i] for i in range(3)), hull * 0.11, n=24)  # fmt: skip
            k = 6
            pts = [tuple(hip[i] + (foot[i] - hip[i]) * q / k for i in range(3)) for q in range(k + 1)]
            for q in range(k):
                r = hull * (0.062 - 0.006 * q)
                m.tube(pts[q], pts[q + 1], r, r * 0.95, n=16)
            m.revolve([(hull * 0.075, 0), (hull * 0.075, 5), (hull * 0.045, 9)], (foot[0], foot[1]), 24)
    return m


@sheets("walking-city")
def walking_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Standing off Manhattan")
    scene = Model()
    scene.extend(m)
    rnd = random.Random(5)
    for i in range(26):
        x = -420 + i * 34
        h = rnd.uniform(40, 95) + 110 * math.exp(-(((x - 160) / 130) ** 2))
        scene.box((x, 330 + rnd.uniform(-14, 14)), 28, 30, 0, h, style="cf", tone=-1)
    scene.line([(-450, 300, 0), (480, 300, 0)], "c")
    v = s.view(scene, Ortho(-20, 12, 1.5, (0, 0, 0), (345, 398)), sun=sun(40.7, 10, 9.2))
    long = rec.assumed["length"]
    s.dim(v, (-long / 2, 0, 0), (long / 2, 0, 0), (0, 34), "length", "about {:.0f} m, if each row is a storey", side=-1)
    s.note(v, "Rows of windows", 44, 200, (-48.9, -46.7, 113.8))
    s.note(v, "Legs of sliding\ntubes", 600, 340, (142.0, -59.3, 28.8))
    return [s]


# --- Plug-in City -----------------------------------------------------------------------


def _crane(m: Model, p: V, high: float, jib: float, turn: float) -> None:
    x, y, z = p
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    m.box((x, y), 5, 5, z, z + high)
    tip, tail = (x + c * jib, y + s * jib, z + high), (x - c * jib * 0.35, y - s * jib * 0.35, z + high)
    head = (x, y, z + high + jib * 0.16)
    m.beam(tail, tip, 3.4, 3.4)
    m.line([tail, head, tip], "f")
    hook = (x + c * jib * 0.7, y + s * jib * 0.7, z + high)
    m.line([hook, (hook[0], hook[1], z + high - jib * 0.8)], "f")
    m.box((hook[0], hook[1]), 7, 5, z + high - jib * 0.8 - 5, z + high - jib * 0.8)


@model("plug-in-city")
def plug_in(rec: Record) -> Model:
    m = Model()
    g, h = rec.size["joint"], rec.assumed["height"]
    x0, x1, rise = -8, 8, 4
    # The diagonal frame: tubes at 45° in three planes, crossing at each joint.
    planes = (-g, 0.0)
    for y in planes:
        for i in range(x0, x1 + 1):
            for d in (-1, 1):
                a, b = i, i + d * rise
                z1 = rise
                if b < x0 or b > x1:
                    z1 = abs((x0 if b < x0 else x1) - a)
                    b = a + d * z1
                if z1:
                    m.line([(a * g, y, 0), (b * g, y, z1 * g)], "m" if y == -g else "e", halo=True)
        for k in range(1, rise + 1, 2):
            m.line([(x0 * g, y, k * g), (x1 * g, y, k * g)], "f", halo=True)
    for i in range(x0, x1 + 1, 1):
        for k in range(rise + 1):
            if (i + k) % 2 == 0 and abs(i) <= x1:
                m.line([(i * g, -g, k * g), (i * g, 0, (k + (1 if k < rise else -1)) * g)], "f", halo=True)
    for y in (-g, 0):
        for i in range(x0, x1 + 1):
            for k in range(1, rise + 1):
                if (i + k) % 2 == 0:
                    r = 3.6
                    prof = [(r * math.cos(a), k * g + r * math.sin(a)) for a in (math.pi * (q / 6 - 0.5) for q in range(7))]
                    m.revolve(prof, (i * g, y), 8, tone=3)

    def funnel(x: float, y: float, k: float) -> None:
        """A tower of housing capsules, wider with every floor."""
        z0, z1 = 0.36 * h * k, h * k
        r0, r1 = 24 * k, 97 * k

        def r(z: float) -> float:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)

        m.revolve([(15 * k, 0), (15 * k, z0)], (x, y), 20)
        rows = 26
        prof = []
        for i in range(rows):
            za, zb = z0 + (z1 - z0) * i / rows, z0 + (z1 - z0) * (i + 1) / rows
            prof += [(r(za) + 1.5, za), (r(za) + 1.5, zb)]
        m.revolve(prof, (x, y), 48)
        for i in range(rows):  # one capsule beside another
            za, zb = z0 + (z1 - z0) * i / rows, z0 + (z1 - z0) * (i + 1) / rows
            many = round(TAU * r(za) / 11)
            for q in range(many):
                a = TAU * (q + 0.5 * (i % 2)) / many
                c = (x + (r(za) + 1.6) * math.cos(a), y + (r(za) + 1.6) * math.sin(a))
                m.line([(*c, za), (*c, zb)], "x")
        m.revolve([(r1 - 6, z1), (r1 - 6, z1 + 3)], (x, y), 48)

    funnel(5.0 * g, 3.4 * g, 1.0)
    funnel(-1.6 * g, 3.9 * g, 1.0)
    _crane(m, (-1.6 * g + 40, 3.9 * g, h + 3), 16, 70, 200)
    # masts of drums: the stopover apartments
    for x, y, top, k in ((-9.8, -0.6, 0.94, 5), (-8.8, 0.9, 0.7, 4), (-10.6, 0.8, 0.58, 3)):
        c = (x * g, y * g)
        m.revolve([(4, 0), (4, top * h)], c, 10)
        for q in range(k):
            z = 22 + (top * h - 30) * q / k
            m.revolve([(12, z), (12, z + (top * h - 30) / k - 13)], c, 20)
            for t in range(1, 6):
                zz = z + ((top * h - 30) / k - 13) * t / 6
                m.line(lift(ngon(c, 12.1, 20), zz, close=True), "x")
    _crane(m, (-9.8 * g, -0.6 * g, 0.94 * h), 8, 74, 10)
    # stepped housing laid against the frame at 45°
    for x, s, rows in ((-3.0, 1, 9), (2.4, 1, 8), (0.6, -1, 5)):
        for q in range(rows):
            z = 14 + q * 15
            m.box((x * g + s * q * 15, -g * 0.5), 26, g * 0.82, z, z + 11)
            for t in range(1, 5):
                yy = -g * 0.5 - g * 0.41 + g * 0.82 * t / 5
                for e in (-13, 13):
                    m.line([(x * g + s * q * 15 + e, yy, z), (x * g + s * q * 15 + e, yy, z + 11)], "x")
    # a plaza hung in the frame
    lens = [(0.5, 100), (26, 106), (44, 118), (46, 122), (0.5, 122)]
    m.revolve(lens, (1.3 * g, -g * 0.5), 32, tone=1)
    for x in (-6.5, 6.5):  # the routes, with a crane over each
        for dx in (-0.5, 0.5):
            for y in (-1.25, -0.25):
                m.box(((x + dx) * g, y * g), 6, 6, 0, 250)
        for z in (60, 120, 180, 244):
            m.box((x * g, -0.75 * g), g, 3, z, z + 5)
            m.box(((x - 0.5) * g, -0.75 * g), 3, g, z, z + 5)
            m.box(((x + 0.5) * g, -0.75 * g), 3, g, z, z + 5)
        _crane(m, ((x + 0.5) * g, -0.75 * g, 249), 14, 62, 0 if x < 0 else 180)
    return m


@sheets("plug-in-city")
def plug_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "After the ‘Max Pressure Area’ section, 1964")
    v = s.view(m, Ortho(-24, 14, 0.73, (-40, 0, 0), (360, 424)), sun=sun(51.5, 12, 9.4), fade=True)
    g, h = rec.size["joint"], rec.assumed["height"]
    s.dim(v, (5.0 * g, 3.4 * g, 0), (5.0 * g, 3.4 * g, h), (192, 0), "height", "about {:.0f} m, by scaling")
    s.dim(v, (g, -g, 0), (2 * g, -g, 0), (2, 12), "joint", "{:.1f} m", side=-1)
    s.note(v, "Tower of capsules", 372, 80, (-1.6 * g + 60, 3.9 * g - 70, h - 12))
    s.note(v, "Crane", 600, 180, (300, -33.7, 264.7))
    s.note(v, "Diagonal tubes", 520, 456, (4.5 * g, -g, 0.5 * g))
    return [s]


# --- Continuous Monument ------------------------------------------------------------------


def _gridded(m: Model, lo: V, hi: V, u: float, skip: str = "") -> None:
    """A box ruled with one square grid on every face."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    m.box(((x0 + x1) / 2, (y0 + y1) / 2), x1 - x0, y1 - y0, z0, z1)
    e = 0.02 * u

    def steps(a: float, b: float) -> list[float]:
        k = round((b - a) / u)
        return [a + (b - a) * i / k for i in range(1, k)]

    for x in (x0 - e, x1 + e):
        for y in steps(y0, y1):
            m.line([(x, y, z0), (x, y, z1)], "x")
        for z in steps(z0, z1):
            m.line([(x, y0, z), (x, y1, z)], "x")
    for y in (y0 - e, y1 + e):
        for x in steps(x0, x1):
            m.line([(x, y, z0), (x, y, z1)], "x")
        for z in steps(z0, z1):
            m.line([(x0, y, z), (x1, y, z)], "x")
    for z in (z0 - e, z1 + e):
        for x in steps(x0, x1):
            m.line([(x, y0, z), (x, y1, z)], "x")
        for y in steps(y0, y1):
            m.line([(x0, y, z), (x1, y, z)], "x")


@model("continuous-monument")
def monument(rec: Record) -> Model:
    """After *On the Rocky Coast*, counted off in squares of its own grid."""
    m = Model()
    u = rec.assumed["square"]
    top, far = 25 * u, 200 * u
    _gridded(m, (-5 * u, -20 * u, 14 * u), (0, far, top), u)
    for i in range(5):
        y = 12 * u + i * 40 * u
        _gridded(m, (0, y, 20 * u), (15 * u, y + 5 * u, top), u)
        _gridded(m, (15 * u, y, 0), (20 * u, y + 5 * u, top), u)
    # the cliff: strata stepping in and out along the shore
    rnd = random.Random(1969)
    edge = []
    y = -20 * u
    while y < far:
        x = rnd.uniform(2, 7) * u + 3 * u * math.sin(y / (17 * u))
        edge.append((x, y))
        y += rnd.uniform(3, 7) * u
    edge.append((edge[-1][0], far))
    for (xa, ya), (xb, yb) in zip(edge, edge[1:]):
        rings = []
        for z, out in ((0, 2.2), (3, 1.6), (6.5, 1.5), (7, 0.9), (10.5, 0.8), (11, 0.2), (15, 0)):
            rings.append([(-14 * u, ya, z * u), (xa + out * u, ya, z * u), (xb + out * u * 0.9, yb, z * u), (-14 * u, yb, z * u)])
        m.loft(rings, style="f", soft=True)
    return m


@sheets("continuous-monument")
def monument_sheets(rec: Record, m: Model) -> list[Sheet]:
    u = rec.assumed["square"]
    s = Sheet(rec, "Perspective", "After ‘On the Rocky Coast’, 1969")
    cam = Persp((42 * u, -40 * u, 34 * u), az=19, el=0, f=560, put=(420, 172))
    scene = Model()
    scene.extend(m)
    far = add(cam.eye, cam.away, 2500 * u)  # the horizon
    scene.line([(p[0], p[1], 0.0) for p in (add(far, cam.right, k * u) for k in (-3000, 3000))], "c")
    v = s.view(scene, cam, sun=sun(43.8, 8, 14.4), ground=False)
    s.note(v, "One square: no\nsize was given", 60, 200, (0, -8.6, 129.2))
    s.note(v, "Rocks and sea", 470, 440, (84.7, 150, 20.2))
    return [s]
