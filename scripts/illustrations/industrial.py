"""Part III. Into the industrial."""

from __future__ import annotations

import math

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import TAU, P2, V, Model, lift, ngon, rect, ring, sun
from .view import Ortho, Persp


def windows(
    m: Model, a: V, along: V, up: V, cols: int, rows: int, wide: float, high: float,
    gap: P2 = (0.5, 0.5), out: V = (0.0, 0.0, 0.0), **kw,
) -> None:  # fmt: skip
    """A grid of panes on a wall: ``along`` and ``up`` step one bay and one storey.

    ``wide`` and ``high`` are fractions of the bay and the storey.
    """
    for i in range(cols):
        for j in range(rows):
            quad = []
            for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
                s = i + gap[0] * (1 - wide) + u * wide
                t = j + gap[1] * (1 - high) + v * high
                quad.append(tuple(a[k] + along[k] * s + up[k] * t + out[k] for k in range(3)))
            m.face(quad, **{"style": "x", "open": True, **kw})


# --- Città Nuova ----------------------------------------------------------------

RAKE = math.tan(math.radians(9))
STOREY = 4.0


def _stepped_house(m: Model, x0: float, x1: float, k: float = 1.0) -> None:
    """A raked slab of flats, its lifts in a tower that stands clear of it."""
    top = 13 * STOREY * k
    back = 27 * k
    side = [(0.0, 0.0), (back, 0.0), (back, top), (top * RAKE, top)]
    b = m.body()
    for x, flip in ((x0, False), (x1, True)):
        loop = [(x, y, z) for y, z in side]
        m.face(loop if flip else loop[::-1], b)
    for i, (y, z) in enumerate(side):
        y1, z1 = side[(i + 1) % 4]
        m.face([(x0, y, z), (x1, y, z), (x1, y1, z1), (x0, y1, z1)][:: 1 if i != 1 else 1], b)
    s = STOREY * k
    w = (x1 - x0) / 10
    glass = (0.0, -0.05, 0.0)
    # three storeys of glazed base, then ten of terraced flats
    windows(m, (x0 + w, 0.6 * RAKE, 0.6), (w / 2, 0, 0), (0, 2.8 * s * RAKE, 2.8 * s),
            16, 1, 0.8, 0.94, out=glass, tone=3)  # fmt: skip
    for j in range(3, 13):
        z = j * s
        m.box(((x0 + x1) / 2, z * RAKE - 0.5), x1 - x0, 1.4, z - 0.25, z + 0.25)
        windows(m, (x0 + 0.5 * w, (z + 0.9) * RAKE, z + 0.9), (w * 0.75, 0, 0),
                (0, 2.4 * k * RAKE, 2.4 * k), 12, 1, 0.55, 1.0, out=glass, tone=3)  # fmt: skip
    # the lift tower: masonry below, iron and glass above, three stacks on top
    c, y, wide = (x0 + x1) / 2, -8.0 * k, 7.0 * k
    pier, head = 24.0 * k, 57.0 * k
    m.box((c, y), wide, wide, 0, pier)
    m.box((c, y), wide - 0.8, wide - 0.8, pier, head, tone=2)
    for i in range(5):
        u = -wide / 2 + 0.4 + (wide - 0.8) * i / 4
        for p in ((c + u, y - wide / 2 + 0.35), (c - wide / 2 + 0.35, y + u), (c + wide / 2 - 0.35, y + u)):
            m.line([(*p, pier), (*p, head)], "f")
    for i in range(3):
        m.revolve([(1.1 * k, head), (1.1 * k, head + 3 * k)], (c + (i - 1) * 2.3 * k, y), 12, tone=3)
    for j in range(5, 13):  # a bridge a floor, each longer than the last
        z = j * s
        y1 = z * RAKE
        m.box((c, (y + wide / 2 + y1) / 2), 3.2 * k, y1 - y - wide / 2 + 0.6, z - 0.3, z + 0.3)
        for t in (-1, 1):
            m.line([(c + t * 1.5 * k, y + wide / 2, z + 1.4), (c + t * 1.5 * k, y1, z + 1.4)], "f")


