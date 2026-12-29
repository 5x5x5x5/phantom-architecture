"""The drawing sheet: frame, dimensions, callouts, and the SVG file itself.

Annotations are tied to the model, not to the paper. A dimension is given two
points in metres and works out its own figure; a callout is given a point on
the building and refuses to draw if nothing is visible there. Colours are CSS
variables so that a page can set the sheet in its own palette.
"""

from __future__ import annotations

import logging
import math
from html import escape
from xml.etree import ElementTree

from records import Record

from .solid import Model, P2, V
from .view import Camera, View

log = logging.getLogger(__name__)

W, H = 720, 500

ADVANCE = 6.4  # width of one character of a note, in sheet units

# Weights, heaviest first: outline, member, edge, fine, hairline, context.
STYLE = """
svg.sheet{--ink:#1f1a14;--paper:#f4ecd8;--faint:#6e6352;--mark:#8b3a2e;color:var(--ink);background:var(--paper)}
.sheet path{fill:none;stroke:var(--ink);stroke-linejoin:round;stroke-linecap:round}
.sheet .o{stroke-width:1.25}.sheet .m{stroke-width:1.9}.sheet .e{stroke-width:.7}
.sheet .f{stroke-width:.42}.sheet .x{stroke-width:.28;opacity:.75}
.sheet .c{stroke:var(--faint);stroke-width:.55}.sheet .cf{stroke:var(--faint);stroke-width:.3}
.sheet .a{stroke:var(--mark);stroke-width:.6}.sheet .ax{stroke:var(--mark);stroke-width:.35;opacity:.45}.sheet .ad{stroke:var(--mark);stroke-width:.6;stroke-dasharray:4 3}
.sheet .h{stroke-width:.36;opacity:.72}.sheet .s{stroke-width:.32;opacity:.42}
.sheet .cut{fill:var(--mark);stroke:var(--mark);stroke-width:.5;fill-rule:evenodd}
.sheet .solid{fill:var(--ink);stroke:none}
.sheet .g{stroke:var(--faint);stroke-width:.5}.sheet .fr{stroke-width:.6;opacity:.6}
.sheet text{font-family:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;font-size:10px;letter-spacing:.4px;text-transform:uppercase;fill:var(--faint);stroke:var(--paper);stroke-width:3px;paint-order:stroke;stroke-linejoin:round}
.sheet .t{font-size:12px;letter-spacing:1.6px;fill:var(--ink)}
.sheet .k{display:none}.sheet .k circle{fill:var(--paper);stroke:var(--mark);stroke-width:1.2}
.sheet .k text{font-size:19px;letter-spacing:0;fill:var(--mark);stroke:none}
@media(max-width:560px){.sheet .k{display:inline}.sheet .n>text,.sheet .t{display:none}.sheet .d text{font-size:19px}.sheet .o{stroke-width:1.9}.sheet .m{stroke-width:2.6}.sheet .e{stroke-width:1.1}.sheet .f{stroke-width:.7}.sheet .h{stroke-width:.6}}
"""


def n(v: float) -> str:
    """Format a coordinate compactly."""
    out = f"{v:.1f}".removesuffix(".0")
    return "0" if out == "-0" else out


def draw(runs: list[list[P2]], close: bool = False) -> str:
    """SVG path data for many polylines, in short relative steps."""
    out = []
    for run in runs:
        x, y = round(run[0][0], 1), round(run[0][1], 1)
        out.append(f"M{n(x)} {n(y)}l")
        parts = []
        for px, py in run[1:]:
            qx, qy = round(px, 1), round(py, 1)
            if (qx, qy) != (x, y):
                parts.append(f"{n(qx - x)} {n(qy - y)}")
            x, y = qx, qy
        if not parts:
            out.pop()
            continue
        out.append(" ".join(parts) + ("z" if close else ""))
    return "".join(out).replace(" -", "-")


