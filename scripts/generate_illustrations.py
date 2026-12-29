"""Draw every catalog entry from its three-dimensional model.

Each building is modelled once, in metres, in ``scripts/illustrations/`` (one
module per part of the catalog). The sheets are views of that model, and the
turnable model on the entry's page is the same geometry. The dimensions the
fly-throughs are built from are written out as well. Output is
deterministic: running this twice writes byte-identical files.

Run:
    uv run python scripts/generate_illustrations.py              everything
    uv run python scripts/generate_illustrations.py tatlin babel   just these
"""

from __future__ import annotations

import argparse
import logging
from concurrent.futures import ProcessPoolExecutor

from illustrations import build, tours


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("slugs", nargs="*", help="entries to draw (default: all)")
    args.add_argument(
        "--draft", action="store_true", help="only warn about misplaced annotations"
    )
    opts = args.parse_args()
    slugs = opts.slugs or build.everything()
    with ProcessPoolExecutor() as pool:
        for report in pool.map(build.build, slugs, [opts.draft] * len(slugs)):
            logging.info(report)
    tours.write()


if __name__ == "__main__":
    main()
