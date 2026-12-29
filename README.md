# phantom-architecture

A catalog of unbuilt buildings — twenty-five designs, across five centuries, that never left the page. A project inspired by *Phantom Architecture* (Wilkinson, 2017).

**Site:** https://danielsiegle.com/phantom-architecture/

## Local development

```bash
uv sync
uv run mkdocs serve  # live reload at localhost:8000
uv run pytest        # about 15 seconds
```

## Deploy

Pushes to `main` trigger `.github/workflows/deploy.yml`, which runs the tests, then `mkdocs gh-deploy --force --strict`, and publishes to the `gh-pages` branch. Pull requests run the tests only.

## How an entry is put together

Each building has three parts, tied together by its slug:

- **The record**, `catalog/<slug>.toml`: architect, dates, site, dimensions, captions and sources. The page header, the navigation, the contents list, the size table and the drawing all read from it, so a figure is written down once. Dimensions the sources give go under `[size]`; ones worked out or guessed for the drawing go under `[assumed]`.
- **The prose**, `docs/<part>/<slug>.md`: the three sections, and nothing else. `scripts/mkdocs_hook.py` adds the title, header, drawings and sources when the site is built.
- **The model**, a function in `scripts/illustrations/<part>.py`: the building as solids and lines in metres, and the sheets drawn from it.

## Drawings

Every drawing is projected from a 3D model, with hidden lines removed and shadows cast from a stated sun. The same model is written out for the viewer on the entry page (`docs/javascripts/model.js`, WebGL 2, no libraries).

```bash
uv run python scripts/generate_illustrations.py          # everything
uv run python scripts/generate_illustrations.py tatlin   # one entry
```

Output goes to `docs/assets/illustrations/` and `docs/assets/models/`, and is committed. The generator uses the standard library only and is deterministic. It stops if a label overlaps another or runs off the sheet; `--draft` turns that into a warning.

## Fly-throughs

`docs/fly/` is a page of its own, copied into the site as it stands: ES modules, three.js in `vendor/`, no build step. Each of the 25 buildings is one module (`tatlin.js`, `newton.js`, `mile.js` and so on) on a small shared engine for the air, water, city and camera, with a kit of parts for people, trees, traffic and ground. The table at the top of `main.js` says which module belongs to which entry.

Dimensions are never typed into those modules. They come from `docs/fly/data/facts.json`, which the generator writes from the records and models. The city plans and the stars in the same folder are made by hand-run scripts that need the network:

```bash
uv run --with shapely python scripts/cities.py chicago   # or paris, moscow, …
python3 scripts/stars.py path/to/bsc5.dat.gz   # needs ephem
```

## Future directions

See `docs/ideas.md` for project directions that came out of the initial design session — the five nearby variants, and one blend. This catalog (direction #1) is the first of them.