class Sheet:
    def __init__(
        self,
        rec: Record,
        kind: str,
        scale: str = "",
        slug: str = "",
        title: str = "",
        h: int = H,
        w: int = W,
        frame: bool = True,
    ) -> None:
        self.rec, self.kind, self.scale = rec, kind, scale
        self.slug = slug or rec.slug
        self.title = title or f"{rec.short} — {rec.by}, {rec.year}"
        self.w, self.h, self.frame = w, h, frame
        self.body: list[str] = []
        self.marks: list[str] = []
        self.boxes: list[tuple[float, float, float, float, str]] = []
        self.keys: list[str] = []
        self.faults: list[str] = []

    # --- drawing ------------------------------------------------------------

    def view(self, model: Model, cam: Camera, **kw) -> View:
        v = View(model, cam, **kw)
        order = ["s", "cf", "c", "x", "h", "f", "e", "ax", "ad", "a", "m", "o"]
        for name in [*order, *(k for k in v.strokes if k not in order)]:
            if name in v.strokes:
                self.path(name, v.strokes[name])
        for loops in v.cuts:
            self.path("cut", loops, close=True)
        for x, y, tall in v.people:
            self.person(x, y, tall)
        return v

    def person(self, x: float, y: float, h: float) -> None:
        """A standing figure ``h`` sheet units tall."""
        if h < 2.2:  # too small for limbs: a stroke reads better
            self.body.append(
                f'<path class="o" d="M{n(x)} {n(y)}v{n(-max(h, 0.6))}"/>'
            )
            return
        body = [
            (-0.13, 0.80), (0.13, 0.80), (0.09, 0.42), (0.10, 0), (0.02, 0),
            (0, 0.38), (-0.02, 0), (-0.10, 0), (-0.09, 0.42),
        ]  # fmt: skip
        d = "L".join(f"{x + u * h:.2f} {y - v * h:.2f}" for u, v in body)
        self.body.append(
            f'<path class="solid" d="M{d}z"/><circle cx="{x:.2f}" '
            f'cy="{y - 0.91 * h:.2f}" r="{h * 0.09:.2f}" fill="var(--ink)"/>'
        )

    def path(self, cls: str, runs: list[list[P2]], close: bool = False) -> None:
        d = draw(runs, close)
        if d:
            self.body.append(f'<path class="{cls}" d="{d}"/>')

    def ground(self, y: float, x0: float = 36.0, x1: float = W - 36.0) -> None:
        """A ground line with earth ticks beneath it, for elevations."""
        self.path("e", [[(x0, y), (x1, y)]])
        ticks = [[(x, y), (x - 7, y + 5.5)] for x in range(int(x0) + 12, int(x1), 13)]
        self.path("f", ticks)

    # --- annotation ---------------------------------------------------------

    def dim(
        self,
        view: View,
        p: V,
        q: V,
        off: P2,
        size: str = "",
        form: str = "{:,.0f} m",
        side: float = 1.0,
    ) -> None:
        """Dimension the distance p to q, drawn ``off`` away on the sheet.

        ``size`` names the figure in the building's record that the distance
        has to match.
        """
        metres = math.dist(p, q)
        if size:
            want = {**self.rec.assumed, **self.rec.size}[size]
            if abs(metres - want) > 0.005 * want:
                self.faults.append(f"{size} is {want} m on record, {metres:.1f} m drawn")
            metres = want
        a, b = view.at(p), view.at(q)
        a1 = (a[0] + off[0], a[1] + off[1])
        b1 = (b[0] + off[0], b[1] + off[1])
        ang = math.atan2(b1[1] - a1[1], b1[0] - a1[0])
        tx, ty = 3.2 * math.cos(ang + math.pi / 4), 3.2 * math.sin(ang + math.pi / 4)
        runs = [[a1, b1]]
        runs += [[(x - tx, y - ty), (x + tx, y + ty)] for x, y in (a1, b1)]
        for u, u1 in ((a, a1), (b, b1)):
            k = math.dist(u, u1)
            if k > 7:
                f = 4 / k
                runs.append(
                    [
                        (u[0] + (u1[0] - u[0]) * f, u[1] + (u1[1] - u[1]) * f),
                        (u1[0] + (u1[0] - u[0]) * f, u1[1] + (u1[1] - u[1]) * f),
                    ]
                )
        self.marks.append(f'<path class="g" d="{draw(runs)}"/>')
        text = form.format(metres)
        deg = math.degrees(ang)
        if deg > 90.01 or deg <= -90.01:
            deg -= math.copysign(180, deg)
        if abs(abs(deg) - 90) < 0.02:
            deg = -90.0
        mx, my = (a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2
        r = math.radians(deg)
        lift = -5.0 if side > 0 else 11.0
        x, y = mx - lift * math.sin(r), my + lift * math.cos(r)
        turn = f' transform="rotate({n(deg)} {n(x)} {n(y)})"' if abs(deg) > 0.05 else ""
        self.marks.append(
            f'<g class="d"><text x="{n(x)}" y="{n(y)}" text-anchor="middle"{turn}>'
            f"{escape(text)}</text></g>"
        )
        half = len(text) * ADVANCE / 2
        ex = abs(half * math.cos(r)) + abs(5 * math.sin(r))
        ey = abs(half * math.sin(r)) + abs(5 * math.cos(r))
        self._claim(x - ex, y - ey - 2, x + ex, y + ey - 2, text)

    def note(
        self,
        view: View | None,
        text: str,
        x: float,
        y: float,
        to: V | None = None,
        anchor: str = "start",
    ) -> None:
        """A label, with a leader to a visible point of the model if given."""
        lines = text.split("\n")
        wide = max(len(s) for s in lines) * ADVANCE
        lo = {"start": x, "end": x - wide, "middle": x - wide / 2}[anchor]
        hi = lo + wide
        top, bottom = y - 8, y + 12 * (len(lines) - 1) + 2
        self._claim(lo, top, hi, bottom, text)
        out = ""
        if to is not None:
            if not view.shows(to):
                self.faults.append(f"callout {text!r} does not hit the model")
            px, py = view.at(to)
            mid = (top + bottom) / 2
            if lo - 2 <= px <= hi + 2:
                sx, sy = min(max(px, lo + 6), hi - 6), bottom + 2 if py > y else top - 2
            else:
                sx, sy = (hi + 4, mid) if px > hi else (lo - 4, mid)
            out += f'<path class="g" d="{draw([[(sx, sy), (px, py)]])}"/>'
            out += f'<circle cx="{n(px)}" cy="{n(py)}" r="1.6" fill="var(--mark)"/>'
        self.keys.append(" ".join(lines))
        spans = "".join(
            f'<tspan x="{n(x)}"' + (' dy="12"' if i else "") + f">{escape(s)}</tspan>"
            for i, s in enumerate(lines)
        )
        # The number stands in for the words on a narrow screen.
        kx = {"start": lo + 12, "end": hi - 12, "middle": x}[anchor]
        ky = (top + bottom) / 2
        out += (
            f'<text x="{n(x)}" y="{n(y)}" text-anchor="{anchor}">{spans}</text>'
            f'<g class="k"><circle cx="{n(kx)}" cy="{n(ky)}" r="14"/>'
            f'<text x="{n(kx)}" y="{n(ky + 6.5)}" text-anchor="middle">'
            f"{len(self.keys)}</text></g>"
        )
        self.marks.append(f'<g class="n">{out}</g>')

    def _claim(self, x0: float, y0: float, x1: float, y1: float, text: str) -> None:
        """Reserve space for some words, refusing overruns and any too close to others."""
        edge, top, foot = (20, 56, 38) if self.frame else (0, 0, 0)
        if x0 < edge or x1 > self.w - edge or y0 < top or y1 > self.h - foot:
            self.faults.append(f"{text!r} runs off the sheet")
        for a0, b0, a1, b1, other in self.boxes:
            if x0 < a1 + 4 and x1 + 4 > a0 and y0 < b1 and y1 > b0:
                self.faults.append(f"{text!r} overlaps {other!r}")
        self.boxes.append((x0, y0, x1, y1, text))

    # --- output -------------------------------------------------------------

    def svg(self) -> str:
        w, h = self.w, self.h
        out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" class="sheet" '
            f'viewBox="0 0 {w} {h}" role="img" aria-label="{escape(self.title)}, '
            f'{escape(self.kind)}">',
            f"<style>{''.join(STYLE.split(chr(10)))}</style>",
        ]
        out += self.body
        out += self.marks
        if self.frame:
            out.append(
                f'<path class="fr" d="M18 18h{w - 36}v{h - 36}h{36 - w}z"/>'
                f'<path class="g" d="M36 54h{w - 72}"/>'
                f'<text class="t" x="36" y="44">{escape(self.title)}</text>'
                f'<text class="t" x="{w - 36}" y="{h - 27}" text-anchor="end" '
                f'style="font-size:10px">{escape(self.kind)}</text>'
            )
            if self.scale:
                out.append(
                    f'<text class="t" x="36" y="{h - 27}" style="font-size:10px">'
                    f"{escape(self.scale)}</text>"
                )
        out.append("</svg>\n")
        return "\n".join(out)

    def finished(self, draft: bool = False) -> str:
        """The file's text, once every annotation has been found to be right."""
        if self.faults and not draft:
            raise ValueError(f"{self.slug}: " + "; ".join(self.faults))
        for fault in self.faults:
            log.warning("%s: %s", self.slug, fault)
        text = self.svg()
        ElementTree.fromstring(text)  # refuse malformed SVG
        return text
