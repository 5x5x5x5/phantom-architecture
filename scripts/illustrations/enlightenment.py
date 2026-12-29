"""Part II. The Enlightenment."""

from __future__ import annotations

import math
import random
from collections.abc import Callable
from dataclasses import replace

from records import Record

from . import refs
from .registry import model, sheets
from .sheet import Sheet
from .solid import P2, TAU, V, Model, add, ccw, dot, key, lift, ngon, rect, ring, sub, sun
from .view import Ortho

# --- Boullée ----------------------------------------------------------------
# Every proportion is a fraction of the outer diameter, measured from the
# elevation, the plan and the two sections in the Bibliothèque nationale.
GLOBE = {
    "outer": 0.5,
    "inner": 0.45,
    "drums": [[0.79, 0.305], [0.555, 0.425]],  # radius and top of each
    "terrace": 1.035,
    "bowl": [0.285, 0.215],  # half the opening at the foot, and what the cornice adds
    "gallery": [0.60, 0.02, 0.146],  # inner radius, floor, and the vault's own radius
    "mouth": -0.285,
    "arch": [0.10, 0.055],
    "armillary": [0.115, 22.0],  # radius, and the tilt of its band in degrees
}
# The way in, in metres: half the width of the passage and its height, where the
# stair starts and ends, and the level of the floor by the tomb.
WAY = {"half": 2.1, "high": 4.0, "stair": [-21.0, -6.0], "floor": 8.64, "platform": [9.0, 9.0]}
STEPS = {"half": 20.0, "foot": -5.0, "run": 14.0}  # at the terrace's front edge
BEASTS = {"x": [28.0, 46.0], "y": -99.0, "plinth": 3.0}


def _swept(m: Model, prof: list[P2], gap: Callable[[float, float], float], n: int = 72, **kw) -> None:
    """Spin a closed outline, leaving out an arc on the south side.

    ``gap`` gives half the width of the opening, in radians, at a radius and
    height, so that the opening can be bowl-shaped.
    """
    prof = ccw(prof)
    b = m.body()
    rows = []
    for r, z in prof:
        g = gap(r, z)
        a0 = -math.pi / 2 + g
        rows.append([(r * math.cos(a0 + (TAU - 2 * g) * i / n), r * math.sin(a0 + (TAU - 2 * g) * i / n), z) for i in range(n + 1)])
    for i, lo in enumerate(rows):
        hi = rows[(i + 1) % len(rows)]
        for a in range(n):
            for tri in ((lo[a], lo[a + 1], hi[a + 1]), (lo[a], hi[a + 1], hi[a])):
                if len({key(p) for p in tri}) == 3:
                    m.face(tri, b, soft=True, **kw)
    if any(gap(r, z) > 0 for r, z in prof):  # the two sides of the opening
        mid = (sum(p[0] for p in prof) / len(prof), sum(p[1] for p in prof) / len(prof))
        for a, flip in ((0, False), (n, True)):
            g = gap(*mid)
            t = -math.pi / 2 + (g if a == 0 else -g)
            hub = (mid[0] * math.cos(t), mid[0] * math.sin(t), mid[1])
            for i, lo in enumerate(rows):
                p, q = lo[a], rows[(i + 1) % len(rows)][a]
                if key(p) != key(q):
                    m.face((hub, p, q) if flip else (hub, q, p), b, soft=True, **kw)


def _globe(r: float, zc: float, z0: float, z1: float, k: int) -> list[P2]:
    """A sphere's profile between two heights."""
    a0, a1 = (math.asin(max(min((z - zc) / r, 1), -1)) for z in (z0, z1))
    return [(r * math.cos(a0 + (a1 - a0) * i / k), zc + r * math.sin(a0 + (a1 - a0) * i / k)) for i in range(k + 1)]


