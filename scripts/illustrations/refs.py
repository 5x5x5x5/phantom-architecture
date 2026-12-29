"""Things a reader already knows, modelled at true size to give scale.

All are drawn in the context weight so they stay behind the building.
"""

from __future__ import annotations

import math

from .solid import Model, P2, V, ngon, rect, ring

CTX = {"style": "c"}


def eiffel(c: P2, turn: float = 0.0) -> Model:
    """The Eiffel Tower, 330 m to the tip of its present mast."""
    m = Model()
    prof = [
        (0, 62.5), (20, 50), (40, 40), (57, 33), (75, 26), (95, 20.5), (115, 16.5),
        (140, 12), (170, 8.7), (200, 6.5), (240, 4.5), (276, 3.4),
    ]  # fmt: skip
    legs = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    for sx, sy in legs:
        m.line([(sx * r, sy * r, z) for z, r in prof], "c")
    for sx, sy in legs:  # the inner edge of each pier, up to the second platform
        for ax in (0, 1):
            run = []
            for z, r in prof[:7]:
                inner = max(r - (26 - z * 0.12), 1.0 if z > 100 else r - 26 + z * 0.12)
                inner = max(inner, 0.0)
                run.append((sx * (inner if ax else r), sy * (r if ax else inner), z))
            m.line(run, "cf")
    for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
        for ux, uy, vx, vy in ((1, 1, -1, 1), (-1, 1, -1, -1), (-1, -1, 1, -1), (1, -1, 1, 1)):
            if z0 >= 115:
                m.line([(ux * r0, uy * r0, z0), (vx * r1, vy * r1, z1)], "cf")
                m.line([(vx * r0, vy * r0, z0), (ux * r1, uy * r1, z1)], "cf")
    for z, r, h in ((57, 36, 5), (115, 19, 5), (276, 5.5, 6)):
        m.box((0, 0), 2 * r, 2 * r, z, z + h, **CTX)
    for i in range(4):  # the arches under the first platform
        a = math.pi / 2 * i
        run = []
        for k in range(13):
            t = math.pi * k / 12
            u, z = 37 * math.cos(t), 39 * math.sin(t)
            r = 62.5 - (62.5 - 33) * min(z, 57) / 57
            run.append((u * math.cos(a) - r * math.sin(a), u * math.sin(a) + r * math.cos(a), z))
        m.line(run, "cf")
    m.line([(0, 0, 282), (0, 0, 330)], "c")
    out = Model()
    out.add(m, (c[0], c[1], 0.0), turn)
    return out


def empire(c: P2, turn: float = 0.0) -> Model:
    """The Empire State Building, 443 m to the tip."""
    m = Model()
    for dx, dy, z0, z1 in (
        (129, 57, 0, 25), (104, 50, 25, 95), (88, 42, 95, 290), (76, 38, 290, 320),
        (52, 32, 320, 365), (30, 24, 365, 381),
    ):  # fmt: skip
        m.box((0, 0), dx, dy, z0, z1, **CTX)
    m.revolve([(6, 381), (6, 410), (3, 422), (0.7, 426), (0.7, 443)], n=10, **CTX)
    out = Model()
    out.add(m, (c[0], c[1], 0.0), turn)
    return out


def st_peters(c: P2, turn: float = 0.0) -> Model:
    """St Peter's in Rome, 136 m to the cross, façade to the south."""
    m = Model()
    m.box((0, -92), 115, 14, 0, 46, **CTX)
    m.box((0, 0), 62, 180, 0, 46, **CTX)
    m.box((0, 40), 136, 48, 0, 46, **CTX)
    m.revolve([(28, 46), (28, 52), (25, 52), (25, 76)], (0, 40), 32, **CTX)
    m.revolve(
        [(24, 76), (22.5, 88), (18, 100), (11, 111), (5, 118), (5, 128), (0, 136)],
        (0, 40),
        32,
        **CTX,
    )
    out = Model()
    out.add(m, (c[0], c[1], 0.0), turn)
    return out


def notre_dame(c: P2, turn: float = 0.0) -> Model:
    """Notre-Dame de Paris, 128 m long, towers 69 m, spire 96 m."""
    m = Model()
    for y in (-14, 14):
        m.box((-57, y), 14, 13, 0, 69, **CTX)
    m.box((-57, 0), 12, 16, 0, 45, **CTX)
    m.box((0, 0), 100, 40, 0, 10, **CTX)
    ridge(m, (4, 0), 108, 14, 33, 43, **CTX)
    ridge(m, (10, 0), 14, 48, 33, 43, along="y", **CTX)
    m.revolve([(2.5, 43), (0, 96)], (10, 0), 8, **CTX)
    out = Model()
    out.add(m, (c[0], c[1], 0.0), turn)
    return out


