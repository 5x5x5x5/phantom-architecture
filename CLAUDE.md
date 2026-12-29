# phantom-architecture — catalog of unbuilt buildings

MkDocs Material site deployed to GitHub Pages. A catalog of twenty-five
designs that were drawn, modeled, or otherwise imagined but never built
(or were partially built and then lost).

## Layout

    catalog/<slug>.toml                 The facts, one record per building:
                                        header, sizes, captions, sources
    docs/
      index.md                          Front matter / introduction
      line-up.md                        Every building at one scale
      new-york.md                       The four meant for or shown in New York,
                                        in one plan and one flight
      fly-throughs.md                   The flights, one for each building, and
                                        what in them is conjecture
      ideas.md                          Six project directions from the
                                        original design session — this
                                        catalog is #1
      about.md                          Method, sources, attribution
      visions-before-modernity/         Part I (3 entries)
      enlightenment/                    Part II (3 entries)
      industrial/                       Part III (3 entries)
      revolution/                       Part IV (2 entries)
      modernism/                        Part V (3 entries)
      power/                            Part VI (2 entries)
      utopias/                          Part VII (6 entries)
      late/                             Part VIII (3 entries)
      assets/illustrations/             SVGs, generated and committed
      assets/models/                    The same models as JSON, for the viewer
      assets/cards/                     Pictures for shared links, by cards.py
      javascripts/model.js              The turnable-model viewer (WebGL 2)
      stylesheets/archive.css           Custom CSS (paper/blueprint palette)
      fly/                              The fly-throughs: a page of its own, no
                                        build step
        js/main.js                      The player: menu, captions, controls
        js/<building>.js                One building each: scene, path, captions
                                        (FLIGHTS in main.js says which); skyline.js
                                        is the one with four of them in New York
        js/{air,stage,herd,water,city,clouds,build}.js   Shared engine
        js/kit.js                       People, trees, traffic, ground, walls, and
                                        flight(), which runs a list of shots
        js/{newyork,moscow}.js          Pieces of those cities, shared by flights
        data/facts.json                 Dimensions, written by the generator
        data/*.json                     The rest are city plans and stars, written
                                        by scripts/cities.py and scripts/stars.py
                                        (by hand, need network)
        posters/                        One still for each flight
        vendor/                         three.js r184, MIT
    scripts/generate_illustrations.py   Deterministic generator (entry point)
    scripts/records.py                  Reads catalog/
    scripts/captions.py                 Reads the captions out of the flights
    scripts/mkdocs_hook.py              Builds each page around its prose
    scripts/illustrations/              One module of models per part, plus
                                        solid.py (geometry), view.py (camera,
                                        hidden lines, shadows), sheet.py (the
                                        page and its labels), lineup.py,
                                        newyork.py (the plan of New York),
                                        refs.py (scale references), tours.py
                                        (facts for the fly-throughs)
    scripts/cities.py, stars.py         City plans and stars for the flights
    scripts/cards.py                    Preview pictures for shared links (by hand,
                                        needs Chrome)
    tests/                              Sizes, sources, prose, built site, flights

## Facts and drawings

- A figure is written once, in the building's record. Prose may repeat it;
  headers, tables and drawings take it from there.
- `[size]` holds dimensions a source gives. `[assumed]` holds ones worked out
  or guessed for the drawing. Never put a guess under `[size]`.
- Every entry has at least two sources.
- Models are in metres: x east, y north, z up.
- A fly-through takes its dimensions from `facts.json`, not from numbers typed
  into its module. A caption quotes one as `{height}`, and is printed on the
  building's page as well. Its captions, or `docs/fly-throughs.md`,
  say what is conjecture.
- After changing a record or a model, run the generator and commit what it
  writes. The tests fail if the files are out of date.

## Voice

- Scholarly but not dry. Each entry reads like a museum placard
  written by someone who has thought about the design for a long time.
- Historical accuracy in the main strokes; acknowledge interpretive
  sections as such.
- Each entry: 400-600 words, divided roughly into:
  - Metadata header (architect, year, site, height, status)
  - What it was
  - Why it failed
  - What it meant / what-if

## Commands

- `uv sync` — install mkdocs-material and pytest
- `uv run mkdocs serve` — live preview
- `uv run mkdocs build --strict` — static output in `site/`
- `uv run python scripts/generate_illustrations.py [slug …]` — (re)generate
  the SVGs and models
- `uv run --with pillow python scripts/cards.py` — remake the preview pictures of
  the entries whose drawing, poster or name has changed
- `uv run pytest` — tests, including a strict build
- `git push origin main` — triggers the tests, then the GitHub Actions deploy