@model("newton-cenotaph")
def newton(rec: Record) -> Model:
    m = Model()
    d = rec.assumed["diameter"]
    ro, ri, zc = GLOBE["outer"] * d, GLOBE["inner"] * d, d / 2
    (r1, top1), (r2, top2) = [[k * d for k in drum] for drum in GLOBE["drums"]]
    r0 = GLOBE["terrace"] * d

    def none(r: float, z: float) -> float:
        return 0.0

    def bowl(r: float, z: float) -> float:
        """The front of the lower drum, scooped out to show the sphere."""
        half = d * (GLOBE["bowl"][0] + GLOBE["bowl"][1] * math.sin(math.pi / 2 * min(z / top1, 1)))
        return math.asin(min(half / max(r, half), 1)) if r > half else math.asin(min(half / r1, 1))

    foot = 30.0
    zo, zi = zc - math.sqrt(ro**2 - foot**2), zc - math.sqrt(ri**2 - foot**2)
    _swept(m, [*_globe(ro, zc, zo, d, 30), (0, zc + ri), *_globe(ri, zc, zi, zc + ri, 34)[::-1]], none)
    # the drum behind the sphere, with quarter-circle galleries inside it
    hug = [(r + 0.3, z) for r, z in _globe(ro, zc, 0.06 * d, top1, 12)]
    galleries = [(0.60 * d, 0.02 * d), (0.60 * d, 0.166 * d)]
    galleries += [(0.60 * d + 0.146 * d * math.sin(math.pi / 2 * i / 8), 0.02 * d + 0.146 * d * math.cos(math.pi / 2 * i / 8)) for i in range(1, 9)]
    _swept(m, [(hug[0][0], 0), (0.56 * d, 0), (0.56 * d, 0.2 * d), (0.76 * d, 0.2 * d), (0.76 * d, 0), (r1, 0), (r1, top1), *hug[::-1]], bowl)
    _swept(m, [(0.56 * d, 0), (0.60 * d, 0), *galleries, (0.76 * d, 0.02 * d), (0.76 * d, 0.2 * d), (0.56 * d, 0.2 * d)], bowl)
    m.lathe([(r1 - 0.02 * d, top1 - 0.03 * d), (r1 + 0.02 * d, top1 - 0.03 * d), (r1 + 0.02 * d, top1), (r1 - 0.02 * d, top1)], n=96, style="e")
    hug2 = [(r + 0.2, z) for r, z in _globe(ro, zc, top1, top2, 6)]
    m.lathe([(hug2[0][0], top1), (r2, top1), (r2, top2), *hug2[1:][::-1]], n=96)
    m.lathe([(r2 - 1, top2 - 2.4), (r2 + 1.4, top2 - 2.4), (r2 + 1.4, top2), (r2 - 1, top2)], n=96, style="f")
    foot0 = STEPS["foot"]
    m.revolve([(r0, foot0), (r0, 0)], n=96, style="e")
    # the way in: a low passage, a stair, and a platform at the lowest point
    w, high = WAY["half"], WAY["high"]
    (y0, y1), up = WAY["stair"], WAY["floor"]
    head = -14.0  # where the stair comes out through the floor of the sphere

    def lay(outline: list[P2], x0: float = -w, x1: float = w) -> None:
        """Extrude a (y, z) section across the axis."""
        flat = Model()
        flat.slab(ccw(outline), [], x0, x1)
        m.extend(flat.mapped(lambda p: (p[2], p[0], p[1])))

    def bed(y: float) -> float:
        return zc - math.sqrt(ri**2 - y * y)

    mouth = GLOBE["mouth"] * d
    lay([(mouth, high), (y0, high), (head, bed(head) - 0.7), (head, bed(head)), *[(y, bed(y)) for y in (-18, -22, -26, -foot)], (-foot, 8.5), (mouth, 8.5)])
    steps: list[P2] = [(y0, 0.0)]
    count = 24
    for i in range(count):
        z = up * (i + 1) / count
        steps += [(y0 + (y1 - y0) * i / count, z), (y0 + (y1 - y0) * (i + 1) / count, z)]
    lay([(mouth, -2.5), (foot, -2.5), (foot, bed(foot)), *[(y, bed(y)) for y in (24, 18, 12)], (9, up), *steps[::-1], (mouth, 0)])
    under = [(r, zc - math.sqrt(ro**2 - r * r)) for r in (w + 0.5, 7, 12, 18, 24, foot)]
    upper = [(r, bed(r)) for r in (foot, 24, 18, 12, 7, w + 0.5)]
    _swept(m, [*under, *upper], lambda r, z: math.asin(min(w / r, 1.0)), n=48)
    for s in (-1, 1):  # the walls of the passage, out to its mouth, and the platform
        m.box((s * (w + 0.75), (mouth - foot) / 2), 1.5, -mouth - foot + 6, 0, high)
        side = WAY["platform"][0] / 2 - w
        m.box((s * (w + side / 2), 1.5), side, 15, 7.4, up, style="f")
    m.box((0, 2.4), 4.6, 2.4, up, 9.6)  # the tomb, on its step
    m.box((0, 2.4), 3.8, 1.6, 9.6, 11.4)
    # the tunnel mouth
    m.box((0, mouth - 1.0), 30, 2.0, 0, 11)
    wide, tall = [k * d for k in GLOBE["arch"]]
    door = refs.arch((0, mouth - 2.1, 0), (1, 0, 0), wide, tall, 12)
    m.face(door, open=True, tone=3)
    # broad steps up to the terrace, and crouching beasts either side of the bowl
    many = 10
    for i in range(many):
        front = -math.sqrt(r0**2 - STEPS["half"] ** 2) - STEPS["run"] * (many - i) / many
        m.box((0, (front - 148) / 2), 2 * STEPS["half"], -front - 148, foot0, foot0 * (1 - (i + 1) / many), style="f")
    for s in (-1, 1):
        (xa, xb), y, top = BEASTS["x"], BEASTS["y"], BEASTS["plinth"]
        m.box((s * (xa + xb) / 2, y), xb - xa + 5, 8, 0, top, style="f")
        for x in (xa, xb):
            m.box((s * x, y + 0.4), 2.0, 5.4, top, top + 2, style="f")
            m.box((s * x, y - 1.8), 1.7, 1.6, top + 2, top + 4, style="f")
    # two flights up to the altar on the upper drum
    for s in (-1, 1):
        for i in range(9):
            a = math.radians(-90 + s * (13 - 1.35 * i))
            c = ((r2 + 4) * math.cos(a), (r2 + 4) * math.sin(a))
            m.box(c, 2.6, 7, top1, top1 + (top2 - top1) * (i + 1) / 9, math.degrees(a) + 90, style="f")
    m.box((0, -r2 + 2.0), 5, 4, top2, top2 + 4.4, style="f")
    # clipped cypresses, in rings
    for r, z, rows, front in ((r2, top2, 2, 0), (r1, top1, 4, 24), (r0 - 2, 0, 4, 26)):
        for q in range(rows):
            rr = r - 3.4 - 5.4 * q
            many = round(TAU * rr / 6.4)
            for i in range(many):
                a = -90 + 360 * (i + 0.5) / many
                if abs((a + 90 + 180) % 360 - 180) > front and (z > 0 or rr > r1 + 5):
                    if rr > (ro + 2.5 if z == top2 else r2 + 4 if z == top1 else 0):
                        m.tree((rr * math.cos(math.radians(a)), rr * math.sin(math.radians(a))), 10.5, z, "cypress")
    # stars: light let in through the vault
    rnd = random.Random(1687)
    for _ in range(170):
        a, e = rnd.uniform(0, TAU), math.asin(rnd.uniform(-0.05, 0.97))
        p = ((ri - 0.2) * math.cos(e) * math.cos(a), (ri - 0.2) * math.cos(e) * math.sin(a), zc + (ri - 0.2) * math.sin(e))
        t = 0.55
        m.line([(p[0], p[1], p[2] - t), (p[0], p[1], p[2] + t)], "a")
    # the inside of the sphere is dark
    dark = []
    for g in m.faces:
        c = g.loops[0][0]
        inward = dot(g.normal, sub((0, 0, zc), c)) > 0.6 * ri and math.dist(c, (0, 0, zc)) < ri + 0.3
        dark.append(replace(g, tone=3) if inward else g)
    m.faces = dark
    return m


