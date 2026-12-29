"""Buildings as geometry: a small solid-modelling kernel, in metres.

``x`` runs east (right on a plan), ``y`` north (up on a plan), ``z`` up. Faces
are planar polygons wound anticlockwise seen from outside, so their normals
point out. A model also carries free lines: lattice members, or detail drawn on
a surface.

Standard library only, so the drawings build anywhere Python does.
"""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field, replace

V = tuple[float, float, float]
P2 = tuple[float, float]
P3 = tuple[float, float, float]

TAU = math.tau

# (radius, height) as fractions of the tree's height
TREES: dict[str, list[P2]] = {
    "round": [(0.03, 0), (0.03, 0.3), (0.26, 0.42), (0.33, 0.62), (0.22, 0.87), (0, 1)],
    "cypress": [(0.02, 0), (0.02, 0.07), (0.09, 0.12), (0.11, 0.3), (0.07, 0.7), (0, 1)],
}


def sub(a: V, b: V) -> V:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def add(a: V, b: V, k: float = 1.0) -> V:
    return (a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k)


def cross(a: V, b: V) -> V:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def dot(a: V, b: V) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def unit(a: V) -> V:
    k = math.sqrt(dot(a, a)) or 1.0
    return (a[0] / k, a[1] / k, a[2] / k)


def lerp(a: V, b: V, t: float) -> V:
    return (
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    )


def newell(loop: Sequence[V]) -> V:
    """The unit normal of a planar loop; robust to collinear corners."""
    x = y = z = 0.0
    for i, a in enumerate(loop):
        b = loop[(i + 1) % len(loop)]
        x += (a[1] - b[1]) * (a[2] + b[2])
        y += (a[2] - b[2]) * (a[0] + b[0])
        z += (a[0] - b[0]) * (a[1] + b[1])
    return unit((x, y, z))


def fix(p: V) -> V:
    """Round to a micrometre, so that no platform's last digit shows."""
    return (round(p[0], 6), round(p[1], 6), round(p[2], 6))


def key(p: V) -> tuple[int, int, int]:
    """A hashable millimetre position, for matching shared corners."""
    return (round(p[0] * 1000), round(p[1] * 1000), round(p[2] * 1000))


@dataclass(frozen=True)
class Face:
    loops: tuple[tuple[V, ...], ...]  # the first is the outline, the rest holes
    normal: V
    body: int  # faces of one body share edges and are capped together
    soft: bool = False  # part of a curved surface: draw no facet edges
    part: str = ""  # names a moving part, or the ground
    tone: int = 0  # -1 never shaded, 0 plain, 1 half, 2 full, 3 dark material
    open: bool = False  # a sheet with no inside: visible from both sides
    cut: bool = False  # the solid a section plane has passed through
    style: str = ""  # draws all this face's edges in one weight class


@dataclass(frozen=True)
class Line:
    pts: tuple[V, ...]
    w: str = "f"  # weight class: o outline, e edge, f fine, m member, x hairline
    part: str = ""
    halo: bool = False  # break farther members where this one crosses them
    veil: bool = False  # part of a see-through skin: lighter on the far side


