"""Which functions model and draw which building."""

from __future__ import annotations

from collections.abc import Callable

from records import Record

from .sheet import Sheet
from .solid import Model

MODELS: dict[str, Callable[[Record], Model]] = {}
SHEETS: dict[str, Callable[[Record, Model], list[Sheet]]] = {}


def model(slug: str) -> Callable:
    """Register the function that builds this building, in metres."""

    def keep(f: Callable) -> Callable:
        MODELS[slug] = f
        return f

    return keep


def sheets(slug: str) -> Callable:
    """Register the function that draws this building's sheets from its model."""

    def keep(f: Callable) -> Callable:
        SHEETS[slug] = f
        return f

    return keep
