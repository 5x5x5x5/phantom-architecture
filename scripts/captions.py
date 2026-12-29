"""The words of the fly-throughs, read out of the flights themselves.

Each flight in ``docs/fly/js/`` lists its stops, with a title and a caption for
each. The figures in a caption are written ``{height}`` and filled in from
``facts.json``, here for the transcript on the building's page and in the player
for the flight, so the two say the same thing.
"""

from __future__ import annotations

import json
import re

from records import ROOT

FLY = ROOT / "docs" / "fly"
HOLE = re.compile(r"\{(\w+)\}")
_FLIGHT = re.compile(r'^  "?([\w-]+)"?: \{ file: "\./([\w.]+)", need: \[(.*?)\]', re.M)
_STOPS = re.compile(r"^export const stops = \[\n(.*?)\n\];", re.M | re.S)
_STOP = re.compile(r'^  \{ t: (\w+), title: (".*?"), text: (".*") \},$', re.M)


def flights() -> dict[str, tuple[str, list[str]]]:
    """Every flight: the module that makes it, and the data it needs."""
    main = (FLY / "js" / "main.js").read_text(encoding="utf-8")
    return {s: (file, re.findall(r'"([^"]+)"', need)) for s, file, need in _FLIGHT.findall(main)}


def stops(slug: str) -> list[dict]:
    """The stops of a flight as written, with the holes for figures still in them."""
    code = (FLY / "js" / flights()[slug][0]).read_text(encoding="utf-8")
    listed = _STOPS.search(code)[1]
    found = _STOP.findall(listed)
    if len(found) != len(listed.splitlines()):
        raise ValueError(f"{slug}: a stop is not on one line, or not in the usual order")
    at = lambda t: int(t) if t.isdigit() else int(re.search(rf"const {t} = (\d+)", code)[1])  # noqa: E731
    return [{"t": at(t), "title": json.loads(title), "text": json.loads(text)} for t, title, text in found]


def filled(slug: str) -> list[dict]:
    words = json.loads((FLY / "data" / "facts.json").read_text(encoding="utf-8"))[slug]["words"]
    return [{**s, "text": HOLE.sub(lambda m: words[m[1]], s["text"])} for s in stops(slug)]
