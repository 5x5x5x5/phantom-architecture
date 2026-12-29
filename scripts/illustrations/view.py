"""Looking at a model: cameras, computed hidden lines, sun and shadow.

A camera maps metres to sheet units and returns a third number, ``w``, that is
larger the nearer a point is. For both cameras ``w`` is affine across the sheet
on any flat face, so one plane fit per face answers every "what is in front
here?" question, and the same index serves the eye and the sun.
"""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass, field

from .solid import Face, Model, P2, V, add, dot, sub, unit

Rect = tuple[float, float, float, float]

STEP = 1.8  # sheet units between visibility samples
REFINE = 5  # bisections used to place the end of a hidden run


def _axes(az: float, el: float) -> tuple[V, V, V]:
    """Right, up and away-from-viewer, for a view from the south turned by az."""
    a, e = math.radians(az), math.radians(el)
    ca, sa, ce, se = (
        round(f(t), 12) for t, f in zip((a, a, e, e), (math.cos, math.sin) * 2)
    )
    return (ca, sa, 0.0), (-sa * se, ca * se, ce), (-sa * ce, ca * ce, -se)


class Ortho:
    """Parallel projection. el=0 is a true elevation, el=90 a true plan."""

    def __init__(
        self,
        az: float = 0.0,
        el: float = 0.0,
        s: float = 1.0,
        at: V = (0.0, 0.0, 0.0),
        put: P2 = (360.0, 430.0),
    ) -> None:
        self.right, self.up, self.away = _axes(az, el)
        self.s, self.at, self.put = s, at, put

    def __call__(self, p: V) -> V:
        q = sub(p, self.at)
        return (
            self.put[0] + self.s * dot(self.right, q),
            self.put[1] - self.s * dot(self.up, q),
            -dot(self.away, q),
        )

    def back(self, x: float, y: float, w: float) -> V:
        u, v = (x - self.put[0]) / self.s, (self.put[1] - y) / self.s
        return add(add(add(self.at, self.right, u), self.up, v), self.away, -w)

    def toward(self, p: V) -> V:
        return (-self.away[0], -self.away[1], -self.away[2])

    def tol(self, w: float, metres: float) -> float:
        return metres

    def ground(self, x: float, y: float) -> V | None:
        if abs(self.away[2]) < 1e-6:
            return None
        p = self.back(x, y, 0.0)
        return add(p, self.away, -p[2] / self.away[2])

    def prep(self, m: Model) -> Model:
        return m


class Persp:
    """Central projection from an eye point. el=0 keeps verticals vertical."""

    def __init__(
        self,
        eye: V,
        az: float = 0.0,
        el: float = 0.0,
        f: float = 700.0,
        put: P2 = (360.0, 300.0),
        near: float = 1.0,
    ) -> None:
        self.right, self.up, self.away = _axes(az, el)
        self.eye, self.f, self.put, self.near = eye, f, put, near

    def __call__(self, p: V) -> V:
        q = sub(p, self.eye)
        d = max(dot(self.away, q), 1e-6)
        k = self.f / d
        return (
            self.put[0] + k * dot(self.right, q),
            self.put[1] - k * dot(self.up, q),
            1.0 / d,
        )

    def back(self, x: float, y: float, w: float) -> V:
        d = 1.0 / w
        u, v = (x - self.put[0]) * d / self.f, (self.put[1] - y) * d / self.f
        return add(add(add(self.eye, self.right, u), self.up, v), self.away, d)

    def toward(self, p: V) -> V:
        return sub(self.eye, p)

    def tol(self, w: float, metres: float) -> float:
        return metres * w * w

    def ground(self, x: float, y: float) -> V | None:
        ray = sub(self.back(x, y, 1.0), self.eye)
        if ray[2] > -1e-9:
            return None
        return add(self.eye, ray, -self.eye[2] / ray[2])

    def prep(self, m: Model) -> Model:
        at = add(self.eye, self.away, self.near)
        return m.cut(at, tuple(-c for c in self.away), cap=False)


Camera = Ortho | Persp


