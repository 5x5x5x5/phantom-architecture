"""Make the two city plans the fly-throughs stand in.

    uv run --with shapely python scripts/cities.py [--cache DIR] [petrograd] [chicago]

Petrograd is today's St Petersburg from OpenStreetMap: the centre has kept its
eighteenth- and nineteenth-century plan and roof line. Chicago is the city's own
survey of building footprints, less everything it dates after 1956. This is run
by hand, when the plans need to change; the tests do not need the network.

Each plan is one JSON file. ``solids`` is a run of 16-bit integers: for every
building its height, how far its roof slopes in, a random number for its colour,
and its rings; lengths are in quarters of a metre, and each ring's first corner
is measured from the site and each other from the one before.
"""

from __future__ import annotations

import argparse
import base64
import json
import math
import random
import struct
import urllib.parse
import urllib.request
from pathlib import Path

from shapely import make_valid, set_precision
from shapely.geometry import MultiPolygon, Point, Polygon, box, shape
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree

OUT = Path(__file__).resolve().parent.parent / "docs" / "fly" / "data"
OVERPASS = "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
SURVEY = "https://data.cityofchicago.org/resource/syp8-uezg.json"
Q = 4  # units to the metre


def fetch(cache: Path, name: str, url: str, form: dict[str, str]) -> object:
    path = cache / name
    if not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        body = urllib.parse.urlencode(form)
        if "overpass" in url:
            request = urllib.request.Request(url, data=body.encode())
        else:
            request = urllib.request.Request(f"{url}?{body}")
        request.add_header("User-Agent", "city-plan-script/1.0")
        with urllib.request.urlopen(request, timeout=300) as reply:
            path.write_bytes(reply.read())
    return json.loads(path.read_text(encoding="utf-8"))


class Site:
    """Metres east and north of a point."""

    def __init__(self, lat: float, lon: float) -> None:
        self.lat, self.lon = lat, lon
        self.ky = 111_132.95 - 559.85 * math.cos(2 * math.radians(lat))
        self.kx = 111_412.88 * math.cos(math.radians(lat)) - 93.5 * math.cos(3 * math.radians(lat))

    def at(self, lat: float, lon: float) -> tuple[float, float]:
        return ((lon - self.lon) * self.kx, (lat - self.lat) * self.ky)

    def line(self, geometry: list[dict]) -> list[tuple[float, float]]:
        return [self.at(p["lat"], p["lon"]) for p in geometry]


def polygons(shape_) -> list[Polygon]:
    if shape_.is_empty:
        return []
    if isinstance(shape_, Polygon):
        return [shape_]
    return [p for g in getattr(shape_, "geoms", []) for p in polygons(g)]


def area_of(site: Site, element: dict):
    """An OpenStreetMap way or multipolygon as one shape."""
    if element["type"] == "way":
        ring = site.line(element.get("geometry", []))
        return make_valid(Polygon(ring)) if len(ring) > 3 else Polygon()
    rings = {"outer": [], "inner": []}
    for m in element.get("members", []):
        if m["type"] == "way" and len(m.get("geometry", [])) > 1:
            rings["inner" if m.get("role") == "inner" else "outer"].append(site.line(m["geometry"]))
    outer, inner = (unary_union([make_valid(p) for p in polygonize(linemerge(r) if len(r) > 1 else r)]) if r else Polygon() for r in rings.values())
    return outer.difference(inner)


def slope(p: Polygon, most: float) -> float:
    """How far the roof can lean in before the building's ridge closes up."""
    for d in (most, most * 0.75, most * 0.5, most * 0.3):
        q = p.buffer(-d * 1.15, join_style="mitre")
        if isinstance(q, Polygon) and not q.is_empty and len(q.interiors) == len(p.interiors):
            return d
    return 0.0