@sheets("newton-cenotaph")
def newton_sheets(rec: Record, m: Model) -> list[Sheet]:
    d = rec.assumed["diameter"]
    s = Sheet(rec, "Axonometric", "The figures are in Boullée's drawing")
    scene = Model()
    scene.extend(m)
    rnd = random.Random(1784)
    for _ in range(34):
        scene.person(rnd.uniform(-36, 36), rnd.uniform(-152, -62))
    v = s.view(scene, Ortho(0, 11, 2.02, (0, 0, 0), (350, 372)), sun=sun(48.9, 14, 15.2))
    s.dim(v, (0, 0, 0), (0, 0, d), (326, 0), "diameter", "about {:.0f} m")
    s.note(v, "Tunnel to\nthe tomb", 60, 446, (2, -0.285 * d - 2.1, 3))
    c = Sheet(rec, "Section by day, looking west", "Points of light are holes in the vault", slug=f"{rec.slug}-section")
    half = m.cut((0, 0, 0), (1, 0, 0))
    for y in (4.6, 6.4, 10):
        half.person(-1.6, y, 8.64 if y < 8 else 8.9)
    for y in (-58, -64, -30, -24):
        half.person(-1.6, y, 0)
    v = c.view(half, Ortho(90, 0, 2.04, (0, 0, 0), (360, 410)), sun=sun(48.9, 12, 16), ground=False)
    c.note(v, "Tomb", 400, 455, (0, 2.4, 10.4))
    c.note(v, "Passage", 150, 455, (-2, -36, 2.4))
    c.note(v, "Gallery", 600, 250, (-30, 105.8, 12))
    return [s, c]


