"""The Paul Mnisi · We Mvula identity, drawn from its specification (version 1.0, December 2026).

The Ripple monogram: a lowercase p inside the arches of an m, every stroke three
parallel lines. Geometry is in monogram units (1 line = 10; a stroke = three lines and
two gaps = 50). Spring line y=250, baseline y=620, descender y=790. The m arches are
centred at x=250 and x=750 (radius 250 to centreline); the p bowl is centred at
x=250 (radius 170). These are the numbers in the supplied artwork, not a redraw by eye.

Three cuts, chosen by size (spec, logo suite):
  full     three lines, for 160 px wide and above
  compact  two heavier lines, 64 to 159 px
  favicon  one heavy line, 16 to 63 px

The wordmark (PAUL MNISI / WE MVULA) is the supplied outline artwork, taken from the
specification and stored in brand/wordmark.json in the same units.
"""
from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).parent
WORDMARK = json.loads((HERE / "brand" / "wordmark.json").read_text(encoding="utf-8"))

GOLD = "#C6A15B"
INK = "#0E0D0B"
IVORY = "#F2EDE3"
CHARCOAL = "#232323"

# cut: (stroke width, p radii, m radii, end of the p's closing line, viewBox, knockout width)
# The right arch passes behind the left one: it is cut back one line width either side
# of the left arch's band (the artwork does this with a clip; here it is a mask).
CUTS = {
    "full": (10, (190, 170, 150), (270, 250, 230), 115, "-25 -25 1050 815", 70),
    "compact": (17, (182, 148), (267, 233), 128, "-25.5 -25.5 1051 815.5", 86),
    "favicon": (46, (151,), (250,), 168, "-23 -23 1046 813", 138),
}
_ids = iter(range(1, 10_000))


def _knockout(cut: str) -> tuple[str, str]:
    """A unique mask that hides the right arch where it runs under the left arch."""
    ko = CUTS[cut][5]
    mid = f"pmk{next(_ids)}"
    defs = (
        f'<mask id="{mid}" maskUnits="userSpaceOnUse" x="-200" y="-200" width="1500" height="1200">'
        f'<rect x="-200" y="-200" width="1500" height="1200" fill="#fff"/>'
        f'<path d="M0 640V250A250 250 0 0 1 500 250V640" fill="none" stroke="#000" stroke-width="{ko}"/></mask>'
    )
    return defs, f'mask="url(#{mid})"'


def lines(cut: str = "full") -> dict[str, list[str]]:
    """Path data per line, outermost line first, drawn in the order of the logo reveal:
    the outer legs of the m rise and arc towards each other; the p rises from below."""
    _, pr, mr, end, _, _ = CUTS[cut]
    m_left = [f"M{250 - r} 620V250A{r} {r} 0 0 1 {250 + r} 250V620" for r in mr]
    m_right = [f"M{750 + r} 620V250A{r} {r} 0 0 0 {750 - r} 250" for r in mr]
    p = [f"M{250 - r} 790V250A{r} {r} 0 1 1 250 {250 + r}H{end}" for r in pr]
    return {"ml": m_left, "mr": m_right, "p": p}


def mark(cut: str = "full", cls: str = "pm-mark", label: str | None = None, reveal: bool = False) -> str:
    """Inline SVG of the monogram in currentColor. With reveal=True each line carries
    pathLength=1 and a --i index so CSS can draw it (see .reveal in styles.css)."""
    sw, _, _, _, vb, _ = CUTS[cut]
    defs, mask = _knockout(cut)
    groups = []
    for group, ds in lines(cut).items():
        parts = []
        for i, d in enumerate(ds):
            extra = f' pathLength="1" class="ln {group}" style="--i:{i}"' if reveal else ""
            parts.append(f'<path d="{d}"{extra}/>')
        groups.append(f'<g {mask}>{"".join(parts)}</g>' if group == "mr" else "".join(parts))
    a11y = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return (
        f'<svg class="{cls}" viewBox="{vb}" {a11y} focusable="false" fill="none" stroke="currentColor" '
        f'stroke-width="{sw}" stroke-linecap="butt"><defs>{defs}</defs>{"".join(groups)}</svg>'
    )