def _inside(x: float, y: float, loops: Sequence[Sequence[V]]) -> bool:
    odd = False
    for lp in loops:
        x0, y0, _ = lp[-1]
        for x1, y1, _ in lp:
            if (y1 > y) != (y0 > y) and x < (x0 - x1) * (y - y1) / (y0 - y1) + x1:
                odd = not odd
            x0, y0 = x1, y1
    return odd


class Index:
    """Projected faces, binned so that point queries touch only a few."""

    def __init__(
        self, faces: Sequence[Face], cam: Camera, cell: float, window: Rect | None = None
    ) -> None:
        self.cell = cell
        # A face close to the eye projects far off the sheet; bin only what shows.
        x0, y0, x1, y1 = window or (-math.inf, -math.inf, math.inf, math.inf)
        self.items: list[tuple[list[list[V]], float, float, float, int]] = []
        self.bins: dict[tuple[int, int], list[int]] = defaultdict(list)
        for i, g in enumerate(faces):
            loops = [[cam(p) for p in lp] for lp in g.loops]
            plane = _plane(loops[0])
            if plane is None:
                continue
            xs = [p[0] for p in loops[0]]
            ys = [p[1] for p in loops[0]]
            j = len(self.items)
            self.items.append((loops, *plane, i))
            us = max(min(xs), x0), min(max(xs), x1)
            vs = max(min(ys), y0), min(max(ys), y1)
            if us[0] > us[1] or vs[0] > vs[1]:
                continue
            for u in range(math.floor(us[0] / cell), math.floor(us[1] / cell) + 1):
                for v in range(math.floor(vs[0] / cell), math.floor(vs[1] / cell) + 1):
                    self.bins[u, v].append(j)

    def _bin(self, x: float, y: float) -> list[int]:
        return self.bins.get((math.floor(x / self.cell), math.floor(y / self.cell)), [])

    def top(self, x: float, y: float) -> tuple[float, int] | None:
        """The nearest face at a point: its w and its index."""
        best = None
        for j in self._bin(x, y):
            loops, a, b, c, i = self.items[j]
            w = a * x + b * y + c
            if (best is None or w > best[0]) and _inside(x, y, loops):
                best = (w, i)
        return best

    def covered(self, x: float, y: float, w: float) -> bool:
        """Is any face nearer than w at this point?"""
        for j in self._bin(x, y):
            loops, a, b, c, _ = self.items[j]
            if a * x + b * y + c > w and _inside(x, y, loops):
                return True
        return False


def _plane(q: Sequence[V]) -> tuple[float, float, float] | None:
    """w = a x + b y + c over a projected face; None if it is edge-on."""
    nx = ny = nz = 0.0
    ox, oy, ow = q[0]
    for i in range(1, len(q) - 1):
        ax, ay, aw = q[i][0] - ox, q[i][1] - oy, q[i][2] - ow
        bx, by, bw = q[i + 1][0] - ox, q[i + 1][1] - oy, q[i + 1][2] - ow
        nx += ay * bw - aw * by
        ny += aw * bx - ax * bw
        nz += ax * by - ay * bx
    if abs(nz) < 1e-4:
        return None
    a, b = -nx / nz, -ny / nz
    return a, b, ow - a * ox - b * oy