def _girder(m: Model, a: V, b: V, high: float, wide: float, bays: int) -> None:
    """A pair of open lattice trusses with a deck between them."""
    d = (b[0] - a[0], b[1] - a[1])
    k = math.hypot(*d)
    nx, ny = -d[1] / k * wide / 2, d[0] / k * wide / 2

    def at(t: float, s: float, z: float) -> V:
        return (a[0] + d[0] * t + nx * s, a[1] + d[1] * t + ny * s, a[2] + (b[2] - a[2]) * t + z)

    m.loft([[at(0, -1, z), at(1, -1, z), at(1, 1, z), at(0, 1, z)] for z in (-0.5, 0)])
    for s in (-1, 1):
        for z in (0, high):
            m.line([at(0, s, z), at(1, s, z)], "o")
        m.line([at(i / bays, s, high * (i % 2)) for i in range(bays + 1)], "e")
        for i in range(bays + 1):
            m.line([at(i / bays, s, 0), at(i / bays, s, high)], "f")


def _cage(m: Model, c: P2, wide: float, z0: float, pier: float, z1: float, masts: bool) -> None:
    m.box(c, wide, wide, z0, pier)
    m.box(c, wide - 0.8, wide - 0.8, pier, z1, tone=3)
    if masts:
        for s in (-1, 1):
            m.prism(rect((c[0], c[1] + s * wide / 4), 2.4, 2.4), z1, z1 + 9, top=0.45, tone=2)


@model("citta-nuova")
def citta_nuova(rec: Record) -> Model:
    """After the *Casa a gradinata con ascensori dai quattro piani stradali*."""
    m = Model()
    _stepped_house(m, -30, 14)
    _stepped_house(m, 40, 84)
    # Four levels of street, stepping down into a cutting.
    decks = ((110, 27, -17, 0), (110, -17, -33, -5), (110, -33, -50, -10), (110, -50, -84, -15))
    for x1, y1, y0, z in decks:
        m.box(((x1 - 62) / 2, (y0 + y1) / 2), x1 + 62, y1 - y0, -18, z)
    for (x1, _, y0, z), (*_, low) in zip(decks, decks[1:]):
        for i in range(9):  # splayed openings through the retaining walls
            x = -52 + i * 19
            m.face([(x - 5, y0 - 0.05, low), (x + 5, y0 - 0.05, low),
                    (x + 3.4, y0 - 0.05, z - 1.2), (x - 3.4, y0 - 0.05, z - 1.2)],
                   tone=3, open=True, style="e")  # fmt: skip
        m.line([(-62, y0 + 0.3, z + 1.1), (x1, y0 + 0.3, z + 1.1)], "f")
        for i in range(int((x1 + 62) / 4)):
            m.line([(-62 + 4 * i, y0 + 0.3, z), (-62 + 4 * i, y0 + 0.3, z + 1.1)], "x")
    for y in (-54, -55.5, -60, -61.5, -72, -73.5, -78, -79.5):
        m.line([(-62, y, -14.9), (110, y, -14.9)], "f")
    m.box((20, -67), 40, 5, -15, -14.2)
    # Lifts step down with the streets, joined by a girder and a bridge.
    c = -8.0
    _girder(m, (c, -11.5, 15), (c, -36, 15), 3.2, 4.0, 8)
    _cage(m, (c, -41), 9, -10, 10, 22, True)
    _girder(m, (c, -45, 2), (c, -58, 2), 2.4, 3.2, 5)
    _cage(m, (c, -61.5), 6, -15, -2, 7, False)
    for x in (30, 92):  # pylons carrying a high-level street along the cutting
        m.prism(rect((x, -41), 10, 9), -10, 17, top=0.86)
        m.box((x, -41), 5, 5, 17, 24, tone=3)
    m.box((61, -41), 98, 6, 8, 10)
    m.box((61, -44), 98, 0.6, 10, 11.4, tone=2)
    for x, y, z in ((-20, -20, -5), (-14, -21, -5), (4, -24, -5), (22, -13, 0), (28, -12, 0),
                    (-38, -12, 0), (-25, -36, -10), (12, -44, -10), (45, -21, -5)):  # fmt: skip
        m.person(x, y, z, 1.75)
    return m