def ridge(
    m: Model,
    c: P2,
    dx: float,
    dy: float,
    eaves: float,
    top: float,
    along: str = "x",
    z0: float = 0.0,
    hip: float = 0.0,
    **kw,
) -> int:
    """A block with a pitched roof; ``hip`` pulls the ridge in at each end."""
    x0, x1, y0, y1 = c[0] - dx / 2, c[0] + dx / 2, c[1] - dy / 2, c[1] + dy / 2
    b = m.body()
    a = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    if along == "x":
        r0, r1 = (x0 + hip, c[1], top), (x1 - hip, c[1], top)
        roof = {0: [r1, r0], 1: [r1], 2: [r0, r1], 3: [r0]}
    else:
        r0, r1 = (c[0], y0 + hip, top), (c[0], y1 - hip, top)
        roof = {0: [r0], 1: [r1, r0], 2: [r1], 3: [r0, r1]}
    for i in range(4):
        p, q = a[i], a[(i + 1) % 4]
        gable = len(roof[i]) == 1 and hip == 0
        wall = [(*p, z0), (*q, z0), (*q, eaves)]
        if gable:
            m.face([*wall, roof[i][0], (*p, eaves)], b, **kw)
        else:
            m.face([*wall, (*p, eaves)], b, **kw)
            m.face([(*p, eaves), (*q, eaves), *roof[i]], b, **kw)
    m.face([(*p, z0) for p in reversed(a)], b, **kw)
    return b


def arch(
    p: V, across: V, wide: float, high: float, k: int = 8, feet: bool = True
) -> list[V]:
    """An arched opening standing on p, in the plane of ``across`` and up."""
    r = wide / 2
    out = []
    if feet:
        out.append((p[0] - across[0] * r, p[1] - across[1] * r, p[2]))
    for i in range(k + 1):
        t = math.pi - math.pi * i / k
        u, v = r * math.cos(t), high - r + r * math.sin(t)
        out.append((p[0] + across[0] * u, p[1] + across[1] * u, p[2] + across[2] * u + v))
    if feet:
        out.append((p[0] + across[0] * r, p[1] + across[1] * r, p[2]))
    return out


def ship(m: Model, c: P2, length: float, turn: float = 0.0, z: float = 0.0) -> None:
    """A small hull with a mast and a sail."""
    a = math.radians(turn)
    ca, sa = math.cos(a), math.sin(a)

    def f(u: float, v: float, w: float) -> V:
        return (c[0] + u * ca - v * sa, c[1] + u * sa + v * ca, z + w)

    b, h = length * 0.14, length * 0.12
    plan = [(-0.5, 0.6), (-0.2, 1), (0.2, 0.9), (0.5, 0), (0.2, -0.9), (-0.2, -1), (-0.5, -0.6)]
    m.loft(
        [
            [f(u * length * k, v * b * k, w) for u, v in reversed(plan)]
            for k, w in ((0.8, 0.0), (1.0, h))
        ],
        **CTX,
    )
    m.line([f(0, 0, h), f(0, 0, length * 0.9)], "c")
    m.face(
        [f(0, 0, length * 0.25), f(length * 0.42, 0, length * 0.25), f(0, 0, length * 0.85)],
        open=True,
        **CTX,
    )


def blocks(
    m: Model,
    cells: list[tuple[float, float, float, float, float]],
    turn: float = 0.0,
    **kw,
) -> None:
    """Plain city blocks: x, y, width, depth, height."""
    for x, y, dx, dy, h in cells:
        m.prism(rect((x, y), dx, dy, turn), 0, h, **{**CTX, **kw})


def dome_lines(c: V, r: float, k: int = 24, rows: int = 8) -> list[list[V]]:
    """Meridians and parallels of a hemisphere, as free lines."""
    out = []
    for i in range(k):
        a = math.tau * i / k
        out.append(
            [
                (
                    c[0] + r * math.cos(e) * math.cos(a),
                    c[1] + r * math.cos(e) * math.sin(a),
                    c[2] + r * math.sin(e),
                )
                for e in (math.pi / 2 * j / 16 for j in range(17))
            ]
        )
    for j in range(1, rows):
        e = math.pi / 2 * j / rows
        q = ring((c[0], c[1]), r * math.cos(e), 72, c[2] + r * math.sin(e))
        out.append([*q, q[0]])
    return out


__all__ = [
    "arch", "blocks", "dome_lines", "eiffel", "empire", "ngon",
    "notre_dame", "ridge", "ship", "st_peters",
]  # fmt: skip
