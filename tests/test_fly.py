"""The fly-throughs: that their parts agree, not how they look."""

import array
import base64
import json
import math
import re

import pytest

from illustrations import tours
from records import ROOT, load

FLY = ROOT / "docs" / "fly"
MAIN = (FLY / "js" / "main.js").read_text(encoding="utf-8")
FLIGHTS = {
    slug.strip('"'): (file, re.findall(r'"([^"]+)"', need))
    for slug, file, need in re.findall(
        r'^  ("?[\w-]+"?): \{ file: "\./([\w.]+)", need: \[(.*?)\]', MAIN, re.M
    )
}


def test_every_flight_has_its_parts():
    assert set(tours.SHAPES) <= set(FLIGHTS) <= set(tours.facts())
    assert list(FLIGHTS) == [slug for slug in load() if slug in FLIGHTS], "catalog order"
    assert set(FLIGHTS) == {p.stem for p in (FLY / "posters").iterdir()}
    for file, need in FLIGHTS.values():
        assert (FLY / "js" / file).is_file()
        for name in need:
            path = FLY / "data" / name
            if name.startswith("model:"):
                path = ROOT / "docs" / "assets" / "models" / f"{name[6:]}.json"
            json.loads(path.read_text(encoding="utf-8"))


def test_the_facts_are_the_ones_on_record():
    on_disk = json.loads((FLY / "data" / "facts.json").read_text(encoding="utf-8"))
    assert on_disk == json.loads(json.dumps(tours.facts()))


@pytest.mark.parametrize("path", sorted((FLY / "js").glob("*.js")), ids=lambda p: p.name)
def test_imports_resolve(path):
    for name in re.findall(r'from "(\.[^"]+)"', path.read_text(encoding="utf-8")):
        assert (path.parent / name).resolve().is_file(), name


@pytest.mark.parametrize("slug", FLIGHTS)
def test_captions(slug):
    code = (FLY / "js" / FLIGHTS[slug][0]).read_text(encoding="utf-8")
    stops = re.search(r"export const stops = \[\n(.*?)\n\];", code, re.S)[1].splitlines()
    fill = re.search(r"\n    fill: \{(.*?)\},\n", code, re.S)[1]
    before = -1
    for stop in stops:
        for name in re.findall(r"\{(\w+)\}", stop.split("text:")[1]):
            assert re.search(rf"\b{name}\b", fill), name
        at = re.search(r"t: (\w+)", stop)[1]
        at = int(at) if at.isdigit() else int(re.search(rf"const {at} = (\d+)", code)[1])
        assert at > before
        before = at


def test_linked_from_the_site(site):
    shelf = (site / "fly-throughs" / "index.html").read_text(encoding="utf-8")
    for slug in load():
        page = (site / load()[slug].page).with_suffix("") / "index.html"
        links = re.findall(r'class="flight" href="([^"#]+)#([\w-]+)"', page.read_text("utf-8"))
        assert [s for _, s in links] == ([slug] if slug in FLIGHTS else [])
        for to, _ in links:
            assert (page.parent / to / "index.html").resolve().is_file()
        assert (f'href="../fly/#{slug}"' in shelf) == (slug in FLIGHTS)


def test_fullers_ratio():
    """The dome covers about twice its own surface in walls and roofs, not eighty-five times."""
    plan = json.loads((FLY / "data" / "midtown.json").read_text(encoding="utf-8"))
    radius = load()["dome-over-manhattan"].size["height"]
    ints = lambda key: array.array("h", base64.b64decode(plan[key]))  # noqa: E731
    skin = 0.0

    def add(rings, height):
        nonlocal skin
        if math.dist((0, 0), [sum(c) / len(rings[0]) for c in zip(*rings[0])]) > radius:
            return
        for k, ring in enumerate(rings):
            pairs = list(zip(ring, ring[1:] + ring[:1]))
            area = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in pairs)) / 2
            skin += height * sum(math.dist(p, q) for p, q in pairs) + (-area if k else area)

    v = ints("houses")
    for i in range(0, len(v), 7):
        x, y, w, d, h = (c / plan["quarter"] for c in v[i : i + 5])
        c, s = math.cos(v[i + 5] / 1e4), math.sin(v[i + 5] / 1e4)
        corners = [(a * w / 2, b * d / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        add([[(x + a * c - b * s, y + a * s + b * c) for a, b in corners]], h)
    v, i = ints("solids"), 0
    while i < len(v):
        height, n = v[i] / plan["quarter"], v[i + 3]
        i += 4
        rings = []
        for _ in range(n):
            m, x, y, ring = v[i], 0, 0, []
            for j in range(i + 1, i + 1 + 2 * m, 2):
                x, y = x + v[j], y + v[j + 1]
                ring.append((x / plan["quarter"], y / plan["quarter"]))
            rings.append(ring)
            i += 1 + 2 * m
        add(rings, height)
    assert 1.6 < skin / (2 * math.pi * radius**2) < 2.2