def pack(solids: list[tuple[Polygon, float, float]], seed: int) -> str:
    rnd = random.Random(seed)
    out: list[int] = []
    for p, height, lean in solids:
        rings = [p.exterior.coords[:-1], *(r.coords[:-1] for r in p.interiors)]
        out += [round(height * Q), round(lean * Q), rnd.randrange(32768), len(rings)]
        for i, ring in enumerate(rings):
            pts = [(round(x * Q), round(y * Q)) for x, y in ring]
            turn = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))
            if (turn < 0) != (i > 0):  # walls round to the left, courtyards to the right
                pts.reverse()
            out.append(len(pts))
            x = y = 0
            for a, b in pts:
                out += [a - x, b - y]
                x, y = a, b
    return base64.b64encode(struct.pack(f"<{len(out)}h", *out)).decode()


def rings_of(land, least: float = 60) -> list[list[list[float]]]:
    out = []
    for p in polygons(land):
        if p.area >= least:
            out.append([[round(v * 2) / 2 for xy in r.coords[:-1] for v in xy]
                        for r in (p.exterior, *(i for i in p.interiors if Polygon(i).area > 40))])  # fmt: skip
    return out


def write(name: str, **data) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    (OUT / f"{name}.json").write_text(text + "\n", encoding="utf-8")
    print(f"{name}: {data['count']} buildings, {len(text) // 1024} KB")


# --- Petrograd ------------------------------------------------------------------

# The tower's local origin, the foot of the mast, on the Admiralty bank.
TOWER = Site(59.9382, 30.30485)


def petrograd(cache: Path) -> None:
    b, w = "59.918,30.235,59.968,30.385", "59.90,30.18,59.985,30.45"
    q = "[out:json][timeout:180];"
    built = fetch(cache, "spb_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    built2 = fetch(cache, "spb_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    wet = fetch(cache, "spb_water.json", OVERPASS, {"data": f'{q}(way["natural"="water"]({w});relation["natural"="water"]({w}););out geom qt;'})
    parks = fetch(cache, "spb_parks.json", OVERPASS, {"data": f'{q}way["leisure"="park"]({b});out geom qt;'})
    site, reach = TOWER, 3000

    water = unary_union([area_of(site, e) for e in wet["elements"]
                         if e["tags"].get("water") not in ("wastewater", "pond", "lake")])  # fmt: skip
    disc = Point(0, -100).buffer(reach + 1400, 24)
    water = water.intersection(disc).buffer(1.5).buffer(-1.5).simplify(1.2)
    land = disc.difference(water)
    green = unary_union([area_of(site, e) for e in parks["elements"]]).intersection(disc).simplify(3)

    seen, solids = set(), []
    skip = {2594681, 3229838, 3084726}  # drawn by hand: see tatlin.js
    for e in built["elements"] + built2["elements"]:
        if (e["type"], e["id"]) in seen or e["id"] in skip:
            continue
        seen.add((e["type"], e["id"]))
        t = e["tags"]
        for p in polygons(area_of(site, e)):
            far = math.hypot(p.centroid.x, p.centroid.y)
            if far > reach or p.area < (45 if far < 1300 else 130):
                continue
            p = Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 45])
            p = p.simplify(0.7 if far < 900 else 1.4 if far < 1800 else 2.6)
            try:
                height = float(t.get("height", "").split()[0])
            except (ValueError, IndexError):
                try:
                    height = 3.9 * float(t["building:levels"]) + 2.2
                except (KeyError, ValueError):
                    height = 5 if p.area < 150 else 15.5
            for q_ in polygons(set_precision(p, 1 / Q)):
                if q_.area > 40:
                    height = min(max(height, 3.5), 25)
                    solids.append((q_, height, slope(q_, min(4.6, height * 0.3))))
    # One building drawn over another of the same plan adds nothing.
    tree = STRtree([s[0] for s in solids])
    keep = []
    for i, (p, height, lean) in enumerate(solids):
        within = [j for j in tree.query(p) if j != i and solids[j][0].contains(p.buffer(-0.6)) and (solids[j][1] >= height)]
        if not any(solids[j][0].area > p.area * 1.02 or j < i for j in within):
            keep.append((p, height, lean))
    write("petrograd", count=len(keep), quarter=Q, solids=pack(keep, 1919), land=rings_of(land),
          green=rings_of(green, 1500), credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, default=Path("/tmp/phantom-cities"))
    ap.add_argument("which", nargs="*", default=["petrograd"])
    args = ap.parse_args()
    for name in args.which:
        globals()[name](args.cache)