@dataclass
class Model:
    faces: list[Face] = field(default_factory=list)
    lines: list[Line] = field(default_factory=list)
    figures: list[tuple[V, float]] = field(default_factory=list)  # people: feet, height
    trees: list[tuple[V, float, str]] = field(default_factory=list)  # foot, height, kind
    turns: dict[str, P3] = field(default_factory=dict)  # part: pivot x, y, hours
    bodies: int = 0

    # --- building ---------------------------------------------------------

    def body(self) -> int:
        self.bodies += 1
        return self.bodies

    def face(self, loop: Iterable[V], body: int | None = None, **kw) -> None:
        pts = tuple(fix(p) for p in loop)
        self.faces.append(
            Face((pts,), newell(pts), self.body() if body is None else body, **kw)
        )

    def person(self, x: float, y: float, z: float = 0.0, h: float = 1.8) -> None:
        """Someone standing here, to give the scale."""
        self.figures.append(((x, y, z), h))

    def tree(self, p: P2, h: float, z: float = 0.0, kind: str = "round") -> None:
        """A tree; kept as a point so that a planted model stays small."""
        self.trees.append(((p[0], p[1], z), h, kind))

    def planted(self) -> Model:
        """This model with its trees grown into solids."""
        out = Model(self.faces[:], self.lines[:], self.figures[:], bodies=self.bodies)
        for (x, y, z), h, kind in self.trees:
            prof = [(r * h, z + t * h) for r, t in TREES[kind]]
            out.revolve(prof, (x, y), 8, style="x", tone=2 if kind == "cypress" else 0)
        return out

    def line(self, pts: Iterable[V], w: str = "f", **kw) -> None:
        self.lines.append(Line(tuple(fix(p) for p in pts), w, **kw))

    def loft(self, rings: Sequence[Sequence[V]], cap: bool = True, **kw) -> int:
        """Skin a stack of rings, each anticlockwise from above, lowest first."""
        b = self.body()
        for lo, hi in zip(rings, rings[1:]):
            k = len(lo)
            for i in range(k):
                j = (i + 1) % k
                quad = [lo[i], lo[j], hi[j], hi[i]]
                loop: list[V] = []
                for p in quad:
                    if not loop or key(p) != key(loop[-1]):
                        loop.append(p)
                if key(loop[0]) == key(loop[-1]):
                    loop.pop()
                if len(loop) < 3:
                    continue
                if len(loop) == 4 and not _planar(loop):
                    self.face((loop[0], loop[1], loop[2]), b, **{**kw, "soft": True})
                    self.face((loop[0], loop[2], loop[3]), b, **{**kw, "soft": True})
                else:
                    self.face(loop, b, **kw)
        if cap:
            flat = {k: v for k, v in kw.items() if k != "soft"}
            for ring, up in ((rings[0], False), (rings[-1], True)):
                if len({key(p) for p in ring}) > 2:
                    self.face(ring if up else ring[::-1], b, **flat)
        return b

    def prism(
        self, base: Sequence[P2], z0: float, z1: float, top: float = 1.0, **kw
    ) -> int:
        """Extrude a plan polygon, scaling the top about its centre."""
        base = ccw(base)
        cx = sum(p[0] for p in base) / len(base)
        cy = sum(p[1] for p in base) / len(base)
        lo = [(x, y, z0) for x, y in base]
        hi = [(cx + (x - cx) * top, cy + (y - cy) * top, z1) for x, y in base]
        return self.loft([lo, hi], **kw)

    def slab(
        self, outline: Sequence[P2], holes: Sequence[Sequence[P2]], z0: float,
        z1: float, **kw,
    ) -> int:
        """Extrude a plan polygon that has holes through it."""
        b = self.body()
        rims = [ccw(outline), *(ccw(h)[::-1] for h in holes)]
        for rim, soft in zip(rims, [False, *(len(h) > 16 for h in holes)]):
            for i, p in enumerate(rim):
                q = rim[(i + 1) % len(rim)]
                self.face([(*p, z0), (*q, z0), (*q, z1), (*p, z1)], b, soft=soft, **kw)
        top = tuple(tuple(fix((x, y, z1)) for x, y in rim) for rim in rims)
        low = tuple(tuple(fix((x, y, z0)) for x, y in rim[::-1]) for rim in rims)
        self.faces.append(Face(top, (0.0, 0.0, 1.0), b, **kw))
        self.faces.append(Face(low, (0.0, 0.0, -1.0), b, **kw))
        return b

    def box(
        self,
        c: P2,
        dx: float,
        dy: float,
        z0: float,
        z1: float,
        turn: float = 0.0,
        **kw,
    ) -> int:
        return self.prism(rect(c, dx, dy, turn), z0, z1, **kw)

    def beam(self, p: V, q: V, wide: float, deep: float = 0.0, **kw) -> int:
        """A straight member of rectangular section from p to q."""
        d = unit(sub(q, p))
        side = unit(cross(d, (0.0, 0.0, 1.0))) if abs(d[2]) < 0.999 else (1.0, 0.0, 0.0)
        up = cross(side, d)
        a, b = wide / 2, (deep or wide) / 2
        ends = [
            [add(add(c, side, s * a), up, t * b) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for c in (p, q)
        ]
        # wound so that the normals point out whichever way the member runs
        return self.loft([e[::-1] for e in ends], **kw)

    def tube(self, p: V, q: V, r0: float, r1: float = 0.0, n: int = 12, **kw) -> int:
        """A round member from p to q, tapering if a second radius is given."""
        d = unit(sub(q, p))
        side = unit(cross(d, (0.0, 0.0, 1.0))) if abs(d[2]) < 0.999 else (1.0, 0.0, 0.0)
        up = cross(d, side)
        ends = []
        for c, r in ((p, r0), (q, r1 or r0)):
            ends.append([
                add(add(c, side, r * math.cos(TAU * i / n)), up, r * math.sin(TAU * i / n))
                for i in range(n)
            ])  # fmt: skip
        return self.loft(ends, soft=True, **kw)

    def ribbon(self, low: Sequence[V], high: Sequence[V], **kw) -> int:
        """A thin curved band between two edges, visible from both sides."""
        b = self.body()
        for i in range(len(low) - 1):
            quad = [low[i], low[i + 1], high[i + 1], high[i]]
            loop = [p for j, p in enumerate(quad) if key(p) != key(quad[j - 1])]
            if len(loop) == 4 and not _planar(loop):
                self.face((loop[0], loop[1], loop[2]), b, soft=True, open=True, **kw)
                self.face((loop[0], loop[2], loop[3]), b, soft=True, open=True, **kw)
            elif len(loop) > 2:
                self.face(loop, b, soft=True, open=True, **kw)
        return b

    def revolve(
        self,
        prof: Sequence[P2],
        c: P2 = (0.0, 0.0),
        n: int = 64,
        turn: float = 0.0,
        soft: bool = True,
        **kw,
    ) -> int:
        """Spin a (radius, height) profile, listed from the bottom up."""
        return self.loft(
            [ring(c, max(r, 0.0), n, z, turn) for r, z in prof], soft=soft, **kw
        )

    def lathe(
        self, prof: Sequence[P2], c: P2 = (0.0, 0.0), n: int = 96, **kw
    ) -> int:
        """Spin a closed (radius, height) outline: a solid with voids or a shell."""
        prof = ccw(prof)
        b = self.body()
        rings = [ring(c, max(r, 0.0), n, z) for r, z in prof]
        for i, lo in enumerate(rings):
            hi = rings[(i + 1) % len(rings)]
            for a in range(n):
                quad = [lo[a], lo[(a + 1) % n], hi[(a + 1) % n], hi[a]]
                loop = [p for k, p in enumerate(quad) if key(p) != key(quad[k - 1])]
                if len(loop) > 2:
                    self.face(loop, b, soft=True, **kw)
        return b

    def add(
        self, other: Model, move: V = (0.0, 0.0, 0.0), turn: float = 0.0, k: float = 1.0
    ) -> None:
        a = math.radians(turn)
        ca, sa = math.cos(a), math.sin(a)

        def f(p: V) -> V:
            x, y, z = p[0] * k, p[1] * k, p[2] * k
            return fix(
                (x * ca - y * sa + move[0], x * sa + y * ca + move[1], z + move[2])
            )

        self.extend(other.mapped(f))

    def mapped(self, f: Callable[[V], V]) -> Model:
        """Move every point. The map must keep flat faces flat."""
        out = Model(bodies=self.bodies)
        for g in self.faces:
            loops = tuple(tuple(f(p) for p in lp) for lp in g.loops)
            out.faces.append(replace(g, loops=loops, normal=newell(loops[0])))
        out.lines = [replace(g, pts=tuple(f(p) for p in g.pts)) for g in self.lines]
        out.figures = [(f(p), h) for p, h in self.figures]
        out.trees = [(f(p), h, kind) for p, h, kind in self.trees]
        return out

    def extend(self, other: Model) -> None:
        b = self.bodies
        self.faces += [replace(g, body=g.body + b) for g in other.faces]
        self.lines += other.lines
        self.figures += other.figures
        self.trees += other.trees
        self.bodies += other.bodies

    # --- measuring --------------------------------------------------------

    def points(self) -> Iterable[V]:
        for g in self.faces:
            for lp in g.loops:
                yield from lp
        for g in self.lines:
            yield from g.pts

    def bounds(self) -> tuple[V, V]:
        ps = list(self.points())
        return (
            tuple(min(p[i] for p in ps) for i in range(3)),
            tuple(max(p[i] for p in ps) for i in range(3)),
        )

    def edges(self) -> list[tuple[V, V, list[Face]]]:
        """Every edge of the solids once, with the faces that meet on it."""
        seen: dict = {}
        for g in self.faces:
            for lp in g.loops:
                for i, a in enumerate(lp):
                    b = lp[(i + 1) % len(lp)]
                    ka, kb = key(a), key(b)
                    if ka == kb:
                        continue
                    k = (g.body, min(ka, kb), max(ka, kb))
                    if k in seen:
                        seen[k][2].append(g)
                    else:
                        seen[k] = (a, b, [g])
        return list(seen.values())

    # --- cutting ----------------------------------------------------------

    def cut(self, at: V, normal: V, cap: bool = True) -> Model:
        """Remove what lies on the normal's side of a plane and cap the solids."""
        nm = unit(normal)

        def side(p: V) -> float:
            return dot(sub(p, at), nm)

        out = Model(bodies=self.bodies)
        slices: dict[int, list[tuple[V, V]]] = defaultdict(list)
        for g in self.faces:
            loops = []
            hits: list[V] = []
            for lp in g.loops:
                new: list[V] = []
                for i, a in enumerate(lp):
                    b = lp[(i + 1) % len(lp)]
                    da, db = side(a), side(b)
                    if da <= 1e-9:
                        new.append(a)
                    if (da > 1e-9) != (db > 1e-9):
                        p = lerp(a, b, da / (da - db))
                        new.append(p)
                        hits.append(p)
                if len(new) > 2:
                    loops.append(tuple(new))
            if loops:
                out.faces.append(replace(g, loops=tuple(loops)))
            if cap and len(hits) > 1 and not g.open:
                axis = cross(g.normal, nm)
                hits.sort(key=lambda p: dot(p, axis))
                slices[g.body] += list(zip(hits[::2], hits[1::2]))
        for g in self.lines:
            run: list[V] = []
            for a, b in zip(g.pts, g.pts[1:]):
                da, db = side(a), side(b)
                if da <= 1e-9 and not run:
                    run = [a]
                if (da > 1e-9) != (db > 1e-9):
                    p = lerp(a, b, da / (da - db))
                    if run:
                        out.lines.append(replace(g, pts=(*run, p)))
                        run = []
                    else:
                        run = [p, b]
                elif da <= 1e-9:
                    run.append(b)
            if len(run) > 1:
                out.lines.append(replace(g, pts=tuple(run)))
        out.figures = [(p, h) for p, h in self.figures if side(p) < 0]
        out.trees = [t for t in self.trees if side(t[0]) < 0]
        for segs in slices.values():
            loops = _chain(segs)
            if loops:
                out.faces.append(Face(tuple(loops), nm, out.body(), cut=True))
        return out


def _planar(q: Sequence[V]) -> bool:
    nm = cross(sub(q[1], q[0]), sub(q[2], q[0]))
    size = math.sqrt(dot(nm, nm)) or 1.0
    off = abs(dot(sub(q[3], q[0]), nm)) / size
    return off < 1e-4 * math.dist(q[0], q[2])


def _chain(segs: list[tuple[V, V]]) -> list[tuple[V, ...]]:
    """Join loose segments into closed loops by matching their ends."""

    def k(p: V) -> tuple[int, int, int]:
        return (round(p[0] * 50), round(p[1] * 50), round(p[2] * 50))

    ends: dict = defaultdict(list)
    for i, (a, b) in enumerate(segs):
        if k(a) != k(b):
            ends[k(a)].append((i, b))
            ends[k(b)].append((i, a))
    used: set[int] = set()
    loops = []
    for i, (a, b) in enumerate(segs):
        if i in used or k(a) == k(b):
            continue
        used.add(i)
        loop = [a, b]
        while k(loop[-1]) != k(a):
            step = next(((j, q) for j, q in ends[k(loop[-1])] if j not in used), None)
            if step is None:
                break
            used.add(step[0])
            loop.append(step[1])
        if len(loop) > 3:
            loops.append(tuple(loop[:-1]))
    return loops


# --- plan shapes ------------------------------------------------------------


def ccw(p: Sequence[P2]) -> list[P2]:
    a = sum(
        p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1]
        for i in range(len(p))
    )
    return list(p) if a > 0 else list(p)[::-1]