@dataclass
class View:
    """One projection of one model, resolved into strokes on the sheet."""

    model: Model
    cam: Camera
    sun: V | None = None
    window: Rect = (30.0, 58.0, 690.0, 462.0)
    ground: bool = True  # let shadows fall on z = 0
    gap: float = 2.4  # spacing of the shading lines
    angle: float = 45.0
    tol: float = 0.0  # metres of slack when testing what is in front
    crease: float = 20.0  # degrees between faces before their edge is drawn
    fade: bool = False  # draw the farther half of a lattice more lightly
    half: float = 0.36  # below this much sunlight the shading starts to thin in
    strokes: dict[str, list[list[P2]]] = field(default_factory=dict)

    def __post_init__(self) -> None:
        m = self.cam.prep(self.model.planted())
        self.size = math.dist(*m.bounds())
        self.tol = self.tol or self.size * 4e-4
        self.seen = [
            g
            for g in m.faces
            if g.open or dot(g.normal, self.cam.toward(g.loops[0][0])) > 1e-9
        ]
        self.eye = Index(self.seen, self.cam, 14.0, self.window)
        self.drawn: dict[str, list[tuple[V, V]]] = defaultdict(list)
        self._edges(m)
        self._lines(m)
        for name, segs in self.drawn.items():
            self.strokes[name] = stitch(segs)
        if self.sun:
            self._shade(m)
        self.people = []
        for p, h in m.figures:
            x, y, w = self.cam(p)
            x1, y1, w1 = self.cam(add(p, (0.0, 0.0, h)))
            if self._in(x, y) and not self._hidden((x + x1) / 2, (y + y1) / 2, w, 3.0):
                self.people.append((x, y, y - y1))
        self.cuts = [
            [[self.cam(p)[:2] for p in lp] for lp in g.loops] for g in m.faces if g.cut
        ]

    # --- queries used by the annotations -----------------------------------

    def at(self, p: V) -> P2:
        x, y, _ = self.cam(p)
        return x, y

    def shows(self, p: V, slack: float = 2.0) -> bool:
        """Is this point of the model visible, with something drawn there?"""
        x, y, w = self.cam(p)
        if not self._in(x, y) or self._hidden(x, y, w, 6.0):
            return False
        t = self.eye.top(x, y)
        if t and abs(t[0] - w) < self.cam.tol(w, self.size * 0.02):
            return True
        for run in (r for k, rs in self.strokes.items() if k not in "hs" for r in rs):
            for a, b in zip(run, run[1:]):
                if _near(x, y, a, b) < slack:
                    return True
        return False

    # --- hidden lines -------------------------------------------------------

    def _in(self, x: float, y: float) -> bool:
        x0, y0, x1, y1 = self.window
        return x0 <= x <= x1 and y0 <= y <= y1

    def _hidden(self, x: float, y: float, w: float, k: float = 1.0) -> bool:
        return self.eye.covered(x, y, w + self.cam.tol(w, self.tol * k))

    def _runs(self, a: V, b: V) -> list[tuple[V, V]]:
        """The visible parts of a straight projected segment."""

        def pt(t: float) -> V:
            return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

        def ok(t: float) -> bool:
            x, y, w = pt(t)
            return self._in(x, y) and not self._hidden(x, y, w)

        span = math.dist(a[:2], b[:2])
        if span < 0.05:
            return []
        x0, y0, x1, y1 = self.window
        if (
            max(a[0], b[0]) < x0
            or min(a[0], b[0]) > x1
            or max(a[1], b[1]) < y0
            or min(a[1], b[1]) > y1
        ):
            return []
        k = max(1, math.ceil(min(span, 4000) / STEP))
        ts = [(i + 0.5) / k for i in range(k)]
        flags = [ok(t) for t in ts]
        out, start = [], 0.0 if flags[0] else None
        for i in range(k - 1):
            if flags[i] == flags[i + 1]:
                continue
            lo, hi = ts[i], ts[i + 1]
            for _ in range(REFINE):
                mid = (lo + hi) / 2
                if ok(mid) == flags[i]:
                    lo = mid
                else:
                    hi = mid
            if flags[i]:
                out.append((pt(start), pt(lo)))
                start = None
            else:
                start = hi
        if flags[-1]:
            out.append((pt(start), pt(1.0)))
        return out

    def _edges(self, m: Model) -> None:
        cosine = math.cos(math.radians(self.crease))
        for a, b, faces in m.edges():
            near = [
                g for g in faces if g.open or dot(g.normal, self.cam.toward(a)) > 1e-9
            ]
            if not near:
                continue
            outline = len(near) < len(faces) or len(faces) == 1
            if not outline:
                same = dot(faces[0].normal, faces[1].normal)
                soft = faces[0].soft and faces[1].soft
                if same > (0.64 if soft else cosine):
                    continue
            name = near[0].style or ("o" if outline else "e")
            self.drawn[name] += self._runs(self.cam(a), self.cam(b))

    def _lines(self, m: Model) -> None:
        members = []
        lighter = {"m": "e", "o": "f", "e": "x", "f": "x", "a": "ax"}
        if self.fade:
            ws = [
                self.cam(p)[2] for g in m.lines if g.halo or g.veil for p in g.pts
            ]
            mid = (min(ws) + max(ws)) / 2
        for g in m.lines:
            q = [self.cam(p) for p in g.pts]
            for a, b in zip(q, q[1:]):
                w = g.w
                if self.fade and (g.halo or g.veil) and a[2] + b[2] < 2 * mid:
                    w = lighter.get(w, w)
                for r in self._runs(a, b):
                    if g.halo:
                        members.append((r[0], r[1], w, id(g)))
                    else:
                        self.drawn[g.w].append(r)
        self._interlace(members)

    def _interlace(self, members: list[tuple[V, V, str, int]]) -> None:
        """Where two members cross on the sheet, break the farther one."""
        grid = defaultdict(list)
        for i, (a, b, _, _) in enumerate(members):
            for u in range(int(min(a[0], b[0]) // 10), int(max(a[0], b[0]) // 10) + 1):
                for v in range(
                    int(min(a[1], b[1]) // 10), int(max(a[1], b[1]) // 10) + 1
                ):
                    grid[u, v].append(i)
        cuts = defaultdict(set)
        wide = {"m": 2.1, "o": 1.6, "e": 1.0, "f": 0.7, "x": 0.6}
        for cell in grid.values():
            for n, i in enumerate(cell):
                a, b, wi, gi = members[i]
                for j in cell[n + 1 :]:
                    c, d, wj, gj = members[j]
                    if gi == gj:
                        continue
                    den = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0])
                    if abs(den) < 1e-9:
                        continue
                    t = (
                        (a[0] - c[0]) * (c[1] - d[1]) - (a[1] - c[1]) * (c[0] - d[0])
                    ) / den
                    u = (
                        (a[0] - c[0]) * (a[1] - b[1]) - (a[1] - c[1]) * (a[0] - b[0])
                    ) / den
                    if not (0 <= t <= 1 and 0 <= u <= 1):
                        continue
                    wa, wb = a[2] + (b[2] - a[2]) * t, c[2] + (d[2] - c[2]) * u
                    if abs(wa - wb) < self.cam.tol(wa, self.size * 0.008):
                        continue  # they really meet there
                    far, near, s = (i, wj, t) if wa < wb else (j, wi, u)
                    cuts[far].add((round(s, 4), wide.get(near, 1.0)))
        for i, (a, b, name, _) in enumerate(members):
            span = math.dist(a[:2], b[:2]) or 1.0
            holes = sorted((s - g / span, s + g / span) for s, g in cuts[i])
            t = 0.0
            for lo, hi in [*holes, (1.0, 1.0)]:
                if lo > t + 1e-6:
                    self.drawn[name].append((_mix(a, b, t), _mix(a, b, min(lo, 1.0))))
                t = max(t, hi)

    # --- light --------------------------------------------------------------

    def _shade(self, m: Model) -> None:
        """Rule the sheet, keeping each line only where the model is in shade."""
        lit = Ortho.__new__(Ortho)
        lit.away = tuple(-c for c in self.sun)
        lit.right = unit((-self.sun[1], self.sun[0], 0.0))
        lit.up = _cross(lit.right, lit.away)
        lit.s, lit.at, lit.put = 1.0, (0.0, 0.0, 0.0), (0.0, 0.0)
        blockers = [g for g in m.faces if not g.cut]
        light = Index(blockers, lit, max(self.size / 70, 0.05))
        bias = self.size * 1.5e-3

        def level(x: float, y: float) -> float:
            t = self.eye.top(x, y)
            if t:
                g = self.seen[t[1]]
                if g.cut or g.tone < 0:
                    return 0
                p = self.cam.back(x, y, t[0])
                nm = g.normal
                if g.open and dot(nm, self.cam.toward(p)) < 0:
                    nm = (-nm[0], -nm[1], -nm[2])
                if g.tone == 3:
                    return 4
                face = dot(nm, self.sun)
                if face <= 0 or light.covered(*_lift(lit, add(p, nm, bias), bias)):
                    return 2
                if g.tone:
                    return 2 if g.tone > 1 else 1.5
                return 1.5 if face < self.half / 2 else 1 if face < self.half else 0
            if not self.ground:
                return 0
            p = self.cam.ground(x, y)
            if p is None or not math.isfinite(p[0]) or math.dist(p, lo) > far:
                return 0
            return 3 if light.covered(*_lift(lit, p, bias)) else 0

        lo, hi = m.bounds()
        far = 6 * self.size
        a = math.radians(self.angle)
        dx, dy, nx, ny = math.cos(a), -math.sin(a), math.sin(a), math.cos(a)
        x0, y0, x1, y1 = self.window
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        reach = math.hypot(x1 - x0, y1 - y0) / 2
        shade: dict[str, list[list[P2]]] = {"h": [], "s": []}
        # Dark material is ruled twice as closely as shade.
        k2 = 2 if any(g.tone == 3 for g in self.seen) else 1
        gap = self.gap / k2
        for i in range(-int(reach / gap), int(reach / gap) + 1):
            mx, my = cx + i * gap * nx, cy + i * gap * ny

            def tone(t: float, mx: float = mx, my: float = my, i: int = i) -> str:
                x, y = mx + t * dx, my + t * dy
                if not self._in(x, y):
                    return ""
                v = level(x, y)
                if v == 4:
                    return "h"
                if v == 3:
                    return "s" if i % k2 == 0 else ""
                every = {2: 1, 1.5: 2, 1: 4}.get(v)
                return "h" if every and i % (every * k2) == 0 else ""

            k = int(2 * reach / (STEP * 1.4))
            ts = [-reach + 2 * reach * (j + 0.5) / k for j in range(k)]
            names = [tone(t) for t in ts]
            start = ts[0]
            for j in range(k):
                nxt = names[j + 1] if j + 1 < k else ""
                if nxt == names[j]:
                    continue
                end = ts[j]
                if j + 1 < k:
                    p, q = ts[j], ts[j + 1]
                    for _ in range(REFINE - 1):
                        mid = (p + q) / 2
                        if tone(mid) == names[j]:
                            p = mid
                        else:
                            q = mid
                    end = p
                if names[j] and end - start > 0.7:
                    shade[names[j]].append(
                        [
                            (mx + start * dx, my + start * dy),
                            (mx + end * dx, my + end * dy),
                        ]
                    )
                start = end
        self.strokes.update({k: v for k, v in shade.items() if v})


def _lift(cam: Ortho, p: V, bias: float) -> V:
    x, y, w = cam(p)
    return x, y, w + bias


def _cross(a: V, b: V) -> V:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _mix(a: V, b: V, t: float) -> V:
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def _near(x: float, y: float, a: P2, b: P2) -> float:
    dx, dy = b[0] - a[0], b[1] - a[1]
    k = dx * dx + dy * dy
    t = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / k)) if k else 0.0
    return math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)


