"""The stars for the fly-through of Newton's cenotaph.

Boullée names no date for his sky, so the flight uses one of its own: the sky
over London at half past one in the morning of 31 March 1727 (20 March in the
English calendar of the time). John Conduitt's memoir says Newton died that
night "between one & two in the morning" (Newton Project, THEM00145).

Positions and brightnesses are from the Yale Bright Star Catalogue, 5th edition
(Hoffleit and Warren, 1991), carried back to 1727 for precession and proper
motion. The Moon and planets are computed. The result is committed, so this
only has to be run to change it:

    pip install ephem
    python3 scripts/stars.py path/to/bsc5.dat.gz

The catalogue is at http://tdc-www.harvard.edu/catalogs/bsc5.html.
"""

from __future__ import annotations

import gzip
import json
import math
import sys
from pathlib import Path

FILE = Path(__file__).parents[1] / "docs" / "fly" / "data" / "stars.json"
FAINTEST = 4.6
NAMED = {5056: "Spica", 5340: "Arcturus", 3982: "Regulus", 7001: "Vega"}


def main(catalogue: str) -> None:
    import ephem

    where = ephem.Observer()
    where.lat, where.lon = "51.50", "-0.19"
    where.pressure = 0
    where.date = "1727/3/31 01:30:46"  # half past one by the sun at Kensington

    def seen(body) -> list[float] | None:
        body.compute(where)
        up, round_ = (math.degrees(a) for a in (body.alt, body.az))
        return [round(up, 2), round(round_, 2)] if up > 0.5 else None

    stars, names = [], {}
    with gzip.open(catalogue, "rt", encoding="latin-1") as rows:
        for row in rows:
            if not row[75:77].strip() or not row[102:107].strip() or float(row[102:107]) > FAINTEST:
                continue
            b = ephem.FixedBody()
            b._ra = f"{row[75:77]}:{row[77:79]}:{row[79:83]}"
            b._dec = f"{row[83]}{row[84:86]}:{row[86:88]}:{row[88:90]}"
            b._epoch = ephem.J2000
            # the catalogue gives both in arcseconds of arc a year
            b._pmra, b._pmdec = (float(row[a : a + 6] or 0) * 1000 for a in (148, 154))
            at = seen(b)
            if at:
                stars.append([*at, float(row[102:107]), float(row[109:114].strip() or 0)])
                if int(row[:4]) in NAMED:
                    names[NAMED[int(row[:4])]] = len(stars) - 1
    planets = {}
    for name in ("Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Moon"):
        body = getattr(ephem, name)()
        at = seen(body)
        if at:
            planets[name] = [*at, round(body.phase / 100, 2)]
    out = {
        "credit": "Yale Bright Star Catalogue",
        "when": "1727-03-31T01:30",
        "names": names,
        "wanderers": planets,
        "stars": stars,
    }
    FILE.write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")
    print(len(stars), "stars,", ", ".join(planets), f"{FILE.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1])
