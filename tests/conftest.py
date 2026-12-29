"""Every entry is modelled and drawn once, in parallel, and the site built once."""

import math
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from illustrations import build  # noqa: E402
from illustrations.registry import MODELS  # noqa: E402
from records import ROOT, load  # noqa: E402


def _box(pts):
    """Least and greatest x, y and z, and then the reach from the upright."""
    r = max(math.hypot(p[0], p[1]) for p in pts)
    return (*((min(p[i] for p in pts), max(p[i] for p in pts)) for i in range(3)), (-r, r))


def _bounds(slug):
    """Extents of the model, taken over the different things a size can refer to."""
    m = MODELS[slug](load()[slug])
    solid = [p for g in m.faces for p in g.loops[0]]
    top = max(p[2] for p in solid)
    out = {
        "solid": _box(solid),
        "all": _box(list(m.points())),
        "upper half": _box([p for p in solid if p[2] > top / 2]),
    }
    for w in {g.w for g in m.lines}:
        out[f"{w} lines"] = _box([p for g in m.lines if g.w == w for p in g.pts])
    return out


@pytest.fixture(scope="session")
def pool():
    with ProcessPoolExecutor() as p:
        yield p


@pytest.fixture(scope="session")
def drawn(pool):
    """What the generator produces now: file name to text."""
    out = {}
    for files in pool.map(build.draw, build.everything()):
        out |= files
    return out


@pytest.fixture(scope="session")
def bounds(pool):
    slugs = list(load())
    return dict(zip(slugs, pool.map(_bounds, slugs)))


@pytest.fixture(scope="session")
def site(tmp_path_factory):
    out = tmp_path_factory.mktemp("site")
    done = subprocess.run(
        [sys.executable, "-m", "mkdocs", "build", "--strict", "--site-dir", str(out)],
        cwd=ROOT, capture_output=True, text=True,
    )  # fmt: skip
    assert done.returncode == 0, done.stderr
    return out
