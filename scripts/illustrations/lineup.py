"""The line-up: the catalog's buildings side by side, to one scale.

Only buildings whose designers gave a size stand in the elevations. The models
are the ones on the entry pages, with their finest lines left out.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from dataclasses import replace

from records import Record, load

from . import refs
from .modernism import _cruciform
from .registry import MODELS
from .sheet import ADVANCE, Sheet
from .solid import Model, lift, ngon, sun
from .utopias import _leaves
from .view import Ortho

PAGE = Record(
    slug="line-up", part=1, order=0, name="The line-up", short="The line-up", year=0,
    by="", header={}, chip="", caption="", size={},
)  # fmt: skip


def _plain(m: Model, keep: str = "o e m", faces: Callable[[object], bool] = lambda g: True) -> Model:
    """The same building without the detail that would clog at a small scale."""
    out = Model(bodies=m.bodies)
    out.faces = [g for g in m.faces if faces(g)]
    out.lines = [g for g in m.lines if g.w in keep.split()]
    return out


def _faint(m: Model) -> Model:
    """All in one thin line, for buildings that come out thumbnail-sized."""
    out = Model(bodies=m.bodies)
    out.faces = [replace(g, style="f") for g in m.faces if g.style not in ("f", "x")]
    out.lines = [replace(g, w="f") for g in m.lines if g.w in ("o", "m")]
    return out


def _model(slug: str) -> Model:
    return MODELS[slug](load()[slug])


def _voisin_tower() -> Model:
    m = Model()
    h = load()["plan-voisin"].size["height"]
    plan = _cruciform((0, 0))
    m.prism(plan, 0, h)
    for k in range(1, 6):
        m.line(lift(plan, h * k / 6, close=True), "f")
    return m


def _tokyo_block() -> Model:
    m = Model()
    size = load()["tokyo-bay"].size
    _leaves(m, (0, 0), size["width"], size["height"], 640, 4, 0.0)
    return m


def _row(scene: Model, items: list[Model], x0: float, x1: float, y: float = 0.0) -> list[float]:
    """Stand buildings along x with equal gaps between them; their centres."""
    spans = []
    for m in items:
        lo, hi = m.bounds()
        spans.append((lo[0], hi[0], lo[1], hi[1]))
    room = x1 - x0 - sum(b - a for a, b, _, _ in spans)
    gap = room / max(len(items) - 1, 1)
    x, out = x0, []
    for m, (a, b, c, d) in zip(items, spans):
        scene.add(m, (x - a, y - (c + d) / 2, 0.0))
        out.append(x + (b - a) / 2)
        x += b - a + gap
    return out


def _small() -> dict[str, Model]:
    """Everything under 500 m, simplified, by label."""
    size = {k: r.size for k, r in load().items()}
    return {
        "Palace of the\nSoviets, {height:.0f} m": (_plain(_model("palace-of-soviets")), size["palace-of-soviets"]),
        "Crystal Island,\n{height:.0f} m": (_plain(_model("crystal-island"), "o e m f"), size["crystal-island"]),
        "Tatlin's\nMonument,\n{height:.0f} m": (_plain(_model("tatlin"), "o e m f"), size["tatlin"]),
        "Ferriss's Business\nCenter, {height:.0f} m": (_plain(_model("ferriss")), size["ferriss"]),
        "Hotel Attraction,\n{height:.0f} m": (_plain(_model("hotel-attraction")), size["hotel-attraction"]),
        "Volkshalle,\n{height:.0f} m": (_plain(_model("volkshalle")), size["volkshalle"]),
        "A tower of Plan\nVoisin, {height:.0f} m": (_voisin_tower(), size["plan-voisin"]),
        "Tokyo Bay, one\nblock, {height:.0f} m": (_tokyo_block(), size["tokyo-bay"]),
        "Tribune\nColumn,\n{height:.0f} m": (_plain(_model("tribune-column")), size["tribune-column"]),
        "Fun Palace,\n{height:.0f} m": (_plain(_model("fun-palace")), size["fun-palace"]),
    }  # fmt: skip


def _named(small: dict) -> list[tuple[str, Model]]:
    return [(k.format(**size), m) for k, (m, size) in small.items()]


def sheets() -> list[Sheet]:
    light = sun(45, 8, 9.4)
    small = _named(_small())
    rec = load()

    # one: everything, with the smaller ones standing inside the dome
    a = Sheet(PAGE, "Elevation", slug="line-up", title="The line-up", frame=False, h=240)
    s, floor = 0.0935, 206.0
    scene = Model()
    pyramid = _plain(_model("mega-city-pyramid"), "o x", lambda g: g.style != "f")
    pyramid.lines = [replace(g, w="e" if g.w == "o" else "x", halo=False) for g in pyramid.lines]
    mile = _plain(_model("mile-high"))
    mile.faces = [replace(g, style="e") for g in mile.faces]
    dome = rec["dome-over-manhattan"].size
    r = dome["diameter"] / 2
    wide = 680 / s
    x = _row(scene, [pyramid, mile], 0, wide - 2 * r - 170)
    centre = wide - r
    row = [_faint(m) for _, m in small]
    _row(scene, row, centre - 0.985 * r, centre + 0.985 * r)
    for g in _model("dome-over-manhattan").lines:
        if g.veil:
            scene.line([(p[0] + centre, p[1], p[2]) for p in g.pts], "ax", veil=True)
    scene.line([(centre + r * math.cos(math.pi * i / 90), 0, r * math.sin(math.pi * i / 90)) for i in range(91)], "a", veil=True)
    v = a.view(scene, Ortho(0, 0, s, (0, 0, 0), (20, floor)), sun=light, ground=False, window=(0, 0, 720, floor + 1))
    a.path("o", [[(8, floor), (712, floor)]])
    size = rec["mega-city-pyramid"].size
    a.note(None, f"Mega-City Pyramid, {size['height']:,.0f} m", 20 + s * x[0], floor + 14, anchor="middle")
    a.note(None, f"Mile-High,\n{rec['mile-high'].size['height']:,.0f} m", 20 + s * x[1], floor + 14, anchor="middle")
    a.note(None, f"Dome over Manhattan, {dome['height']:,.0f} m, and the rest", 20 + s * centre, floor + 14, anchor="middle")

    # two: the ones inside the dome, four times larger
    b = Sheet(PAGE, "Elevation", slug="line-up-towers", title="Under the dome", frame=False, h=456)
    s = 0.40
    wide = 690 / s
    for items, floor, eiffel in ((small[:4], 196.0, True), (small[4:], 410.0, False)):
        scene = Model()
        models = [m for _, m in items]
        names = [k for k, _ in items]
        if eiffel:
            models.insert(3, refs.eiffel((0, 0)))
            names.insert(3, "Eiffel\nTower,\n330 m")
        x = _row(scene, models, 0, wide)
        b.view(scene, Ortho(0, 0, s, (0, 0, 0), (15, floor)), sun=light, ground=False, window=(0, floor - 196, 720, floor + 1))
        b.path("o", [[(8, floor), (712, floor)]])
        for name, at in zip(names, x):
            half = max(len(t) for t in name.split("\n")) * ADVANCE / 2 + 6
            at = min(max(15 + s * at, half), 720 - half)
            b.note(None, name, at, floor + 14, anchor="middle")

    # three: the cities, from above
    c = Sheet(PAGE, "Plan", slug="line-up-plans", title="From above", frame=False, h=356)
    s = 0.05
    scene = Model()

    def put(m: Model, px: float, py: float) -> None:
        scene.add(m, ((px - 20) / s, (330 - py) / s, 0.0))

    put(_plain(_model("sforzinda"), "o e f"), 172, 168)
    put(_plain(_model("broadacre"), "o e f", lambda g: g.style != "f"), 432, 92)
    city = Model()
    city.line(lift(ngon((0, 0), r, 120), 1, close=True), "a", veil=True)
    whole = _model("dome-over-manhattan")
    city.faces = [
        g for g in whole.faces
        if abs(g.normal[2]) > 0.99 and all(math.hypot(p[0], p[1]) < r for p in g.loops[0])
    ]  # fmt: skip
    city.bodies = whole.bodies
    put(city, 616, 92)
    put(_plain(_model("plan-voisin"), "o e"), 408, 262)
    b0, layers = rec["mega-city-pyramid"].assumed["base"] / 2, 8
    roof = Model()
    for k in range(layers):
        q = b0 * (1 - k / layers)
        roof.line([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0), (-q, -q, 0)], "x" if k else "e")
    for d in (-1, 1):
        roof.line([(-b0, -b0 * d, 0), (b0, b0 * d, 0)], "f")
    put(roof, 558, 262)
    put(_plain(_model("chaux"), "o e ad"), 676, 210)
    put(_faint(_model("volkshalle")), 676, 266)
    put(_faint(_model("soane-royal-palace")), 676, 312)
    c.view(scene, Ortho(0, 90, s, (0, 0, 0), (20, 330)), ground=False, window=(0, 0, 720, 356))
    side = rec["broadacre"].size["side"]
    for text, px, py in (
        ("Sforzinda, about 6 km across", 172, 344),
        (f"Broadacre, {side:,} m", 432, 186),
        (f"Dome over Manhattan, {dome['diameter']:,} m", 606, 186),
        ("Plan Voisin", 408, 344), ("Mega-City Pyramid", 558, 344),
        ("Chaux", 676, 242), ("Volkshalle", 676, 290), ("Soane", 676, 336),
    ):  # fmt: skip
        c.note(None, text, px, py, anchor="middle")
    return [a, b, c]


__all__ = ["sheets"]