def stitch(segs: Sequence[tuple[V, V]]) -> list[list[P2]]:
    """Join segments that share ends into polylines, and drop collinear points."""

    def k(p: Sequence[float]) -> tuple[int, int]:
        return (round(p[0] * 20), round(p[1] * 20))

    ends = defaultdict(list)
    seen = set()
    use = []
    for a, b in segs:
        ka, kb = k(a), k(b)
        tag = (min(ka, kb), max(ka, kb))
        if ka == kb or tag in seen:
            continue
        seen.add(tag)
        ends[ka].append(len(use))
        ends[kb].append(len(use))
        use.append((a[:2], b[:2]))
    left = set(range(len(use)))
    out = []
    for i in range(len(use)):
        if i not in left:
            continue
        left.discard(i)
        run = list(use[i])
        for _ in range(2):
            while True:
                here = ends[k(run[-1])]
                step = [j for j in here if j in left]
                if len(here) != 2 or not step:
                    break
                j = step[0]
                left.discard(j)
                a, b = use[j]
                run.append(b if k(a) == k(run[-1]) else a)
            run.reverse()
        thin = [run[0]]
        for a, b in zip(run[1:], run[2:]):
            if _near(a[0], a[1], thin[-1], b) > 0.06:
                thin.append(a)
        thin.append(run[-1])
        out.append(thin)
    return out