# --- Ledoux -----------------------------------------------------------------


def _hall(m: Model, c: P2, dx: float, dy: float, eaves: float, top: float, turn: float, hip: float = 0.0, **kw) -> None:
    """A hipped block, turned on plan."""
    part = Model()
    refs.ridge(part, (0, 0), dx, dy, eaves, top, "x" if dx >= dy else "y", hip=hip or min(dx, dy) / 2, **kw)
    m.add(part, (*c, 0.0), turn)


@model("chaux")
def chaux(rec: Record) -> Model:
    """The works as built. The centre is the front of the Director's House."""
    m = Model()
    r = rec.size["diameter"] / 2

    def on(a: float, q: float, z: float = 0.0) -> V:
        """Degrees round the arc from the west end, by way of the south."""
        t = math.radians(180 + a)
        return (q * r * math.cos(t), q * r * math.sin(t), z)

    # the Director's House and the stables behind it
    _hall(m, (0, 21), 24, 26, 15, 19, 0, 8)
    m.box((0, 21), 9, 9, 17, 25)
    refs.ridge(m, (0, 4), 24, 8, 14.5, 19, "y")
    for i in range(6):
        x = -9.6 + 3.84 * i
        m.revolve([(0.85, 2), (0.85, 14)], (x, -1.4), 8, style="f")
        for k in range(1, 7):  # drums alternately round and square
            if k % 2:
                m.box((x, -1.4), 2.3, 2.3, 2 + 1.7 * k, 3.7 + 1.7 * k, style="f")
    m.box((0, 0.6), 25, 8.4, 0, 2)
    for i in range(4):
        m.box((0, -4.4 - 0.9 * i), 25, 1.0, 0, 2 - 0.5 * i, style="f")
    _hall(m, (0, 58), 46, 12, 7, 12, 0)
    for s in (-1, 1):  # the boiling halls and the clerks' pavilions
        x = s * 71
        _hall(m, (x, 6), 80, 28, 8, 20, 0, 14)
        refs.ridge(m, (x, -5), 15, 12, 10, 15, "y")
        for u in (-4.6, 0, 4.6):
            m.line(refs.arch((x + u, -11.05, 0), (1, 0, 0), 3.4, 6.6, 8), "f")
        for u in (-28, -20, 20, 28):
            m.box((x + u, -3), 3, 3, 10, 13.4, style="f")
            m.line(refs.arch((x + u, -8.05, 1), (1, 0, 0), 2.6, 4.4, 6), "f")
        _hall(m, (s * 146, 4), 18, 26, 9, 14, 0)
    # five buildings on the arc
    for a in (18, 54, 90, 126, 162):
        gate = a == 90
        for d, long, deep, eaves, top in ((0, 20, 17, 9, 14.5), (-8.2, 21, 13, 6, 10.5), (8.2, 21, 13, 6, 10.5)):
            x, y, _ = on(a + d, 0.635)
            _hall(m, (x, y), long, deep, eaves, top, a + d + 90)
        if gate:
            x, y, _ = on(90, 0.70)
            m.box((x, y + 3), 25, 13, 0, 11.5)
            m.box((x, y + 3), 27, 15, 11.5, 13, style="f")
            for i in range(6):
                m.revolve([(0.9, 0), (0.9, 11.5)], (x - 11 + 4.4 * i, y - 6), 8, style="f")
            m.box((x, y - 5), 27, 5, 11.5, 14.5)
        else:
            x, y, _ = on(a, 0.635)
            for u in (-3.6, 0, 3.6):
                t = math.radians(180 + a)
                n = (-math.cos(t), -math.sin(t))
                p = (x + n[0] * 8.56 - n[1] * u, y + n[1] * 8.56 + n[0] * u, 0.0)
                m.line(refs.arch(p, (-n[1], n[0], 0), 2.6, 5.4, 6), "f")
    # the wall, the workers' gardens and the avenue
    for q, w in ((1.0, "e"), (0.975, "f"), (0.9, "x")):
        m.line([on(3 * i, q) for i in range(61)], w)
    m.line([on(0, 1.0), on(0, 1.0, 0), (-r, 82, 0), (r, 82, 0), on(180, 1.0)], "e")
    walls = [on(3 * i, 1.0) for i in range(61)]
    m.ribbon(walls, [(x, y, 3.0) for x, y, _ in walls])
    m.ribbon([(-r, 0, 0), (-r, 82, 0), (r, 82, 0), (r, 0, 0)], [(-r, 0, 3), (-r, 82, 3), (r, 82, 3), (r, 0, 3)])
    for a in range(6, 175, 4):
        if min(abs(a - k) for k in (0, 36, 72, 108, 144, 180)) > 3 and abs(a - 90) > 4:
            m.line([on(a, 0.70), on(a, 0.9)], "x")
        if abs(a - 90) > 5:
            x, y, _ = on(a, 0.93)
            m.tree((x, y), 9)
        x, y, _ = on(a, 0.535)
        m.tree((x, y), 7)
    for q in (0.12, 0.49):
        m.line([on(3 * i, q) for i in range(4, 57)], "x")
    # the half that was only drawn: the ring closed, and a town around it
    city = rec.assumed["city"] / 2
    for q in (0.56, 0.71, 1.0):
        m.line([(r * q * math.cos(math.radians(a)), r * q * math.sin(math.radians(a)) + 0, 0) for a in range(26 if q == 1 else 14, 155 if q == 1 else 167, 3)], "ad")
    for a in (18, 54, 90, 126, 162):
        t = math.radians(a)
        c = (0.635 * r * math.cos(t), 0.635 * r * math.sin(t))
        plan = rect(c, 58, 15, a + 90)
        for z in (0, 9):
            m.line(lift(plan, z, close=True), "ad")
        for p in plan:
            m.line([(*p, 0), (*p, 9)], "ad")
    m.line(lift(ngon((0, 0), city, 90, 0, city * 0.92), 0, close=True), "ad")
    for i in range(28):
        a = 360 * (i + 0.5) / 28
        t = math.radians(a)
        q = 0.79
        c = (city * q * math.cos(t), city * q * 0.92 * math.sin(t))
        if abs(a - 270) > 9 and abs(a - 90) > 9 and abs(math.sin(t)) > 0.12:
            m.line(lift(rect(c, 44, 26, a + 90), 0, close=True), "ad")
    for s in (-1, 1):  # church and law court
        m.line(lift(rect((s * city * 0.76, 0), 60, 60), 0, close=True), "ad")
    return m


