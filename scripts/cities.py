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
import ast
import base64
import json
import math
import random
import struct
import urllib.parse
import urllib.request
from pathlib import Path

from shapely import make_valid, set_precision
from shapely.geometry import LineString, Point, Polygon, box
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


# --- Chicago ---------------------------------------------------------------------

# The Illinois on Northerly Island, 420 m south of the Adler Planetarium.
MILE = Site(41.862520, -87.606318)

# What the survey has wrong, or cannot say: buildings it dates before 1957 that
# are later, and the towers of 1956 in tiers. Each tier is how far in it stands
# from the street, in metres, its height, and the slope of its roof.
LATER = {813548, 356188, 815886, 353753, 357885, 310518, 351864, 356929, 361856, 371584, 836579, 858873, 363575}
TIERS = {
    814554: [(0, 78, 0), (7, 140, 0), (10, 162, 0)],  # One North LaSalle
    355637: [(0, 86, 0), (24, 160, 3), (30, 169, 0)],  # Civic Opera
    358297: [(0, 88, 0), (13, 163, 0)],  # Field Building
    814415: [(0, 92, 0), (6, 128, 0), (9, 141, 5)],  # Steuben Club
    868402: [(0, 62, 0), (16, 155, 0), (21, 170, 9), (27, 184, 3)],  # Board of Trade
    352495: [(0, 88, 0), (8, 142, 0), (12, 156, 0)],  # LaSalle-Wacker
    358766: [(0, 92, 0), (8, 145, 0)],  # Bankers Building
    880576: [(0, 80, 0), (4, 150, 2), (6, 159, 3)],  # Mather Tower
    352480: [(0, 92, 0), (10, 132, 2), (15, 159, 6)],  # Jewelers Building
    355506: [(0, 84, 0), (8, 145, 2), (11, 168, 9)],  # Pittsfield
    355588: [(0, 90, 0), (8, 145, 4)],  # Foreman State National Bank
    814568: [(0, 100, 0), (4, 136, 4)],  # Willoughby Tower
    868606: [(0, 98, 0), (7, 121, 2)],  # 333 North Michigan
    814257: [(0, 84, 0), (6, 140, 0), (11, 153, 3)],  # Carbide and Carbon
    868399: [(0, 70, 0), (5, 138, 3)],  # Roanoke
    822751: [(0, 88, 0), (13, 122, 0), (15, 142, 9)],  # Straus Building
    837491: [(0, 66, 0), (6, 100, 0), (10, 150, 0), (14, 172, 2)],  # Palmolive
    348741: [(0, 16, 0), (19, 112, 0), (24, 141, 6)],  # Tribune Tower
    351612: [(0, 88, 0), (13, 99, 5)],  # London Guarantee
    355586: [(0, 82, 0), (9, 112, 6), (13, 173, 4)],  # Chicago Temple
    341177: [(0, 66, 0), (38, 110, 0), (41, 145, 5)],  # Furniture Mart
    351004: [(0, 78, 0), (33, 104, 2)],  # Merchandise Mart
    365860: [(0, 88, 0), (17, 105, 0)],  # Stevens Hotel
    860336: [(0, 20, 0), (18, 183, 0)],  # Prudential
    814863: [(0, 43, 0), (30, 74, 2)],  # Auditorium
    364784: [(0, 58, 0), (28, 68, 0)],  # Post Office
    881847: [(0, 15, 0)],  # Art Institute
    346210: [(0, 11, 2)],  # Navy Pier
    371641: [(0, 20, 0), (16, 25, 4)],  # Field Museum
    370695: [(0, 12, 0), (34, 22, 5)],  # Shedd Aquarium
}
WHITEHALL, KNICKERBOCKER = "WHITEHALL HOTEL", "KNICKERBOCKER HOTEL"


def number(v: object) -> int:
    try:
        return int(float(v or 0))
    except (TypeError, ValueError):
        return 0