def rect(c: P2, dx: float, dy: float, turn: float = 0.0) -> list[P2]:
    a = math.radians(turn)
    ca, sa = math.cos(a), math.sin(a)
    return [
        (c[0] + u * ca - v * sa, c[1] + u * sa + v * ca)
        for u, v in (
            (-dx / 2, -dy / 2),
            (dx / 2, -dy / 2),
            (dx / 2, dy / 2),
            (-dx / 2, dy / 2),
        )
    ]


def ngon(c: P2, r: float, n: int, turn: float = 0.0, ry: float | None = None) -> list[P2]:
    a = math.radians(turn)
    ry = r if ry is None else ry
    return [
        (c[0] + r * math.cos(a + TAU * i / n), c[1] + ry * math.sin(a + TAU * i / n))
        for i in range(n)
    ]


def ring(c: P2, r: float, n: int, z: float, turn: float = 0.0) -> list[V]:
    return [(x, y, z) for x, y in ngon(c, r, n, turn)]


def lift(p: Iterable[P2], z: float, close: bool = False) -> list[V]:
    out = [(x, y, z) for x, y in p]
    return [*out, out[0]] if close else out


def sun(lat: float, decl: float, hour: float) -> V:
    """The unit vector toward the sun, for a latitude, declination and solar hour."""
    la, de, h = math.radians(lat), math.radians(decl), math.radians(15 * (hour - 12))
    return fix(
        (
        -math.cos(de) * math.sin(h),
        math.cos(la) * math.sin(de) - math.sin(la) * math.cos(de) * math.cos(h),
        math.sin(la) * math.sin(de) + math.cos(la) * math.cos(de) * math.cos(h),
        )
    )