@sheets("chaux")
def chaux_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "Solid line: standing. Dashed: drawn")
    r, city = rec.size["diameter"] / 2, rec.assumed["city"] / 2
    v = s.view(m, Ortho(-16, 36, 0.80, (0, 0, 0), (360, 262)), sun=sun(47, 12, 9.4))
    s.dim(v, (-r, 0, 0), (r, 0, 0), (20, 104), "diameter", side=-1)
    s.note(v, "Director's House", 262, 76, (0, 14, 18.6))
    s.note(v, "Boiling halls", 440, 82, (88, 0, 13))
    s.note(v, "Entrance", 545, 352, on_gate(r))
    s.note(v, "The unbuilt half", 44, 92, None)
    del city
    return [s]


def on_gate(r: float) -> V:
    return (0.0, -0.70 * r + 1, 14.5)


# --- Soane ------------------------------------------------------------------


def _row(m: Model, p: V, q: V, step: float, high: float, out: P2, w: str = "x") -> None:
    """A colonnade in shorthand: shafts, a base line and an entablature."""
    n = max(round(math.dist(p, q) / step), 1)
    o = (out[0] * 0.12, out[1] * 0.12, 0.0)
    for i in range(n + 1):
        c = tuple(p[k] + (q[k] - p[k]) * i / n + o[k] for k in range(3))
        for d in (-0.45, 0.45):
            u = ((q[0] - p[0]) / math.dist(p, q) * d, (q[1] - p[1]) / math.dist(p, q) * d)
            m.line([(c[0] + u[0], c[1] + u[1], c[2]), (c[0] + u[0], c[1] + u[1], c[2] + high)], w)
    for z in (0, high, high + 1.6):
        m.line([add(p, o), add(q, o)] if z == 0 else [add(add(p, o), (0, 0, z)), add(add(q, o), (0, 0, z))], "f")


