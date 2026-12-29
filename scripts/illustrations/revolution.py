"""Part IV. Revolution."""

from __future__ import annotations

import math
import random

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import TAU, P2, V, Model, lift, ngon, sun
from .view import Ortho, Persp

# --- Tatlin -------------------------------------------------------------------
#
# Measured from the side and end elevations in Punin's pamphlet of 1920. The
# origin is the foot of the mast; x runs along the lean, y across it. The two
# bands wind about an axis tilted by LEAN, so they are set out in a frame that
# leans with it: ``a`` across the axis and ``u`` along it.

LEAN = math.radians(23.5)
UP, OVER = math.cos(LEAN), math.sin(LEAN)

# metres along the axis at each half turn from the outer (left-hand) side
BAND_A = [(0, 109), (0.5, 112), (0.75, 130), (1, 187), (1.25, 246), (1.5, 298),
          (2, 339), (2.5, 322), (2.75, 326), (3, 342)]  # fmt: skip
BAND_B = [(-0.5, 58), (-0.25, 165), (0, 250), (0.5, 231), (0.75, 240), (1, 269),
          (1.25, 322), (1.5, 362), (2, 397), (2.5, 389), (2.8, 398), (3, 409)]  # fmt: skip
GIRTH = [(58, 132), (110, 121), (187, 111), (260, 93), (338, 57.5), (402, 32.5), (460, 25)]
MAST = {"height": 372, "over": 185, "inner": 356, "foot": 38, "tip": 2, "half": (13, 6)}
RUNGS = (57, 115, 166, 211, 246, 278, 312, 338)  # heights of the mast's cross-pieces

# The rooms: where each stands, its size, its height, and the axis it turns on.
ROOMS = {
    "cube": {"at": (-183, 6), "size": (146, 138), "z": (41, 148), "axis": (-183, 6), "hours": 8760},
    "pyramid": {"base": ((-231, -57), (-121, 57)), "apex": (-228, -4), "z": (163, 252), "axis": (-176, 0), "hours": 730},
    "cylinder": {"at": (-198, -2), "radius": 22, "z": (262, 328), "axis": (-198, -2), "hours": 24},
    "hemisphere": {"at": (-209, -2), "radius": 15, "z": (329.5, 344.5), "axis": (-209, -2), "hours": 1},
}  # fmt: skip


