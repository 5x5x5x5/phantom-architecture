"""Make the city plans the fly-throughs stand in.

    uv run --with shapely python scripts/cities.py [--cache DIR] [name …]

The names are petrograd, chicago, downtown, lower, midtown, michigan, paris, moscow,
berlin, lea, tokyobay, cardiff and nagatino.

Petrograd is today's St Petersburg from OpenStreetMap: the centre has kept its
eighteenth- and nineteenth-century plan and roof line. Chicago is the city's own
survey of building footprints, less everything it dates after 1956. The pieces
of Manhattan come from New York's survey in the same way: the south of it for
1908 and again for 1960, and the middle for 1960. A smaller one of Chicago is
for 1922. Where a building has gone up since, a plain block of its neighbours'
height stands on its lot. The others are the present place from OpenStreetMap,
less what stands on the site. This is run by hand, when the plans need to
change; the tests do not need the network.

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
import re
import struct
import urllib.parse
import urllib.request
from pathlib import Path

from shapely import make_valid, set_precision
from shapely.affinity import affine_transform, rotate, translate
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


# --- a year out of a survey --------------------------------------------------------


def _plan(name: str, year: int, known: list[tuple[Polygon, float, int]], land, fine: float, credit: str, gaps: float = 0.05, **more) -> None:
    """Write the buildings of ``year``, given each one's shape, height and date (0 if unknown)."""
    old = [(p.centroid, h) for p, h, y in known if 0 < y <= year and h > 3]
    near = STRtree([c for c, _ in old])
    rnd = random.Random(year)
    solids, houses = [], []

    def put(p: Polygon, height: float) -> None:
        r = p.minimum_rotated_rectangle
        c = p.centroid
        far = math.hypot(c.x, c.y)
        if r.area and p.area / r.area > (0.8 if far < fine else 0.55) and height < 45 and p.area < (900 if far < fine else 2500):
            (ax, ay), (bx, by), (cx, cy) = r.exterior.coords[:3]
            wide, deep = math.hypot(bx - ax, by - ay), math.hypot(cx - bx, cy - by)
            k = math.sqrt(p.area / r.area)
            turn = math.remainder(math.atan2(by - ay, bx - ax), math.pi)
            houses.append((round(c.x * Q), round(c.y * Q), round(wide * k * Q), round(deep * k * Q), round(height * Q), round(turn * 1e4), rnd.randrange(32768)))
            return
        p = Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area > 60]).simplify(0.8 if far < fine else 1.8)
        tiers = [(0, 1.0)]
        if year > 1916 and height > 62 and p.area > 500 and rnd.random() < 0.8:  # the zoning law of 1916
            k = min(p.area**0.5 / 9, 7)
            tiers = [(0, max(0.45, 45 / height)), (k, 0.8), (2 * k, 1.0)]
        for inset, share in tiers:
            for q in polygons(set_precision(p.buffer(-inset, join_style="mitre") if inset else p, 1 / Q)):
                if q.area > 40:
                    solids.append((q, height * share, 0.0))

    for p, height, built in known:
        c = p.centroid
        if 0 < built <= year and height > 3:
            put(p, height)
            continue
        if built == 0 and 3 < height < 30:
            put(p, height)
            continue
        # A lot built on since: plain blocks of about the neighbours' height.
        around = sorted(old[i][1] for i in near.query(c.buffer(130)) if old[i][0].distance(c) < 130)
        usual = min(around[len(around) // 2] if around else 14, 60)
        r = p.minimum_rotated_rectangle
        (ax, ay), (bx, by), (cx, cy) = r.exterior.coords[:3]
        wide, deep = math.hypot(bx - ax, by - ay), math.hypot(cx - bx, cy - by)
        if gaps > 0.2 and rnd.random() < gaps:
            continue
        if p.area < 900 or p.area / r.area < 0.5:
            put(p, usual * rnd.uniform(0.8, 1.15))
            continue
        i_, j_ = max(1, round(wide / rnd.uniform(16, 26))), max(1, round(deep / rnd.uniform(22, 32)))
        for i in range(i_):
            for j in range(j_):
                if rnd.random() < gaps:
                    continue
                at = lambda u, v: (ax + (bx - ax) * u + (cx - bx) * v, ay + (by - ay) * u + (cy - by) * v)  # noqa: B023, E731
                lot = Polygon([at(i / i_, j / j_), at((i + 1) / i_, j / j_), at((i + 1) / i_, (j + 1) / j_), at(i / i_, (j + 1) / j_)]).intersection(p)
                for q in polygons(lot):
                    if q.area > 60:
                        put(q, usual * rnd.uniform(0.7, 1.25))
    flat = [v for h in houses for v in h]
    write(name, count=len(solids) + len(houses), quarter=Q, solids=pack(solids, year),
          houses=base64.b64encode(struct.pack(f"<{len(flat)}h", *flat)).decode(), land=rings_of(land, 2500),
          credit=credit, **more)  # fmt: skip


# --- New York --------------------------------------------------------------------

NYC = "https://data.cityofnewyork.us/resource/5zhs-2jue.json"
FOOT = 0.3048
WARD = Site(40.7117, -74.0128)  # the blocks later cleared for the World Trade Center
TIMES = Site(40.7548, -73.9845)  # half way from river to river at 42nd Street
# West Street, which was the shore until the landfill of the 1970s
WEST_STREET = [(40.7040, -74.0176), (40.7090, -74.0157), (40.7139, -74.0142), (40.7172, -74.0131), (40.7225, -74.0121)]


def _newyork(cache: Path, name: str, site: Site, year: int, frame: tuple[float, float, float, float],
             fine: float, wrong: dict[tuple[float, float], float | None], shore: bool = True) -> None:  # fmt: skip
    """The buildings of ``year`` in a frame (south, west, north, east); small ones as boxes."""
    s, w, n, e = frame
    form = {"$select": "the_geom,construction_year,height_roof", "$limit": "50000", "$order": "bin",
            "$where": f"within_box(the_geom,{n},{w},{s},{e})"}  # fmt: skip
    survey = fetch(cache, f"nyc_{name}.json", NYC, form)
    coast = fetch(cache, "nyc_coast.json", OVERPASS,
                  {"data": '[out:json][timeout:90];way["natural"="coastline"](40.66,-74.08,40.80,-73.92);out geom qt;'})  # fmt: skip
    a, b = site.at(40.664, -74.076), site.at(40.796, -73.924)
    sheet = box(*a, *b)
    lines = unary_union([sheet.exterior, *(LineString(site.line(x["geometry"])).intersection(sheet) for x in coast["elements"])])
    # OpenStreetMap draws a coast with the land on its left
    left = [LineString(site.line(x["geometry"])) for x in coast["elements"]]
    tree = STRtree(left)
    land = []
    for p in polygonize(lines):
        q = p.representative_point()
        line = left[tree.nearest(q)]
        d = line.project(q)
        (x0, y0), (x1, y1) = (line.interpolate(max(d + k, 0)).coords[0] for k in (-0.5, 0.5))
        if (x1 - x0) * (q.y - y0) - (y1 - y0) * (q.x - x0) > 0:
            land.append(p)
    land = unary_union(land)
    west = [site.at(*p) for p in WEST_STREET]
    fill = Polygon([*west, (west[-1][0] - 60, west[-1][1] + 5), (west[-1][0] - 700, west[-1][1]), (west[0][0] - 500, west[0][1])])
    land = land.difference(fill).buffer(-6).buffer(6).simplify(2)

    known = []
    for x in survey:
        g = x.get("the_geom") or {"coordinates": []}
        parts = [Polygon([site.at(la, lo) for lo, la in c[0]], [[site.at(la, lo) for lo, la in r] for r in c[1:]]) for c in g["coordinates"]]
        p = max((q for r in parts for q in polygons(make_valid(r))), key=lambda q: q.area, default=Polygon())
        if p.is_empty or p.area < 30 or not land.contains(p.centroid):
            continue
        height, built = float(x.get("height_roof") or 0) * FOOT, number(x.get("construction_year"))
        for (la, lo), value in wrong.items():
            if p.distance(Point(site.at(la, lo))) < 1:
                height, built = (value, year) if value else (0, -1)
        if built >= 0:
            known.append((p, min(height, 125) if year == 1908 else height, built))
    _plan(name, year, known, land if shore else Polygon(), fine, "City of New York building footprints; © OpenStreetMap contributors, ODbL")


def downtown(cache: Path) -> None:
    # The survey's spires that are not walls, and what the flight draws itself.
    wrong = {(40.70549, -74.01287): 40.0, (40.7055, -74.01586): 60.0, (40.70807, -74.01224): None, (40.71111, -74.00781): None}
    _newyork(cache, "downtown", WARD, 1908, (40.699, -74.022, 40.7340, -73.9715), 900, wrong)


def lower(cache: Path) -> None:
    """Downtown again, in 1960 and measured from Midtown, up to where that plan begins."""
    # The six whose tops are not flat, which the flight draws itself.
    wrong = {(40.71236, -74.0083): None, (40.70702, -74.00973): None, (40.70648, -74.00772): None,
             (40.70547, -74.00957): None, (40.71297, -74.00363): None, (40.70764, -74.01077): None}  # fmt: skip
    _newyork(cache, "lower", TIMES, 1960, (40.699, -74.022, 40.7330, -73.9715), 0, wrong, shore=False)


def midtown(cache: Path) -> None:
    # Two later towers dated by the houses they grew from, and four that the flights draw themselves.
    wrong = {(40.76491, -73.97757): 68.0, (40.76353, -73.98414): 60.0, (40.76735, -73.96163): 40.0,
             (40.74858, -73.98599): None, (40.7516, -73.97534): None, (40.75912, -73.97958): None, (40.74128, -73.98732): None}  # fmt: skip
    _newyork(cache, "midtown", TIMES, 1960, (40.7330, -74.012, 40.7745, -73.955), 0, wrong)


# --- Chicago, 1922 ---------------------------------------------------------------

TRIBUNE = Site(41.89040, -87.62345)


def michigan(cache: Path) -> None:
    """The streets round the Tribune's plot in the year of its competition."""
    site, year = TRIBUNE, 1922
    form = {"$where": "within_circle(the_geom,41.8904,-87.6235,1900)", "$order": "bldg_id", "$limit": "20000",
            "$select": "the_geom,bldg_name1,stories,year_built"}  # fmt: skip
    survey = fetch(cache, "chi_michigan.json", SURVEY, form)
    q = "[out:json][timeout:180];"
    near = "41.80,-87.75,41.93,-87.55"
    rivers = fetch(cache, "chi_wr.json", OVERPASS, {"data": f'{q}relation["natural"="water"]({near});out geom qt;'})
    ponds = fetch(cache, "chi_w.json", OVERPASS, {"data": f'{q}way["natural"="water"]({near});out tags geom qt;'})
    water = [area_of(site, e) for e in rivers["elements"] + ponds["elements"] if e.get("tags", {}).get("natural") == "water"]
    water = unary_union([a for a in water if not a.is_empty and a.area > 9000])
    shore = Polygon([(900, -3600), (760, -300), (700, 250), (640, 700), (330, 1050), (-60, 1500), (-300, 2300), (-900, 3600), (9000, 3600), (9000, -3600)])
    land = box(-3600, -3600, 3600, 3600).difference(water.union(shore)).buffer(-3).buffer(3).simplify(1.6)
    known = []
    for x in survey:
        g = x.get("the_geom")
        g = ast.literal_eval(g) if isinstance(g, str) else g or {"coordinates": []}
        parts = [Polygon([site.at(la, lo) for lo, la in c[0]], [[site.at(la, lo) for lo, la in r] for r in c[1:]]) for c in g["coordinates"]]
        p = max((q_ for r in parts for q_ in polygons(make_valid(r))), key=lambda p: p.area, default=Polygon())
        c = p.centroid if not p.is_empty else Point(0, 0)
        name = x.get("bldg_name1") or ""
        if p.is_empty or p.area < 40 or not land.contains(c) or math.hypot(c.x, c.y) < 32 or "WRIGLEY" in name or c.y < 40 and c.x > 260:
            continue
        storeys, built = number(x.get("stories")), number(x.get("year_built"))
        if built <= year and storeys > 22:
            built = 1990  # the survey has some later towers under the dates of older houses
        known.append((p, 3.8 * storeys + 3, built if built > 1800 else 0 if 0 < storeys < 7 else 1990))
    _plan("michigan", year, known, land, 0, "City of Chicago building footprints; © OpenStreetMap contributors, ODbL", gaps=0.3)


# --- Paris -----------------------------------------------------------------------

# Where the arteries of the Plan Voisin cross, if its southern edge lies on the rue de
# Rivoli and its north-south axis along the boulevard de Sebastopol. The plan is turned
# so that this axis is y; it then ends at the Gare de l'Est.
VOISIN = Site(48.86519, 2.35172)
SEBASTOPOL = math.radians(22)
# Later than 1925: the Centre Pompidou, and the Forum des Halles
MODERN = {55503397, 630511331, 630213860, 630222417}
DRAWN = {3170072, 3178897}  # the two gates, drawn by hand in voisin.js


def paris(cache: Path) -> None:
    b, q = "48.8430,2.3110,48.8900,2.3930", "[out:json][timeout:180][maxsize:900000000];"
    ways = fetch(cache, "paris_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "paris_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    parks = '["leisure"~"park|garden"]'
    open_ = fetch(cache, "paris_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"="water"]({b});relation["natural"="water"]({b});way{parks}({b});relation{parks}({b}););out geom qt;'})  # fmt: skip
    trees = fetch(cache, "paris_trees.json", OVERPASS, {"data": f'{q}node["natural"="tree"]({b});out skel qt;'})
    c, s = math.cos(SEBASTOPOL), math.sin(SEBASTOPOL)

    def turned(shape_):
        return affine_transform(shape_, [c, -s, s, c, 0, 0])

    disc = Point(0, 300).buffer(2450, 32)
    fine = box(-1000, -900, 1000, 1520)
    town, kept, seen = [], [], set()
    for e in ways["elements"] + more["elements"]:
        t = e.get("tags", {})
        if (e["type"], e["id"]) in seen or e["id"] in DRAWN or t.get("building") in ("roof", "construction"):
            continue
        seen.add((e["type"], e["id"]))
        shape_ = turned(area_of(VOISIN, e))
        if e["id"] in MODERN:
            if t.get("name") != "Centre Georges Pompidou":
                continue
            # houses stood here until the 1930s
            x0, y0, x1, y1 = shape_.bounds
            n, m = round((x1 - x0) / 15), round((y1 - y0) / 21)
            for i in range(n):
                for j in range(m):
                    lot = box(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / m, x0 + (x1 - x0) * (i + 1) / n, y0 + (y1 - y0) * (j + 1) / m)
                    if (i + j) % 4 and shape_.contains(lot.centroid):
                        town.append((lot, 14 + (i * 7 + j * 5) % 6))
            continue
        church = t.get("building") in ("church", "chapel", "cathedral")
        try:
            height = min(float(t.get("height", "").split()[0]), 40 if church else 24)
        except (ValueError, IndexError):
            try:
                height = min(3.05 * float(t["building:levels"]) - 0.5, 20.5)
            except (KeyError, ValueError):
                height = 0
        for p in polygons(shape_):
            if p.area > 24 and disc.contains(p.centroid):
                if church and p.area > 250:
                    kept.append((p, max(height, 17 if p.area < 1600 else 23), fine.contains(p.centroid)))
                else:
                    town.append((p, height))
    known = [(p.centroid, h) for p, h in town if h]
    near = STRtree([k for k, _ in known])
    solids, rest = [], []
    for p, h in town:
        k = p.centroid
        if not h:
            around = sorted(known[i][1] for i in near.query(k.buffer(60)))
            h = around[len(around) // 2] if around else 17
        if p.area < 70:
            h = min(h, 9 + (p.area % 1) * 5)
        if fine.contains(k):
            p = Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 30]).simplify(0.55)
            solids += [(r, h, slope(r, min(2.6, h * 0.2))) for r in polygons(set_precision(p, 1 / Q)) if r.area > 24]
        else:
            rest.append((p, h))
    # further off, each block is one building
    blocks = []
    tree = STRtree([p for p, _ in rest])
    for g in polygons(unary_union([p.buffer(0.7, join_style="mitre") for p, _ in rest])):
        inside = [rest[i] for i in tree.query(g) if g.contains(rest[i][0].centroid)]
        area = sum(p.area for p, _ in inside)
        if area < 90:
            continue
        g = Polygon(g.exterior, [r for r in g.interiors if Polygon(r).area > 160]).simplify(2.2)
        h = sum(p.area * h for p, h in inside) / area
        blocks += [(r, h, slope(r, 4)) for r in polygons(set_precision(g, 1 / Q)) if r.area > 80]
    churches = [(r, h, slope(r, 7)) for p, h, _ in kept
                for r in polygons(set_precision(Polygon(p.exterior).simplify(0.8), 1 / Q))]  # fmt: skip

    water = [turned(area_of(VOISIN, e)) for e in open_["elements"] if e["tags"].get("natural") == "water"]
    water = unary_union([w for w in water if w.area > 4000]).intersection(disc.buffer(200)).buffer(1.5).buffer(-1.5).simplify(1.2)
    green = unary_union([turned(area_of(VOISIN, e)) for e in open_["elements"] if e["tags"].get("leisure")]).intersection(disc).simplify(2)
    rnd = random.Random(1925)
    planted = []
    for e in trees["elements"]:
        x, y = VOISIN.at(e["lat"], e["lon"])
        x, y = x * c - y * s, x * s + y * c
        d = math.hypot(x, y - 300)
        if d < 1500 or (d < 2300 and rnd.random() < 0.35):
            planted += [round(x), round(y)]
    write("paris", count=len(solids) + len(blocks), quarter=Q, solids=pack(solids, 1925), blocks=pack(blocks, 1926),
          churches=pack(churches, 1927), land=rings_of(disc.buffer(200).difference(water)), green=rings_of(green, 1500),
          trees=base64.b64encode(struct.pack(f"<{len(planted)}h", *planted)).decode(),
          cleared=sum(1 for p, _ in town if abs(p.centroid.x) < 900 and -766 < p.centroid.y < 1426 and p.area > 60),
          credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


# --- Moscow ----------------------------------------------------------------------

# The Cathedral of Christ the Saviour, blown up in 1931 and rebuilt in the 1990s. The
# Palace of the Soviets was to stand here with its front to the Kremlin, which is the
# way that the catalog's model faces (-y); so the plan is turned with it.
SAVIOUR = Site(55.74470, 37.60550)
FRONT = math.radians(230.6)


def moscow(cache: Path) -> None:
    b, q = "55.7280,37.5700,55.7620,37.6420", "[out:json][timeout:120][maxsize:900000000];"
    ways = fetch(cache, "moscow_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "moscow_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    parks = '["leisure"~"park|garden"]'
    open_ = fetch(cache, "moscow_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"="water"]({b});relation["natural"="water"]({b});way{parks}({b});relation{parks}({b}););out geom qt;'})  # fmt: skip
    c, s = math.cos(FRONT), math.sin(FRONT)

    def turned(shape_):
        return affine_transform(shape_, [c, -s, s, c, 0, 0])

    disc = Point(0, -350).buffer(1750, 32)
    later = {7314898, 3031379, 6233742, 3881262, 642091604, 37447149}  # not there in the 1930s, or drawn by hand
    solids, churches, seen = [], [], set()
    for e in ways["elements"] + more["elements"]:
        t = e.get("tags", {})
        if (e["type"], e["id"]) in seen or e["id"] in later or t.get("building") in ("roof", "tower"):
            continue
        seen.add((e["type"], e["id"]))
        name = t.get("name", "")
        if "\u0431\u0430\u0448\u043d\u044f" in name:  # the towers of the Kremlin
            continue
        for p in polygons(turned(area_of(SAVIOUR, e))):
            k = p.centroid
            if p.area < 60 or not disc.contains(k):
                continue
            far = math.hypot(k.x, k.y)
            try:
                height = float(t.get("height", "").split()[0])
            except (ValueError, IndexError):
                try:
                    height = 3.4 * float(t["building:levels"]) + 1.5
                except (KeyError, ValueError):
                    height = 6 if p.area < 200 else 12
            if t.get("building") in ("church", "cathedral", "chapel") and p.area < 2500:
                churches.append([round(k.x), round(k.y), round(math.sqrt(p.area), 1)])
                height = min(max(9.0, math.sqrt(p.area) * 0.55), 20)
            elif e["id"] != 42766224:  # the House on the Embankment is as tall as it was
                height = height if height < 24 else 12 + p.area % 11
            p = Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 60]).simplify(0.7 if far < 700 else 1.5)
            for r in polygons(set_precision(p, 1 / Q)):
                if r.area > 50:
                    solids.append((r, height, slope(r, min(4.2, height * 0.3))))
    water = [turned(area_of(SAVIOUR, e)) for e in open_["elements"] if e["tags"].get("natural") == "water"]
    wide = Point(0, -350).buffer(2600, 32)
    water = unary_union([w for w in water if w.area > 9000]).intersection(wide).buffer(1.5).buffer(-1.5).simplify(1.2)
    green = unary_union([turned(area_of(SAVIOUR, e)) for e in open_["elements"] if e["tags"].get("leisure")]).intersection(disc).simplify(2)
    write("moscow", count=len(solids), quarter=Q, solids=pack(solids, 1931), churches=churches,
          land=rings_of(disc.buffer(200).difference(water)), green=rings_of(green, 1500), credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


# --- Berlin ----------------------------------------------------------------------

# The middle of the great hall, in the bend of the Spree, on the line of the avenue that
# was to come up from the south past the Reichstag. The place is ours, from the plans.
SPREEBOGEN = Site(52.52130, 13.37180)


def berlin(cache: Path) -> None:
    b, q = "52.4950,13.3420,52.5330,13.4080", "[out:json][timeout:120][maxsize:900000000];"
    ways = fetch(cache, "berlin_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "berlin_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    parks = '["leisure"~"park|garden"]'
    open_ = fetch(cache, "berlin_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"="water"]({b});relation["natural"="water"]({b});way{parks}({b});relation{parks}({b}););out geom qt;'})  # fmt: skip
    disc = Point(0, -300).buffer(1800, 32)
    bend = Polygon([(-420, -230), (-420, 420), (430, 420), (430, -230)])  # rebuilt since 1990
    solids, today, churches, seen = [], [], [], set()
    for e in ways["elements"] + more["elements"]:
        t = e.get("tags", {})
        if (e["type"], e["id"]) in seen or t.get("building") == "roof":
            continue
        seen.add((e["type"], e["id"]))
        if t.get("name") in ("Reichstagsgeb\u00e4ude", "Brandenburger Tor"):
            continue
        for p in polygons(area_of(SPREEBOGEN, e)):
            k = p.centroid
            if p.area < 60 or not disc.contains(k):
                continue
            far = math.hypot(k.x, k.y)
            try:
                height = float(t.get("height", "").split()[0])
            except (ValueError, IndexError):
                try:
                    height = 3.4 * float(t["building:levels"]) + 2
                except (KeyError, ValueError):
                    height = 6 if p.area < 200 else 18
            if t.get("building") in ("church", "cathedral") and p.area > 250:
                churches.append([round(k.x), round(k.y), round(math.sqrt(p.area), 1)])
            now = bend.contains(k) or (height > 30 and far > 500) or p.area > 9000
            if height > 30 and not bend.contains(k):
                height = 22  # towers of our time are cut down to the old eaves
            p = Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area > 60]).simplify(0.7 if far < 700 else 1.4)
            for r in polygons(set_precision(p, 1 / Q)):
                if r.area > 50:
                    (today if bend.contains(k) else solids).append((r, height, 0 if now else slope(r, min(4.5, height * 0.25))))
    water = [area_of(SPREEBOGEN, e) for e in open_["elements"] if e["tags"].get("natural") == "water"]
    water = [w for w in water if w.is_empty or not Point(-470, -365).buffer(60).contains(w.centroid)]  # a pool of 1957
    wide = Point(0, -300).buffer(2300, 32)
    water = unary_union([w for w in water if w.area > 4000]).intersection(wide).buffer(1.5).buffer(-1.5).simplify(1.0)
    green = unary_union([area_of(SPREEBOGEN, e) for e in open_["elements"] if e["tags"].get("leisure")]).intersection(disc).simplify(1.6)
    write("berlin", count=len(solids) + len(today), quarter=Q, solids=pack(solids, 1937), today=pack(today, 2001), churches=churches,
          land=rings_of(disc.buffer(200).difference(water)), green=rings_of(green, 1500), credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


# --- Mill Meads --------------------------------------------------------------------

MEADS = Site(51.52892, -0.00284)  # the middle of the Fun Palace, as the flight places it
HAND = {182764906, 24224797}  # the pumping station, drawn by hand in funpalace.js, and its successor
ESTATE = [(-230, 20), (-250, 330), (60, 330), (40, 20)]  # houses by the Abbey Lane, later than the scheme
PARK = [(-1500, 300), (-230, 300), (-100, 640), (150, 900), (150, 1500), (-1500, 1500)]  # railway works then, the Olympic Park now


def lea(cache: Path) -> None:
    """East London about Mill Meads, turned so that x runs along the building: north."""
    b, q = "51.514,-0.032,51.545,0.022", "[out:json][timeout:120][maxsize:900000000];"
    ways = fetch(cache, "lea_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "lea_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    parks = '["leisure"~"park|garden"]'
    open_ = fetch(cache, "lea_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"="water"]({b});relation["natural"="water"]({b});way{parks}({b});relation{parks}({b}););out geom qt;'})  # fmt: skip
    disc = Point(0, 0).buffer(1650, 32)
    turn = lambda shape_: rotate(shape_, -90, origin=(0, 0))  # noqa: E731
    e0, n0 = 115, -120
    zones = [turn(Polygon([(x - e0, y - n0) for x, y in z])) for z in (ESTATE, PARK)]
    plot = Polygon([(-150, -80), (150, -80), (150, 80), (-150, 80)])
    rows, others, holders, seen = [], [], [], set()
    for e in ways["elements"] + more["elements"]:
        t, key = e.get("tags", {}), (e["type"], e["id"])
        kind = t.get("building")
        if key in seen or kind in ("roof", "construction", "garage", "shed", "stadium", "garages") or e["id"] in HAND:
            continue
        seen.add(key)
        for p in polygons(turn(area_of(MEADS, e))):
            k = p.centroid
            if not disc.contains(k):
                continue
            if kind == "gasometer":
                holders.append([round(k.x, 1), round(k.y, 1), round(math.sqrt(p.area / math.pi), 1)])
                continue
            if p.area < 25 or p.area > 9000 or plot.intersects(p) or any(z.contains(k) for z in zones):
                continue
            if kind in ("house", "terrace", "residential") and p.area < 1500:
                rows.append(p.buffer(0.4, join_style="mitre"))
            elif kind == "apartments":
                others.append((p, 9.5))
            else:
                others.append((p, 17 if kind == "church" else 11 if kind == "industrial" else 8))
    solids = []
    for p in polygons(unary_union(rows)):  # neighbours joined into terraces, less their back kitchens
        for r in polygons(p.buffer(-2.4, join_style="mitre").buffer(2.0, join_style="mitre").simplify(1.3)):
            if r.area > 30:
                solids.append((Polygon(r.exterior), 6.2, slope(r, 4.0)))
    for p, height in others:
        for r in polygons(set_precision(Polygon(p.exterior).simplify(1.2), 1 / Q)):
            if r.area > 40:
                solids.append((r, height, slope(r, 4.5) if r.area < 1200 else 0))
    water = unary_union([turn(area_of(MEADS, e)) for e in open_["elements"] if e["tags"].get("natural") == "water" and "Gasholder" not in e["tags"].get("name", "")])
    water = water.intersection(disc.buffer(500)).buffer(1.5).buffer(-1.5).simplify(0.8)
    water = unary_union([w for w in polygons(water) if w.area > 2500])
    # What stood on the blank ground is made up: sheds, by rule.
    rnd = random.Random(1964)
    taken = [p.buffer(9) for p, *_ in solids] + [water.buffer(12), plot.buffer(45), Point(215, -96).buffer(90)] + [Point(x, y).buffer(r + 14) for x, y, r in holders]
    tree, sheds = STRtree(taken), []
    for _ in range(9000):
        x, y = rnd.uniform(-1600, 1600), rnd.uniform(-1600, 1600)
        wide, long = rnd.uniform(12, 26), rnd.uniform(22, 74)
        a = math.radians(rnd.choice((8, 98)) + 40 * math.sin(x / 400) * math.cos(y / 500))
        r = translate(rotate(box(-long / 2, -wide / 2, long / 2, wide / 2), a, use_radians=True), x, y)
        if not disc.contains(r) or len(tree.query(r, predicate="intersects")) or any(r.distance(o) < 5 for o, _ in sheds[-4000:] if abs(o.centroid.x - x) < 90 and abs(o.centroid.y - y) < 90):
            continue
        sheds.append((r, (round(x * Q), round(y * Q), round(long * Q), round(wide * Q), round(rnd.uniform(5, 10) * Q), round(math.remainder(a, math.pi) * 1e4), rnd.randrange(32768))))
        if len(sheds) == 700:
            break
    flat = [v for _, s in sheds for v in s]
    write("lea", count=len(solids), quarter=Q, solids=pack(solids, 1964), holders=holders,
          sheds=base64.b64encode(struct.pack(f"<{len(flat)}h", *flat)).decode(),
          land=rings_of(disc.buffer(300).difference(water)), credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


# --- Tokyo Bay --------------------------------------------------------------------

# Shimizu said only "Tokyo Bay". This is open water with the city to the north-west.
PYRAMID = Site(35.572, 139.885)


def tokyobay(cache: Path) -> None:
    """The present shore of the bay, to about forty metres, with no buildings."""
    south, west, north, east = 35.28, 139.60, 35.72, 140.16
    data = fetch(cache, "tokyobay_coast.json", OVERPASS, {
        "data": f'[out:json][timeout:60];way["natural"="coastline"]({south},{west},{north},{east});out geom;'})  # fmt: skip
    frame = box(*PYRAMID.at(south, west), *PYRAMID.at(north, east))
    lines = [LineString(PYRAMID.line(e["geometry"])) for e in data["elements"]]
    steps = [LineString(pair) for r in lines for pair in zip(r.coords, r.coords[1:])]
    tree, shore = STRtree(steps), []
    for face in polygonize(unary_union([*lines, frame.exterior])):
        p = face.representative_point()
        if not frame.contains(p):
            continue
        (ax, ay), (bx, by) = steps[tree.nearest(p)].coords
        if (bx - ax) * (p.y - ay) - (by - ay) * (p.x - ax) > 0:  # a coastline has its land on the left
            shore.append(face)
    land = unary_union(shore).intersection(frame).buffer(35).buffer(-70).buffer(35).simplify(28)
    rings = [[[round(v) for v in r] for r in rs] for rs in rings_of(unary_union(polygons(land)), 60_000)]
    write("tokyobay", count=0, land=rings, credit="© OpenStreetMap contributors, ODbL")


# --- Cardiff --------------------------------------------------------------------------

# Where the Millennium Centre stands. The opera house is set down with its long wing on
# Pierhead Street and its front to the Oval Basin, and the plan is turned to its axes.
DOCKS = Site(51.46557, -3.16328)
AWAY = {4989715, 987012725}  # a car park and a plinth, put up since


def cardiff(cache: Path) -> None:
    """The docks, turned so that x runs along the front of the opera house from its back corner."""
    b, q = "51.4560,-3.1800,51.4720,-3.1540", "[out:json][timeout:60];"
    ways = fetch(cache, "cardiff_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "cardiff_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    ground_ = fetch(cache, "cardiff_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"~"water|coastline"]({b});relation["natural"="water"]({b});way["leisure"~"park|garden"]({b});way["highway"]({b});way["man_made"~"pier|breakwater|quay"]({b}););out geom qt;'})  # fmt: skip
    turn = lambda shape_: rotate(shape_, 41, origin=(0, 0))  # noqa: E731
    disc = Point(60, -120).buffer(900, 48)
    site = Polygon([(-14, 16), (148, 16), (152, -150), (-14, -122)])
    solids, centre, seen = [], [], set()
    for e in ways["elements"] + more["elements"]:
        t = e.get("tags", {})
        if (e["type"], e["id"]) in seen or e["id"] in AWAY or t.get("building") in ("roof", "construction", "garage", "shed"):
            continue
        seen.add((e["type"], e["id"]))
        for p in polygons(turn(area_of(DOCKS, e))):
            c = p.centroid
            if not disc.contains(c) or p.area < 24:
                continue
            name = t.get("name", "")
            if site.contains(c) or "Millennium Centre" in name or "Urdd" in name:
                centre.append((round(p.area), [[round(v, 1) for xy in p.simplify(0.4).exterior.coords[:-1] for v in xy], name]))
                continue
            if c.distance(Point(183, -110)) < 40 or name == "Pierhead":  # the Senedd is later; the Pierhead is drawn by hand
                continue
            floors = number(t.get("building:levels"))
            r = p.minimum_rotated_rectangle
            small = p.area < 160
            height = floors * 3.4 + 1.5 if floors else 5.6 if small else 9.0 if p.area < 500 else 13.5 if p.area < 3000 else 11.0
            if small and p.area / r.area > 0.8:
                p = r
            for k in polygons(set_precision(Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area > 40]).simplify(0.5), 1 / Q)):
                if k.area > 20:
                    solids.append((k, height, slope(k, 3.4) if small else 0.0))
    wet = [area_of(DOCKS, e) for e in ground_["elements"] if e["tags"].get("natural") == "water"]
    water = turn(unary_union(wet)).intersection(disc.buffer(400)).simplify(0.6)
    water = unary_union([w for w in polygons(water) if w.area > 900])
    parks = turn(unary_union([area_of(DOCKS, e) for e in ground_["elements"] if e["tags"].get("leisure")])).intersection(disc).difference(site.buffer(12))
    roads = {"primary": 11, "tertiary": 9, "residential": 6.5, "unclassified": 8, "living_street": 8, "service": 4.5, "pedestrian": 5}
    square = Polygon([(-6, -118), (150, -142), (222, -168), (205, -222), (112, -262), (62, -224), (-4, -150)])  # on foot only
    lanes = [turn(LineString(DOCKS.line(e["geometry"]))).buffer(roads[e["tags"]["highway"]] / 2, 3)
             for e in ground_["elements"] if e["type"] == "way" and e["tags"].get("highway") in roads and len(e["geometry"]) > 1 and e["tags"].get("area") != "yes"]  # fmt: skip
    lanes = unary_union(lanes).intersection(Point(60, -120).buffer(620)).difference(water).difference(site).difference(square).simplify(0.4)
    write("cardiff", count=len(solids), quarter=Q, solids=pack(solids, 1994), centre=[c for _, c in sorted(centre, key=lambda c: -c[0])],
          land=rings_of(disc.buffer(350).difference(water), 300), parks=rings_of(parks, 200), roads=rings_of(lanes, 60),
          credit="© OpenStreetMap contributors, ODbL")  # fmt: skip