@model("soane-royal-palace")
def soane(rec: Record) -> Model:
    """A triangle with three courts. The plan is measured off the plate of 1828 by
    fitting a camera to it; the scale is the Pantheon's, whose portico Soane copied."""
    m = Model()
    p = rec.assumed["portico"]
    entry = rec.assumed["side"] / math.sqrt(3)  # centre to a corner entrance
    k = entry / 161.7  # the measured plan, in metres
    order = 0.4275 * p  # the Pantheon's columns against the width of its portico
    base = 5.0
    roof = base + order + 2.9
    mid, face, back = 61.0 * k, 69.5 * k, 54.0 * k  # axis, outer and court wall of a range
    bend, front = 84.0 * k, 82.2 * k  # where the range turns, and the portico's foot

    third = Model()  # one side and one corner, repeated three times, facing south
    def block(x0: float, x1: float, y0: float, y1: float, z: float, z0: float = 0.0, **kw) -> None:
        third.box(((x0 + x1) / 2, (y0 + y1) / 2), x1 - x0, y1 - y0, z0, z, **kw)

    def double(m: Model, c: P2, dx: float, dy: float, along: str) -> None:
        """Two ridged roofs side by side, with a gutter between them."""
        for s in (-1, 1):
            if along == "x":
                refs.ridge(m, (c[0], c[1] + s * dy / 4), dx, dy / 2 - 1.6, roof, roof + 1.8, "x")
            else:
                refs.ridge(m, (c[0] + s * dx / 4, c[1]), dx / 2 - 1.6, dy, roof, roof + 1.8, "y")

    for s in (-1, 1):
        a, b = sorted((s * (p / 2 + 1), s * bend))
        block(a, b, -face, -back, roof)
        block(a, b, -face - 0.8, -back + 0.6, base, style="f")
        double(third, ((a + b) / 2, -(face + back) / 2), b - a, face - back, "x")
        _row(third, (a, -face, base), (b, -face, base), 4.4, order, (0, -1))
        for i in range(10):  # figures on the cornice
            x = a + (b - a) * (i + 0.5) / 10
            third.line([(x, -face + 0.3, roof), (x, -face + 0.3, roof + 2.4)], "e")
        n = 9
        for i in range(n):  # two rows of windows to the court
            x = a + (b - a) * (i + 0.5) / n
            if abs(abs(x) - 47 * k) > 8:
                for z, h in ((base + 1.2, 5.0), (base + 9.4, 2.2)):
                    third.line([(x - 0.8, -back + 0.05, z), (x + 0.8, -back + 0.05, z), (x + 0.8, -back + 0.05, z + h), (x - 0.8, -back + 0.05, z + h), (x - 0.8, -back + 0.05, z)], "e")
        # a small dome on a square attic, with a round bay to the court
        c = (s * 47 * k, -mid)
        third.box(c, 17.6, 17, roof, roof + 3.4)
        third.revolve([(8.2, roof + 3.4), (8.2, roof + 4.4), (7.5, roof + 5.2), (6.7, roof + 7.0), (4.8, roof + 9.0), (2.6, roof + 10.0), (2.6, roof + 10.6)], c, 24)
        third.revolve([(6.8, 0), (6.8, roof)], (c[0], -back), 20)
        for i in range(9):
            t = math.pi * i / 8
            q = (c[0] + 7.2 * math.cos(t), -back + 7.2 * math.sin(t))
            third.line([(*q, base), (*q, base + order)], "x")
    # the portico: eight columns wide, three deep, and the block behind it
    third.box((0, -(front + face) / 2 + 1), p, front - face + 2, 0, base)
    third.box((0, -mid - 0.5), p + 2.4, 22, 0, roof + 6.4)
    third.prism(rect((0, -mid - 0.5), p + 3.6, 23.2), roof + 6.4, roof + 11, top=0.42)
    third.box((0, -mid - 0.5), 9, 5.5, roof + 10, roof + 14)
    refs.ridge(third, (0, -(front + mid + 8) / 2), p, front - mid - 8, roof, roof + 6.8, "y", z0=base + order)
    for i in range(8):
        for j in range(3):
            third.revolve([(0.75, base), (0.66, base + order)], (-p / 2 + 0.75 + (p - 1.5) * i / 7, -front + 1.3 + 4.5 * j), 8, style="f")
    for i in range(6):
        d = 10 - 10 * i / 6
        third.box((0, -front - d / 2), 25, d, 0, base * (i + 1) / 6 - 0.1, style="f")
    for s in (-1, 1):
        third.box((s * 14.6, -front - 5.5), 4.2, 11, 0, base * 0.9, style="f")
        third.person(s * 14.6, -front - 9, base * 0.9, 3.4)
    # the range from this side to the middle
    reach = mid - 11
    third.box((0, -(reach + 16) / 2), 14, reach - 16, 0, roof)
    double(third, (0, -(reach + 16) / 2), 14, reach - 16, "y")
    for s in (-1, 1):
        for i in range(8):
            y = -16 - (reach - 16) * (i + 0.5) / 8
            for z, h in ((base + 1.2, 5.0), (base + 9.4, 2.2)):
                third.line([(s * 7.05, y - 0.8, z), (s * 7.05, y + 0.8, z), (s * 7.05, y + 0.8, z + h), (s * 7.05, y - 0.8, z + h), (s * 7.05, y - 0.8, z)], "e")
    # the corner, facing south
    corner = Model()
    corner.box((0, -124.5 * k), 36, 49 * k, 0, roof)
    corner.box((0, -124.5 * k), 37.2, 50 * k, 0, base, style="f")
    tower = (0.0, -115.0 * k)
    corner.box(tower, 24, 24, roof, roof + 2.4)
    corner.revolve([(10, roof + 2.4), (10, roof + 4.4), (6.6, roof + 4.4), (6.6, roof + 15.9)], tower, 32)
    corner.revolve([(8.8, roof + 15.9), (8.8, roof + 18.6), (9.4, roof + 19.2), (7.8, roof + 19.2), (7.8, roof + 20.8), (6, roof + 20.8), (6, roof + 22.4), (4.4, roof + 22.4), (4.4, roof + 23.6)], tower, 32)
    for i in range(16):
        t = TAU * i / 16
        corner.revolve([(0.55, roof + 4.4), (0.48, roof + 15.9)], (8 * math.cos(t), tower[1] + 8 * math.sin(t)), 6, style="f")
    corner.revolve([(4, roof), (4, roof + 6), (4.6, roof + 6.4), (3, roof + 7.4)], (0, -97 * k), 18)
    for s in (-1, 1):
        _row(corner, (s * 18, -107.5 * k, base), (s * 18, -128 * k, base), 4.4, order, (s, 0))
        # a triumphal arch at each end, with its trophies
        corner.box((s * 17.4, -140.5 * k), 7.4, 25 * k, 0, roof + 4.6)
        corner.line(refs.arch((s * 21.15, -140.5 * k, 0), (0, 1, 0), 6.4, 11.5, 8), "f")
        for y in (-129.6, -134.4, -146.6, -151.4):
            corner.revolve([(0.75, base), (0.66, base + order)], (s * 21.9, y * k), 8, style="f")
        corner.box((s * 17.4, -140.5 * k), 3.6, 7, roof + 4.6, roof + 7.4, style="f")
    refs.ridge(corner, (0, -141 * k), 27, 20 * k, roof, roof + 3.6, "x")
    corner.box((0, -157 * k), 29, 10 * k, 0, base)
    corner.box((0, -156 * k), 28.6, 11.4 * k, base + order, roof)
    for i in range(10):
        for y in (-160.6, -156.4):
            corner.revolve([(0.72, base), (0.62, base + order)], (-13.1 + 26.2 * i / 9, y * k), 8, style="f")
        corner.line([(-13.1 + 26.2 * i / 9, -entry, roof), (-13.1 + 26.2 * i / 9, -entry, roof + 2.4)], "e")
    corner.line([(0, -entry, roof), (0, -entry, roof + 3)], "o")
    for i in range(6):
        d = 11 - 11 * i / 6
        corner.box((0, -entry - d / 2), 19, d, 0, base * (i + 1) / 6 - 0.1, style="f")
    for s in (-1, 1):
        corner.box((s * 11.4, -entry - 6), 3.8, 12, 0, base * 0.9, style="f")
        corner.person(s * 11.4, -entry - 9.6, base * 0.9, 3.2)
    third.add(corner, (0, 0, 0), 60)
    # a fountain in the court behind this corner
    f = (45 * k * math.sin(math.radians(60)), -45 * k * math.cos(math.radians(60)))
    third.revolve([(6.4, 0), (6.4, 1), (5, 1), (5, 1.6)], f, 28, style="f")
    third.revolve([(1, 1), (2.6, 3.4), (0, 3.8)], f, 12, style="f")
    for turn in range(3):
        m.add(third, turn=120 * turn + 60)
    # the rotunda: six sides, a low drum with a frieze, a stepped dome and a group on top
    m.prism(ngon((0, 0), 19.5, 6, 0), 0, roof)
    m.revolve([(16.6, roof), (16.6, roof + 1.6), (14.4, roof + 1.6), (14.4, roof + 6), (15.2, roof + 6.4), (15.2, roof + 7)], n=48)
    dome = []
    for i in range(3):
        dome += [(14.3 - 1.0 * i, roof + 7 + 1.0 * i), (14.3 - 1.0 * i, roof + 8 + 1.0 * i)]
    dome += [(11.6 * math.cos(a), roof + 10 + 7.6 * math.sin(a)) for a in (math.radians(12 * i) for i in range(7))]
    m.revolve([*dome, (3.6, roof + 17.6)], n=48)
    m.line([(0, 0, roof + 17.6), (0, 0, roof + 21)], "o")
    return m