@sheets("citta-nuova")
def citta_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Perspective", "After the ‘Casa a gradinata’ of 1914")
    cam = Persp((-88, -132, 37), az=-37, el=0, f=640, put=(396, 240))
    v = s.view(m, cam, sun=sun(45.5, 18, 15.4), ground=False)
    s.note(v, "Lift tower", 420, 96, (-6.6, -11.1, 50))
    s.note(v, "Terraces", 60, 130, (-10.9, 27.0, 34.3))
    s.note(v, "Four levels\nof street", 44, 300, (-46, -17.05, -2.5))
    s.note(v, "Bridge", 640, 250, (72, -44, 9))
    return [s]


# --- Hotel Attraction -------------------------------------------------------------


def _paraboloid(
    m: Model, c: P2, r: float, h: float, z0: float = 0.0, ribs: int = 12, n: int = 48,
    **kw,
) -> None:  # fmt: skip
    """A tower whose radius falls as the square root of the height left."""
    k = 22
    ts = [math.sin(math.pi / 2 * i / k) for i in range(k + 1)]
    prof = [(r * math.sqrt(max(1 - t, 0)), z0 + (h - z0) * t) for t in ts]
    m.revolve(prof, c, n, **kw)
    for i in range(ribs):
        a = TAU * (i + 0.5) / ribs
        m.line([(c[0] + q * math.cos(a), c[1] + q * math.sin(a), z) for q, z in prof[:-1]], "x")


@model("hotel-attraction")
def attraction(rec: Record) -> Model:
    m = Model()
    h = rec.size["height"]
    long, wide = rec.size["length"], rec.size["width"]

    def openings(c: P2, r: float, top: float, z0: float, z1: float, rows: int, cols: int, hi: float) -> None:
        for j in range(rows):
            z = z0 + (z1 - z0) * j / rows
            for i in range(cols):
                a = TAU * (i + 0.5) / cols
                da = 0.27 * TAU / cols
                loop = []
                for q in range(5):  # an arched light on the curved wall
                    t = math.pi * q / 4
                    aa, zz = a + da * math.cos(t), z + hi * 0.55 + hi * 0.45 * math.sin(t)
                    loop.append((aa, zz))
                loop += [(a - da, z), (a + da, z)]
                pts = [(c[0] + (_at(r, top, zz) + 0.25) * math.cos(aa),
                        c[1] + (_at(r, top, zz) + 0.25) * math.sin(aa), zz) for aa, zz in loop]  # fmt: skip
                m.line([*pts, pts[0]], "x")

    def _at(r: float, top: float, z: float) -> float:
        return r * math.sqrt(max(1 - z / top, 0))

    _paraboloid(m, (0, 0), 45, 0.92 * h, ribs=16, n=64)
    openings((0, 0), 45, 0.92 * h, 0.64 * h, 0.86 * h, 4, 16, 14)
    # large apses on the axes, small ones between them
    big = [((44, 0), 21, 0.68), ((-44, 0), 21, 0.64), ((0, -40), 24, 0.68), ((0, 40), 24, 0.66)]
    for (x, y), r, t in big:
        _paraboloid(m, (x, y), r - 7.5 * (abs(x) > 1) , t * h, n=40)
        openings((x, y), r - 7.5 * (abs(x) > 1), t * h, 0.08 * h, 0.47 * h, 10, 12, 8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * 33, sy * 33)
            _paraboloid(m, c, 15, 0.47 * h, n=28)
            openings(c, 15, 0.47 * h, 0.08 * h, 0.34 * h, 7, 8, 8)
    # the lower bodies of guest rooms, on arcades, with undulating fronts
    ends = long / 2
    for sx in (-1, 1):
        for y, r, t in ((-ends + 15, 15, 0.33), (ends - 15, 15, 0.37)):
            c = (sx * 24, y)
            wave = [
                [(c[0] + (r - 0.9 + 0.9 * math.cos(9 * a + zz * 0.6)) * math.cos(a),
                  c[1] + (r - 0.9 + 0.9 * math.cos(9 * a + zz * 0.6)) * math.sin(a), zz)
                 for a in (TAU * i / 54 for i in range(54))]
                for zz in (0.07 * h * 0.5 + 9.5 * j for j in range(9))
            ]  # fmt: skip
            m.loft(wave, soft=True)
            z1 = wave[-1][0][2]
            prof = [((r - 1.2) * math.sqrt(1 - q), z1 + (t * h - z1) * q) for q in (i / 10 for i in range(11))]
            m.revolve(prof, c, 32)
            for i in range(9):
                a = TAU * i / 9
                m.revolve([(1.5, 0), (1.5, wave[0][0][2])], (c[0] + (r - 2.2) * math.cos(a), c[1] + (r - 2.2) * math.sin(a)), 6)
            for ring_ in wave[1:-1]:
                m.line([*ring_, ring_[0]], "x")
    # the stem and its one star
    top = 0.92 * h
    m.revolve([(2.4, top - 6), (1.6, h - 12)], n=12)
    ball = [(4.5 * math.cos(a), h - 9 + 4.5 * math.sin(a)) for a in (math.pi * (i / 10 - 0.5) for i in range(11))]
    m.revolve(ball, n=20)
    for i in range(12):
        a = TAU * i / 12
        r1 = 9.0
        m.line([(4.5 * math.cos(a), 0, h - 9 + 4.5 * math.sin(a)), (r1 * math.cos(a), 0, h - 9 + r1 * math.sin(a))], "o")
    return m


