"""Write a model out for the browser, where the reader can turn it.

The file holds whole numbers only: corner positions on a fine grid, triangles
by corner, and edges with the two triangles that meet on them, which is what
the viewer needs to find an outline from any angle.
"""

from __future__ import annotations

import json
import math

from records import Record

from .solid import Model, V, dot, key

GRID = 30000  # steps across the model's largest dimension
WEIGHT = {"m": 0, "o": 1, "e": 2, "f": 3, "x": 4, "a": 5, "ad": 5, "c": 6, "cf": 7}


def seamless(loops: tuple[tuple[V, ...], ...]) -> tuple[V, ...]:
    """Slit a face from its outline to each hole, giving one outline."""
    out = list(loops[0])
    for hole in loops[1:]:
        i, j = min(
            ((i, j) for i in range(len(out)) for j in range(len(hole))),
            key=lambda t: math.dist(out[t[0]], hole[t[1]]),
        )
        out = [*out[: i + 1], *hole[j:], *hole[: j + 1], *out[i:]]
    return tuple(out)


def triangles(loop: tuple[V, ...], normal: V) -> list[tuple[int, int, int]]:
    """Ear clipping, for the few faces that are not convex quads."""
    if len(loop) == 3:
        return [(0, 1, 2)]
    ax = max(range(3), key=lambda i: abs(normal[i]))
    u, v = (ax + 1) % 3, (ax + 2) % 3
    sign = 1 if normal[ax] > 0 else -1

    def turn(a: int, b: int, c: int) -> float:
        p, q, r = loop[a], loop[b], loop[c]
        return sign * (
            (q[u] - p[u]) * (r[v] - p[v]) - (q[v] - p[v]) * (r[u] - p[u])
        )

    left = list(range(len(loop)))
    out = []
    while len(left) > 3:
        best = None
        for i, b in enumerate(left):
            a, c = left[i - 1], left[(i + 1) % len(left)]
            area = turn(a, b, c)
            if area <= 1e-12:
                continue
            if any(
                turn(a, b, d) >= 0 and turn(b, c, d) >= 0 and turn(c, a, d) >= 0
                for d in left
                if loop[d] not in (loop[a], loop[b], loop[c])
            ):
                continue
            best = i
            break
        if best is None:  # only slivers left
            best = 1
        i = best
        out.append((left[i - 1], left[i], left[(i + 1) % len(left)]))
        left.pop(i)
    out.append(tuple(left))
    return out


def pack(rec: Record, m: Model) -> dict:
    lo, hi = m.bounds()
    span = max(hi[i] - lo[i] for i in range(3))
    step = span / GRID
    where: dict[tuple[int, int, int], int] = {}
    verts: list[int] = []

    def corner(p: V) -> int:
        q = tuple(round(c / step) for c in p)
        if q not in where:
            where[q] = len(where)
            verts.extend(q)
        return where[q]

    parts = [""]
    tris: list[int] = []
    first: dict[int, int] = {}  # face -> its first triangle
    for g in m.faces:
        if g.part not in parts:
            parts.append(g.part)
        tag = parts.index(g.part) * 8 + max(g.tone, 0) + (4 if g.open else 0)
        first[id(g)] = len(tris) // 4
        loop = seamless(g.loops)
        for t in triangles(loop, g.normal):
            tris += [corner(loop[i]) for i in t] + [tag]

    edges: list[int] = []
    for a, b, faces in m.edges():
        if len(faces) > 1:
            same = dot(faces[0].normal, faces[1].normal)
            soft = faces[0].soft and faces[1].soft
            kind = 1 if same > 0.9998 else 2 if same > (0.64 if soft else 0.94) else 0
            if kind == 1:
                continue  # one flat surface: never an edge
        else:
            kind = 0
        f0, f1 = first[id(faces[0])], first[id(faces[-1])]
        style = WEIGHT[faces[0].style or "e"]
        edges += [corner(a), corner(b), f0, f1, style * 4 + (2 if kind == 2 else 0)]

    lines: list[list[int]] = []
    for g in m.lines:
        if g.part and g.part not in parts:
            parts.append(g.part)
        pts = [g.pts[0]]
        for p in g.pts[1:]:
            if key(p) != key(pts[-1]):
                pts.append(p)
        lines.append(
            [WEIGHT[g.w], parts.index(g.part) if g.part else 0, *map(corner, pts)]
        )
    out = {
        "step": round(step, 6),
        "lat": rec.latitude,
        "parts": parts[1:],
        "v": verts,
        "t": tris,
        "e": edges,
        "l": lines,
        "p": [[round(c / step) for c in p] + [round(h / step)] for p, h in m.figures],
        "g": [
            [round(c / step) for c in p] + [round(h / step), int(kind == "cypress")]
            for p, h, kind in m.trees
        ],
        "lo": [round(c, 2) for c in lo],
        "hi": [round(c, 2) for c in hi],
    }
    if m.turns:
        out["turns"] = {k: [round(c, 2) for c in v] for k, v in m.turns.items()}
    out.update(rec.model)
    if not math.isfinite(sum(lo) + sum(hi)):
        raise ValueError(f"{rec.slug}: the model has a stray point")
    return out


def text(rec: Record, m: Model) -> str:
    return json.dumps(pack(rec, m), separators=(",", ":")) + "\n"