@sheets("soane-royal-palace")
def soane_sheets(rec: Record, m: Model) -> list[Sheet]:
    s = Sheet(rec, "Axonometric", "After Soane's plate of 1828")
    scene = Model()
    scene.extend(m)
    # curved ramps between sphinxes, leading to the arches of the southern corner
    for sgn in (-1, 1):
        for d in (0, 11):
            run = [(sgn * (22 + (62 + d * 0.8) * math.sin(t)), -(135 + d + 58 * (1 - math.cos(t))), 0) for t in (math.radians(52) * i / 14 for i in range(15))]
            scene.line(run, "f")
            for x, y, _ in run[2:-1:2]:
                scene.box((x, y), 1.8, 3.6, 0, 2.4, style="f")
            x, y, _ = run[-1]
            scene.box((x, y), 4, 4, 0, 3)
            scene.tube((x, y, 3), (x, y, 19), 1.2, 1.0, n=10)
            scene.line([(x, y, 19), (x, y, 22.4)], "o")
    rnd = random.Random(1779)
    while len(scene.trees) < 130:
        a, q = rnd.uniform(0, TAU), rnd.uniform(84, 235)
        x, y = q * math.cos(a), q * math.sin(a)
        out = max(x * math.cos(math.radians(t)) + y * math.sin(math.radians(t)) for t in (-30, 90, 210))
        way = min(abs(x * math.sin(math.radians(t)) - y * math.cos(math.radians(t))) + (0 if x * math.cos(math.radians(t)) + y * math.sin(math.radians(t)) > 0 else 999) for t in (-90, 30, 150))
        if out > 104 and way > 34 and not (y < -120 and abs(x) < 92):
            scene.tree((x, y), rnd.uniform(10, 16))
    v = s.view(scene, Ortho(-16, 32, 1.62, (0, -14, 0), (366, 262)), sun=sun(51.5, 14, 9.4))
    s.note(v, "Rotunda", 330, 78, (0, -13, 36), "middle")
    s.note(v, "Portico", 60, 392, (-0.866 * 84, -0.5 * 84, 26))
    s.note(v, "Court and\nfountain", 560, 96, (39, 22.5, 3.7))
    s.note(v, "Corner entrance", 520, 446, (12, -161, 21))
    return [s]


__all__ = ["chaux", "newton", "soane", "ring"]