def _singer(c: P2) -> Model:
    """The Singer Tower, 187 m, finished in 1908."""
    m = Model()
    m.box((c[0] - 12, c[1]), 60, 36, 0, 58, style="c")
    m.box(c, 20, 20, 58, 150, style="c")
    m.revolve([(13, 150), (12.5, 158), (9, 166), (5, 170), (4, 178), (0, 187)], c, 8, soft=False, style="c")
    return m


def _flatiron(c: P2) -> Model:
    m = Model()
    m.prism([(c[0] - 13, c[1] - 26), (c[0] + 13, c[1] - 26), (c[0] + 3, c[1] + 26), (c[0] - 3, c[1] + 26)], 0, 87, style="c")
    return m


@sheets("hotel-attraction")
def attraction_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "New York towers of 1902 and 1908 beside it")
    scene = Model()
    scene.extend(m)
    scene.extend(_singer((200, 0)))
    scene.extend(_flatiron((-165, 0)))
    v = s.view(scene, Ortho(-24, 9, 1.02, (0, 0, 0), (345, 446)), sun=sun(40.7, 10, 9.6))
    h = rec.size["height"]
    s.dim(v, (0, 0, 0), (0, 0, h), (118, 0), "height")
    s.note(v, "Hall and\nlookout", 180, 120, (-3, -14, 0.84 * h))
    s.note(v, "Guest rooms", 60, 300, (-40, -57, 100))
    s.note(v, "Singer Tower,\n187 m", 610, 250, (200, 0, 187))
    s.note(v, "Flatiron\nBuilding", 60, 400, (-167.2, -26, 60))
    return [s]


# --- Chicago Tribune Column ---------------------------------------------------------