def _along(table: list[P2], t: float) -> float:
    """Smooth interpolation through a table (monotone in t)."""
    t = min(max(t, table[0][0]), table[-1][0])
    i = max(j for j in range(len(table) - 1) if table[j][0] <= t + 1e-9)
    (t0, p0), (t1, p1) = table[i], table[i + 1]
    before = table[i - 1] if i else (2 * t0 - t1, 2 * p0 - p1)
    after = table[i + 2] if i + 2 < len(table) else (2 * t1 - t0, 2 * p1 - p0)
    m0 = (p1 - before[1]) / (t1 - before[0]) * (t1 - t0)
    m1 = (after[1] - p0) / (after[0] - t0) * (t1 - t0)
    s = (t - t0) / (t1 - t0)
    s2, s3 = s * s, s * s * s
    return (
        (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0
        + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * m1
    )  # fmt: skip


def _wound(half: float, u: float) -> V:
    """The point ``half`` half-turns round the axis, u metres along it."""
    r = _along(GIRTH, u)
    a = -14 - r - r * math.cos(math.pi * half)
    return (a * UP - u * OVER, -r * math.sin(math.pi * half), max(a * OVER + u * UP, 0))


def _mast(z: float, inner: bool) -> float:
    k = z / MAST["height"]
    return -MAST["over"] * k - (0 if not inner else MAST["foot"] * (1 - k) + MAST["tip"])


@model("tatlin")
def tatlin(rec: Record) -> Model:
    h = rec.size["height"]
    m = Model()

    cube, pyramid, cylinder, half = ROOMS.values()
    m.box(cube["at"], *cube["size"], *cube["z"], part="cube", tone=1)
    (x0, y0), (x1, y1) = pyramid["base"]
    low = lift([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], pyramid["z"][0])
    m.loft([low, [(*pyramid["apex"], pyramid["z"][1])] * 4], part="pyramid", tone=1)
    r = cylinder["radius"]
    m.revolve([(r, z) for z in cylinder["z"]], cylinder["at"], 32, part="cylinder")
    r, z = half["radius"], half["z"][0]
    dome = [(r * math.cos(a), z + r * math.sin(a)) for a in (math.pi / 12 * i for i in range(7))]
    m.revolve(dome, half["at"], 24, part="hemisphere")
    m.turns = {k: (*v["axis"], v["hours"]) for k, v in ROOMS.items()}

    def band(table: list[P2], t0: float, t1: float, drop: float) -> list[V]:
        k = round((t1 - t0) * 44)
        ts = [t0 + (t1 - t0) * i / k for i in range(k + 1)]
        out = []
        for t in ts:
            x, y, z = _wound(t, _along(table, t))
            out.append((x, y, max(z - drop, 0)))
        return out

    for table in (BAND_A, BAND_B):
        edge = (table[0][0], table[-1][0])
        m.ribbon(band(table, *edge, 9), band(table, *edge, 0), tone=3)

    # Struts hang from each pass of a band to the one below it, front and back.
    u1 = (h + 14 * OVER) / UP  # the cage's high side at h
    for k in range(-9, 21):
        t = k / 10
        wrap = t % 2
        stops = [(tt, _along(tb, tt)) for tb in (BAND_A, BAND_B)
                 for tt in (wrap - 2, wrap, wrap + 2)
                 if tb[0][0] <= tt <= tb[-1][0]]  # fmt: skip
        if k < 0:
            continue
        pts = sorted((_wound(tt, u) for tt, u in stops), key=lambda p: p[2])
        if pts[0][2] > 4:  # and from the lowest pass to the ground
            x, y, z = pts[0]
            m.line([(x + z * math.tan(LEAN) * 0.7, y, 0), pts[0]], "e", halo=True)
        for p, q in zip(pts, pts[1:]):
            m.line([p, q], "f" if k % 2 else "e", halo=True)

    # the open cage of struts at the head
    for i in range(18):
        t = i / 9
        foot = _wound(t, _along(BAND_B, 2 + t if t <= 1 else 3 - (t - 1)))
        m.line([foot, _wound(t, u1)], "f", halo=True)
    m.line([_wound(i / 24, u1) for i in range(49)], "e", halo=True)
    highest = max(p[2] for p in m.lines[-1].pts)
    assert abs(highest - h) < 1.5, highest

    # The mast: a ladder girder in two planes, wide at the foot.
    top, up_to, (wide, thin) = MAST["height"], MAST["inner"], MAST["half"]

    def side(z: float, inner: bool, y0: float) -> V:
        return (_mast(z, inner), y0 * (wide + (thin - wide) * z / top), z)

    for y0 in (-1, 1):
        m.beam(side(0, False, y0), side(top, False, y0), 5.5, tone=3)
        m.beam(side(0, True, y0), side(up_to, True, y0), 5.5, tone=3)
        for z in RUNGS:
            m.beam(side(z, False, y0), side(z, True, y0), 4, tone=3)
    for z in RUNGS:
        for inner in (False, True):
            m.line([side(z, inner, -1), side(z, inner, 1)], "f", halo=True)
    for s in (-1, 1):  # the arches that brace its foot
        a, b = (-24, 14 * s), (-116, 92 * s)
        arch = []
        for i in range(25):
            c = math.pi * i / 24
            k = (1 - math.cos(c)) / 2
            arch.append((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 56 * math.sin(c) ** 0.8))
        m.ribbon([(x, y, max(z - 5, 0)) for x, y, z in arch], arch, tone=3)
    # a flag at the tip, as drawn
    x, z = _mast(top, False), top
    m.line([(x, 0, z), (x, 0, z + 20)], "f")
    m.face([(x, 0, z + 20), (x + 15, 0, z + 15), (x + 19, 0, z + 6), (x, 0, z + 9)],
           open=True, style="a", tone=2)  # fmt: skip
    return m


@sheets("tatlin")
def tatlin_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Petrograd, midsummer, early afternoon")
    h = rec.size["height"]
    scene = Model()
    scene.extend(m)
    scene.extend(refs.eiffel((170, 60), 10))
    v = s.view(scene, Ortho(-9, 7, 0.92, (0, 0, 0), (440, 442)), sun=sun(59.9, 23.4, 13.5), fade=True)
    s.dim(v, (-209, -2, 0), (-209, -2, h), (-128, 0), "height")
    for text, y, to in (
        ("Half-sphere:\none turn an hour", 130, (-206, -14, 336)),
        ("Cylinder:\none a day", 196, (-193, -23.4, 285.8)),
        ("Pyramid:\none a month", 262, (-184.8, -41.4, 189.3)),
        ("Cube:\none a year", 328, (-241.1, -63, 134.9)),
    ):
        s.note(v, text, 440 if y < 240 else 36, y, to)
    s.note(v, "Eiffel Tower", 600, 110, (170, 60, 326))
    return [s]


# --- Ferriss --------------------------------------------------------------------


def _ribs(m: Model, c: P2, dx: float, dy: float, z0: float, z1: float, bay: float, **kw) -> None:
    """A block whose walls are ruled with vertical piers."""
    m.box(c, dx, dy, z0, z1, **kw)
    if kw.get("style"):
        return
    for ax, ay, wide, off in ((1, 0, dx, dy), (0, 1, dy, dx)):
        k = max(2, round(wide / bay))
        for i in range(1, k):
            u = -wide / 2 + wide * i / k
            for s in (-1, 1):
                x = c[0] + (u if ax else s * (off / 2 + 0.05))
                y = c[1] + (u if ay else s * (off / 2 + 0.05))
                m.line([(x, y, z0), (x, y, z1)], "x")


def _peak(m: Model, c: P2, h: float, k: float, **kw) -> None:
    """An ordinary tower of the Metropolis: the zoning envelope, squared off."""
    for w, d, t in ((150, 110, 0.16), (112, 84, 0.42), (78, 62, 0.78), (58, 46, 0.93), (40, 32, 1.0)):
        m.box(c, w * k, d * k, 0, h * t, **kw)


@model("ferriss")
def ferriss(rec: Record) -> Model:
    """The Business Center, over the crossing of two highways."""
    m = Model()
    h, side = rec.size["height"], rec.size["flanks"]
    bay = 7.0
    for w, z0, z1 in ((84, 0, 338), (74, 338, 350), (62, 350, 359), (48, 359, h)):
        _ribs(m, (0, 0), w, w, z0, z1, bay)
    for s in (-1, 1):  # shoulders on the four sides, then their buttresses
        for x, y, dx, dy in ((s * 57.5, 0, 31, 62), (0, s * 57.5, 62, 31)):
            _ribs(m, (x, y), dx, dy, 0, 304, bay)
        for x, y, dx, dy in ((s * 82, 0, 18, 46), (0, s * 82, 46, 18)):
            _ribs(m, (x, y), dx, dy, 30, 236, bay)
        for t in (-1, 1):
            _ribs(m, (s * 53, t * 53), 38, 38, 0, 262, bay)
            for x, y in ((s * 50, t * 136), (s * 136, t * 50)):
                _ribs(m, (x, y), 40, 40, 0, side - 14, bay)
                m.box((x, y), 30, 30, side - 14, side - 5)
                m.box((x, y), 20, 20, side - 5, side)
            _ribs(m, (s * 118, t * 118), 78, 78, 0, 48, bay)
            m.box((s * 104, t * 104), 40, 40, 48, 92)
    return m


@sheets("ferriss")
def ferriss_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Perspective", "The Business Center at dusk")
    scene = Model()
    scene.extend(m)
    rnd = random.Random(1929)
    # six-storey streets, with peaks held half a mile apart
    for i in range(-9, 10):
        for j in range(-4, 30):
            x, y = i * 134, j * 134
            if max(abs(x), abs(y)) < 190 or abs(x) < 1 or abs(y) < 1 or (0 < x < 420 and y < -60):
                continue
            near = abs(x) + abs(y) < 900
            for k in (-1, 1) if near else (0,):
                scene.box((x + k * 27, y), 48 if near else 104, 104, 0,
                          rnd.uniform(18, 30), style="cf")  # fmt: skip
    for i in range(-3, 4):
        for j in range(5):
            if i or j:
                x, y = i * 805 + (402 if j % 2 else 0), j * 805
                if abs(x) > 300:
                    _peak(scene, (x, y), rnd.uniform(250, 305), 0.9, style="c")
    cam = Persp((-560, -980, 300), az=-29, el=0, f=700, put=(392, 232))
    v = s.view(scene, cam, sun=sun(40.7, 0, 16.9), gap=2.2)
    h, far = rec.size["height"], rec.size["tower"]
    s.note(v, f"Business Center,\n1,200 ft ({h} m)", 400, 130, (0, -24, h - 2))
    s.note(v, f"Next towers, half a\nmile off ({far} m)", 60, 150, None)
    return [s]