def wordmark(cls: str = "pm-wordmark", label: str | None = None) -> str:
    """PAUL MNISI over WE MVULA, the supplied artwork from the primary lockup.
    The name takes currentColor; WE MVULA takes --we (Mvula Gold on dark grounds)."""
    w = WORDMARK["primary"]
    a11y = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return (
        f'<svg class="{cls}" viewBox="215 900 570 119" {a11y} focusable="false">'
        f'<path class="nm" fill="currentColor" d="{w["name"]}"/>'
        f'<path class="we" fill="{GOLD}" d="{w["we"]}"/></svg>'
    )


def lockup_inline(form: str = "horizontal", cls: str = "pm-lockup", label: str | None = None) -> str:
    """The supplied lockup for use in the page. Colours come from CSS:
    .mk (the mark, Mvula Gold), .nm (the name, Ivory), .we (WE MVULA, Mvula Gold)."""
    sw = CUTS["full"][0]
    w = WORDMARK[form]
    vb = "-25 -25 1050 1036" if form == "primary" else "-25 -25 2238 815"
    defs, mask = _knockout("full")
    ls = lines("full")
    under = "".join(f'<path d="{d}"/>' for d in ls["mr"])
    over = "".join(f'<path d="{d}"/>' for d in ls["ml"] + ls["p"])
    a11y = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
    return (
        f'<svg class="{cls}" viewBox="{vb}" {a11y} focusable="false"><defs>{defs}</defs>'
        f'<g class="mk" fill="none" stroke="{GOLD}" stroke-width="{sw}"><g {mask}>{under}</g>{over}</g>'
        f'<path class="nm" fill="{IVORY}" d="{w["name"]}"/><path class="we" fill="{GOLD}" d="{w["we"]}"/></svg>'
    )


def lockup(form: str = "primary", cut: str = "full", mark_color: str = GOLD, name_color: str = IVORY,
           we_color: str = GOLD, background: str | None = None, pad: int = 0) -> str:
    """A complete lockup exactly as supplied: the mark, the name and WE MVULA in their
    fixed positions. Used for the share image and footer."""
    sw = CUTS[cut][0]
    w = WORDMARK[form]
    if form == "primary":
        x0, y0, x1, y1 = -25, -25, 1025, 1011
    else:
        x0, y0, x1, y1 = -25, -25, 2213, 790
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
    defs, mask = _knockout(cut)
    ls = lines(cut)
    under = "".join(f'<path d="{d}"/>' for d in ls["mr"])
    over = "".join(f'<path d="{d}"/>' for d in ls["ml"] + ls["p"])
    bg = f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" fill="{background}"/>' if background else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0} {y0} {x1 - x0} {y1 - y0}"><defs>{defs}</defs>{bg}'
        f'<g fill="none" stroke="{mark_color}" stroke-width="{sw}"><g {mask}>{under}</g>{over}</g>'
        f'<path fill="{name_color}" d="{w["name"]}"/><path fill="{we_color}" d="{w["we"]}"/></svg>'
    )


def pattern_tile(color: str) -> str:
    """The arch pattern from the back cover: the m's arch in three lines, repeated on a
    500-unit grid, alternate rows offset by half an arch, 508 units apart."""
    radii = (270, 250, 230)
    w, h, step = 500, 1016, 508
    arches = []
    for row in range(-1, 3):
        y = 250 + row * step
        offset = 0 if row % 2 == 0 else 250
        for col in range(-1, 3):
            cx = 250 + col * w + offset
            for r in radii:
                arches.append(f"M{cx - r} {y + 370}V{y}A{r} {r} 0 0 1 {cx + r} {y}V{y + 370}")
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
        f'<path fill="none" stroke="{color}" stroke-width="10" d="{"".join(arches)}"/></svg>'
    )


def data_uri(svg: str) -> str:
    return "data:image/svg+xml," + quote(svg, safe=" /=:;,-.()")


if __name__ == "__main__":
    # make_assets.mjs reads the marks from here, so the icons use the same geometry as the page.
    print(json.dumps({
        "favicon": mark("favicon", "pm-mark"),
        "compact": mark("compact", "pm-mark"),
        "full": mark("full", "pm-mark"),
        "wordmark": wordmark("pm-wordmark"),
    }))