# --- Moscow, the south -------------------------------------------------------------------

# On the empty tongue of land in the bend of the river, 7.5 km from the Kremlin and clear of the banks.
NAGATINO = Site(55.69383, 37.67607)
DREAM = 589096510


def nagatino(cache: Path) -> None:
    b, q = "55.6700,37.6350,55.7180,37.7250", "[out:json][timeout:60];"
    ways = fetch(cache, "nagatino_ways.json", OVERPASS, {"data": f'{q}way["building"]({b});out tags geom qt;'})
    more = fetch(cache, "nagatino_relations.json", OVERPASS, {"data": f'{q}relation["building"]({b});out geom qt;'})
    roads = "motorway|trunk|primary|secondary|tertiary|residential|unclassified"
    ground_ = fetch(cache, "nagatino_ground.json", OVERPASS, {
        "data": f'{q}(way["natural"="water"]({b});relation["natural"="water"]({b});way["leisure"~"park|garden"]({b});relation["leisure"~"park"]({b});way["landuse"~"forest|grass"]({b});way["natural"="wood"]({b});way["highway"~"{roads}"]({b}););out geom qt;'})  # fmt: skip
    disc = Point(0, 0).buffer(2350, 48)
    known, seen, dream = [], set(), []
    for e in ways["elements"] + more["elements"]:
        t = e.get("tags", {})
        if (e["type"], e["id"]) in seen or t.get("building") in ("roof", "construction", "garage", "shed"):
            continue
        seen.add((e["type"], e["id"]))
        shape_ = area_of(NAGATINO, e)
        if e["id"] == DREAM:
            dream = [[round(v, 1) for xy in p.simplify(1.5).exterior.coords[:-1] for v in xy] for p in polygons(shape_)]
            continue
        year = re.search(r"\d{4}", t.get("start_date", ""))
        for p in polygons(shape_):
            c = p.centroid
            if p.area < 90 or not disc.contains(c) or math.hypot(c.x + 100, c.y) < 560 or (year and int(year[0]) > 2007):
                continue
            floors = number(t.get("building:levels"))
            known.append((p, number(t.get("height")) or (floors * 3.0 + 1.5 if floors else 6.5 if p.area < 400 else 10.0), 1890))
    of = lambda *keys: unary_union([area_of(NAGATINO, e) for e in ground_["elements"] if any(e["tags"].get(k) for k in keys)])  # noqa: E731
    wet = unary_union([area_of(NAGATINO, e) for e in ground_["elements"] if e["tags"].get("natural") == "water"])
    wide = {"motorway": 26, "trunk": 24, "primary": 17, "secondary": 13, "tertiary": 10, "residential": 6.5, "unclassified": 7}
    lanes = unary_union([LineString(NAGATINO.line(e["geometry"])).buffer(wide[e["tags"]["highway"]] / 2, 2)
                         for e in ground_["elements"] if e["type"] == "way" and e["tags"].get("highway") in wide and len(e["geometry"]) > 1])  # fmt: skip
    water = unary_union([w for w in polygons(wet.intersection(disc.buffer(300))) if w.area > 6000]).simplify(1.5)
    green = of("leisure", "landuse").union(unary_union([area_of(NAGATINO, e) for e in ground_["elements"] if e["tags"].get("natural") == "wood"]))
    clear_ = Point(0, 0).buffer(470)
    _plan("nagatino", 1900, known, disc.buffer(250).difference(water), 700, "© OpenStreetMap contributors, ODbL",
          parks=rings_of(green.intersection(disc).difference(water).difference(clear_).simplify(3), 1500),
          roads=rings_of(lanes.intersection(disc).difference(clear_).simplify(1.2), 300), dream=dream)  # fmt: skip


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, default=Path("/tmp/phantom-cities"))
    ap.add_argument("which", nargs="*", default=["petrograd", "chicago", "downtown", "lower", "midtown", "michigan", "paris", "moscow", "berlin", "lea", "tokyobay", "cardiff", "nagatino"])
    args = ap.parse_args()
    for name in args.which:
        globals()[name](args.cache)