def chicago(cache: Path) -> None:
    site = MILE
    survey = {}
    where = "within_circle(the_geom,41.8720,-87.6250,4300)"
    for page in range(0, 25000, 5000):
        form = {"$where": where, "$order": "bldg_id", "$limit": "5000", "$offset": str(page),
                "$select": "the_geom,bldg_id,bldg_name1,stories,year_built,t_add1,pre_dir1,st_name1,shape_area"}  # fmt: skip
        for b in fetch(cache, f"chi_{page}.json", SURVEY, form):
            survey[int(b["bldg_id"])] = b
    q = "[out:json][timeout:180];"
    near = "41.80,-87.75,41.93,-87.55"
    rivers = fetch(cache, "chi_wr.json", OVERPASS, {"data": f'{q}relation["natural"="water"]({near});out geom qt;'})
    ponds = fetch(cache, "chi_w.json", OVERPASS, {"data": f'{q}way["natural"="water"]({near});out tags geom qt;'})
    coast = fetch(cache, "chi_coast.json", OVERPASS, {"data": f'{q}(way["man_made"~"pier|breakwater|groyne"](41.84,-87.64,41.905,-87.55);'
                  'rel(around:2500,41.8663,-87.6068)["name"="Lake Michigan"];);out geom qt;'})  # fmt: skip

    # the lake and the river
    inner = box(-7200, -5600, 7200, 7200)
    lake = unary_union([area_of(site, e) for e in coast["elements"] if e["type"] == "relation"])
    water = [area_of(site, e) for e in rivers["elements"] + ponds["elements"] if e.get("tags", {}).get("natural") == "water"]
    water = unary_union([a for a in water if not a.is_empty and a.area > 9000])
    walls_ = [LineString(site.line(e["geometry"])) for e in coast["elements"]
              if e["type"] == "way" and e["tags"]["man_made"] == "breakwater" and len(e.get("geometry", [])) > 1]  # fmt: skip
    walls_ = unary_union([w.buffer(4.5, cap_style="flat") for w in walls_ if w.length > 150 and w.centroid.y > -1500])
    close = lake.intersection(inner).union(water.intersection(inner))
    close = close.union(box(-320, 3400, 420, 3800))  # the filtration plant was still being built
    base = Polygon([(-200, 62), (-26, 178), (26, 178), (200, 62), (196, 20), (36, -262), (-36, -262), (-196, 20)])
    close = close.difference(base).buffer(-3).buffer(3).simplify(1.6)
    far = lake.intersection(Point(0, 0).buffer(76_000, 48)).simplify(70).difference(inner)
    land = Point(0, 0).buffer(76_000, 48).difference(unary_union([close, far.buffer(1)])).union(walls_.difference(base))
    rings = [r for r in rings_of(land, 1500)]

    # buildings
    def shape_of(b: dict) -> Polygon:
        g = b["the_geom"]
        g = ast.literal_eval(g) if isinstance(g, str) else g
        parts = [Polygon([site.at(la, lo) for lo, la in p[0]], [[site.at(la, lo) for lo, la in r] for r in p[1:]]) for p in g["coordinates"]]
        return max((q_ for p in parts for q_ in polygons(make_valid(p))), key=lambda p: p.area, default=Polygon())

    known = []
    for k, b in survey.items():
        p = shape_of(b)
        if p.is_empty or p.area < 28:
            continue
        known.append((k, b, p, number(b.get("year_built")), number(b.get("stories"))))
    old = [(p.centroid, s) for _, _, p, y, s in known if 1800 < y <= 1956 and s]
    tree = STRtree([c for c, _ in old])

    rnd = random.Random(1956)
    solids, houses = [], []
    for k, b, p, year, storeys in known:
        c = p.centroid
        lakeward = c.x > -1520 and -1000 < c.y < 2830 or c.x > -1120 and c.y < 3480 or c.x > -600
        yards = -2360 < c.x < -1990 and -900 < c.y < 1180
        built = 1800 < year <= 1956 and k not in LATER or k in TIERS
        named = b.get("bldg_name1") or ""
        if k in TIERS:
            for inset, height, lean in TIERS[k]:
                for q_ in polygons(set_precision(p.buffer(-inset, join_style="mitre").simplify(1.0), 1 / Q)):
                    if q_.area > 25:
                        solids.append((q_, height, slope(q_, lean) if lean else 0.0))
            continue
        if not built and year == 0 and k not in LATER:
            if storeys > 12 and not any(w in named for w in ("WRIGLEY", WHITEHALL, KNICKERBOCKER)):
                continue  # later, by its height
            built = True
            if not storeys:
                storeys = 1 if p.area < 70 else 2 if p.area < 260 else rnd.choice((1, 2, 3)) if p.area < 1500 else rnd.choice((1, 2, 4))
        if not built:
            # A lot built on since. In 1956 something else stood here: a plain
            # block, about as high as its older neighbours.
            if lakeward or yards or p.area > 9000:
                continue
            around = sorted(old[i][1] for i in tree.query(c.buffer(150)))
            storeys = min(around[len(around) // 2] if around else 2, 9)
            if c.y > 4350 and c.x > -1700:
                storeys = min(storeys, 5)
        if lakeward and (c.x > -900 or year == 0) and "WRIGLEY" not in named:
            continue
        height = 3.75 * storeys + 5 if storeys > 7 else 3.6 * storeys + 1.8 if storeys > 3 else 3.3 * storeys + 1.4
        height *= rnd.uniform(0.96, 1.05)
        if "WRIGLEY" in named:
            for inset, h_, lean in (((0, 66, 0), (12, 118, 0), (15, 130, 4)) if p.area > 1200 and storeys > 20 else ((0, 66, 0),)):
                solids += [(q_, h_, slope(q_, lean) if lean else 0.0) for q_ in polygons(set_precision(p.buffer(-inset, join_style="mitre"), 1 / Q)) if q_.area > 25]
            continue
        r = p.minimum_rotated_rectangle
        if p.area < 460 and storeys <= 4 and r.area and p.area / r.area > 0.6:
            (ax, ay), (bx, by), (cx, cy) = r.exterior.coords[:3]
            w, d, turn = math.hypot(bx - ax, by - ay), math.hypot(cx - bx, cy - by), math.atan2(by - ay, bx - ax)
            s = math.sqrt(p.area / r.area)
            houses.append((round(c.x * Q), round(c.y * Q), round(w * s * Q), round(d * s * Q), round(height * Q), round(math.remainder(turn, math.pi) * 1e4), rnd.randrange(32768)))
            continue
        p = Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area > 60]).simplify(1.0 if storeys > 12 else 1.8)
        tiers = [(0, 1.0)]
        if storeys >= 24 and p.area > 420:
            tiers = [(0, 0.72), (3.5, 0.9), (7, 1.0)]
        for inset, share in tiers:
            for q_ in polygons(set_precision(p.buffer(-inset, join_style="mitre") if inset else p, 1 / Q)):
                if q_.area > 40:
                    solids.append((q_, height * share, 0.0))
    # the Morrison Hotel, pulled down in 1965
    mx, my = site.at(41.88165, -87.63015)
    solids += [(box(mx - 24, my - 28, mx + 24, my + 28), 72, 0.0), (box(mx - 13, my - 13, mx + 13, my + 13), 160, 3.0)]
    flat = [v for h in houses for v in h]
    write("chicago", count=len(solids) + len(houses), quarter=Q, solids=pack(solids, 1956),
          houses=base64.b64encode(struct.pack(f"<{len(flat)}h", *flat)).decode(), land=rings,
          credit="City of Chicago building footprints; © OpenStreetMap contributors, ODbL")  # fmt: skip


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, default=Path("/tmp/phantom-cities"))
    ap.add_argument("which", nargs="*", default=["petrograd", "chicago"])
    args = ap.parse_args()
    for name in args.which:
        globals()[name](args.cache)