@model("tribune-column")
def tribune(rec: Record) -> Model:
    m = Model()
    h = rec.size["height"]
    dx, dy = 30.5, 41.4  # the plot, 100 ft by 135 ft 11 in
    black = {"tone": 3}
    storey = 3.75
    z = 9 * storey
    m.box((0, 0), dx, dy, 0, z, **black)
    m.box((0, 0), dx + 0.8, dy + 0.8, z - 0.9, z, **black)
    m.box((0, 0), dx - 3, dy - 6, z, z + storey, **black)
    m.box((0, 0), dx - 5.2, dy - 12, z + storey, z + 2 * storey, **black)
    lit = {"tone": -1}
    for s, wide, a, d in (
        (1, dx, (-dx / 2, -dy / 2, 0), (1, 0, 0)), (1, dy, (-dx / 2, dy / 2, 0), (0, -1, 0)),
        (1, dy, (dx / 2, -dy / 2, 0), (0, 1, 0)),
    ):  # fmt: skip
        front = d[0] == 1
        cols = 8 if front else 11
        bay = wide / cols
        out = (0, -0.06, 0) if front else ((-0.06, 0, 0) if d[1] < 0 else (0.06, 0, 0))
        for j in range(9):
            for i in range(cols):
                if front and j < 4 and 2 <= i <= 5:
                    continue
                start = tuple(a[k] + d[k] * bay * i for k in range(3))
                windows(m, (start[0], start[1], j * storey), tuple(c * bay for c in d), (0, 0, storey),
                        1, 1, 0.42, 0.55, out=out, **lit)  # fmt: skip
    # the portal: two fluted columns between the walls, four storeys high
    y = -dy / 2
    m.face([(-6.6, y - 0.05, 0), (6.6, y - 0.05, 0), (6.6, y - 0.05, 12.6), (-6.6, y - 0.05, 12.6)], style="o", open=True, tone=2)
    for x in (-2.6, 2.6):
        m.revolve([(1.15, 0), (0.95, 11)], (x, y - 0.4), 16, tone=0)
        m.box((x, y - 0.4), 2.7, 2.2, 11, 12, tone=0)
    m.box((0, y - 0.3), 14.4, 1.6, 12.4, 14.4, tone=0)
    # the shaft: 24 flutes, 21 storeys, tapering to the neck
    z0, z1 = z + 2 * storey, h - 7.0
    foot, neck, flutes = 12.2, 9.4, 24

    def around(r: float, zz: float) -> list[V]:
        out = []
        for i in range(flutes * 4):
            a = TAU * i / (flutes * 4)
            q = r * (1 - 0.05 * math.sin(math.pi * (i % 4) / 4))
            out.append((q * math.cos(a), q * math.sin(a), zz))
        return out

    m.loft([around(foot, z0), around(neck, z1)], soft=True, **black)
    step = (z1 - z0) / 21
    for j in range(21):
        for i in range(flutes):
            a = TAU * (i + 0.5) / flutes
            za, zb = z0 + step * (j + 0.25), z0 + step * (j + 0.8)
            quad = []
            for zz, e in ((za, -1), (za, 1), (zb, 1), (zb, -1)):
                r = foot + (neck - foot) * (zz - z0) / (z1 - z0)
                r = r * 0.952 + 0.06
                b = a + e * 0.055
                quad.append((r * math.cos(b), r * math.sin(b), zz))
            m.face(quad, open=True, style="x", **lit)
    m.revolve([(neck, z1), (neck + 0.5, z1 + 0.5), (neck + 3.2, z1 + 2.2), (neck + 4.6, h - 3.6)], n=64, **black)
    m.box((0, 0), 32, 32, h - 3.6, h, **black)
    for x, yy in ((-8, -30), (-5, -29), (6, -33), (14, -27), (-19, -26), (22, -12), (24, 4)):
        m.person(x, yy)
    return m


def _as_built(c: P2) -> Model:
    """The tower Howells and Hood put up instead, 141 m."""
    m = Model()
    x, y = c
    m.box(c, 30, 40, 0, 100, style="c")
    m.box(c, 21, 21, 100, 128, style="c")
    m.prism(ngon(c, 8, 8, 22.5), 128, 141, style="c")
    for sx in (-1, 0, 1):
        for sy in (-1, 0, 1):
            if sx or sy:
                m.box((x + sx * 13, y + sy * 15), 3, 3, 100, 112, style="c")
                m.line([(x + sx * 13, y + sy * 15, 112), (x + sx * 9, y + sy * 9, 122)], "c")
    return m


@sheets("tribune-column")
def tribune_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric")
    scene = Model()
    scene.extend(m)
    scene.extend(_as_built((84, -46)))
    v = s.view(scene, Ortho(-32, 10, 2.42, (0, 0, 0), (250, 424)), sun=sun(41.9, 5, 9.4))
    h = rec.size["height"]
    s.dim(v, (0, 0, 0), (0, 0, h), (-104, 0), "height")
    s.note(v, "Polished black\ngranite", 340, 150, (2, -10.2, 90))
    s.note(v, "The tower built\ninstead, by\nHowells and Hood", 592, 112, (90.8, -49.7, 130.7))
    return [s]
