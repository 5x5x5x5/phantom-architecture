"""The models against the figures on record, and the files against the models."""

import json
import re

import pytest

from records import ROOT, load

ASSETS = ROOT / "docs" / "assets"
X, Y, Z, ACROSS = 0, 1, 2, 3

# Which way each recorded size runs, and what it is the size of: the solid parts
# unless it says otherwise. The Fun Palace is measured over its towers, not the
# apron or the gantry; the Walking City along its hull, not its splayed feet.
RUNS = {
    "babel": {"height": Z},
    "sforzinda": {"diameter": X},
    "chaux": {"diameter": X, "city": (X, "all")},
    "soane-royal-palace": {"side": (X, "o lines")},
    "citta-nuova": {"height": Z},
    "tatlin": {"height": (Z, "all")},
    "tribune-column": {"height": Z},
    "hotel-attraction": {"height": (Z, "all"), "length": Y, "width": X},
    "ferriss": {"height": Z},
    "plan-voisin": {"height": Z},
    "mile-high": {"height": Z},
    "broadacre": {"side": X},
    "palace-of-soviets": {"height": Z},
    "volkshalle": {"height": Z},
    "dome-over-manhattan": {"height": (Z, "all")},
    "fun-palace": {k: (a, "e lines") for k, a in (("length", X), ("width", Y), ("height", Z))},
    "walking-city": {"length": (X, "upper half")},
    "newton-cenotaph": {"diameter": Z},
    "mega-city-pyramid": {"height": Z, "base": (X, "o lines")},
    "crystal-island": {"height": Z, "diameter": (ACROSS, "all")},
}


@pytest.mark.parametrize("slug", RUNS)
def test_the_model_is_as_big_as_the_record_says(slug, bounds):
    rec = load()[slug]
    for name, axis in RUNS[slug].items():
        axis, part = axis if isinstance(axis, tuple) else (axis, "solid")
        lo, hi = bounds[slug][part][axis]
        got = hi if axis == Z else hi - lo
        want = {**rec.assumed, **rec.size}[name]
        assert got == pytest.approx(want, rel=0.01), name


def _gist(svg):
    """Its words, and how much line of each weight it holds."""
    ink = {}
    for cls, d in re.findall(r'<path class="(\w+)" d="([^"]*)"', svg):
        ink[cls] = ink.get(cls, 0) + len(d)
    return re.findall(r">([^<>]+)</(?:text|tspan)>", svg), ink


def test_files_match_the_models(drawn):
    """Compared with a little slack, because the last digit of a sine can differ
    from one machine to the next."""
    on_disk = {
        str(p.relative_to(ASSETS))
        for folder in ("illustrations", "models")
        for p in (ASSETS / folder).iterdir()
    }
    assert on_disk == set(drawn), "run scripts/generate_illustrations.py"
    for name, text in drawn.items():
        old = (ASSETS / name).read_text(encoding="utf-8")
        if old == text:
            continue
        stale = f"{name} is out of date: run scripts/generate_illustrations.py"
        if name.endswith(".json"):
            a, b = json.loads(old), json.loads(text)
            for key in ("lo", "hi"):
                assert a[key] == pytest.approx(b[key], abs=0.02), stale
            for key in ("t", "e", "l", "v"):
                assert len(a[key]) == pytest.approx(len(b[key]), rel=0.005), stale
        else:
            (words, ink), (now, inked) = _gist(old), _gist(text)
            assert words == now, stale
            assert ink == pytest.approx(inked, rel=0.02, abs=40), stale


@pytest.mark.parametrize("slug", load())
def test_the_viewer_can_read_the_model(slug, drawn):
    d = json.loads(drawn[f"models/{slug}.json"])
    corners, faces = len(d["v"]) // 3, len(d["t"]) // 4
    assert len(d["v"]) % 3 == len(d["t"]) % 4 == len(d["e"]) % 5 == 0
    assert faces > 10
    assert all(0 <= i < corners for k in range(3) for i in d["t"][k::4])
    assert all(0 <= i < corners for k in (0, 1) for i in d["e"][k::5])
    assert all(0 <= i < faces for k in (2, 3) for i in d["e"][k::5])
    assert all(t >> 3 <= len(d["parts"]) for t in d["t"][3::4])
    assert set(d.get("turns", {})) <= set(d["parts"])


def test_drawings_take_the_page_colors(drawn):
    """No color outside the four that the stylesheet can change."""
    for name, text in drawn.items():
        if name.endswith(".svg"):
            body = text.split("</style>")[1]
            assert not re.search(r"#[0-9a-fA-F]{3,6}\b", body), name
