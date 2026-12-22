"""Paul Mnisi's corporate identity (C.I. board, December 2026), redrawn as vector artwork.

    badge       the primary logo: PAUL MNISI on black cloth, a stitched line above and below,
                a beaded kente band along the top and the bottom
    signature   the handwritten name with its brush underline and three rays
    monogram    PM: the P in cloth, the M in orange beads with its yellow leg, a row of dots
                and the four-colour bar
    round       the round badge, PAUL over MNISI
    strip       the kente bead strip          \\
    band        the embroidered zigzag band    > repeating tiles for borders
    border      the band turned on its side   /

The straight letters are drawn from measurements of the board, in the board's own proportions;
the signature is traced from it (brand/signature.json). Everything the page shows more than once
is a <symbol> in one hidden sprite at the top of the body, drawn wherever it is needed with <use>.

Two cuts of the badge and the monogram, chosen by size: with beads from about 180 px wide, and
in flat colour below that, where beads would turn to noise.
"""
from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).parent
SIGNATURE = json.loads((HERE / "brand" / "signature.json").read_text(encoding="utf-8"))

ORANGE = "#E75B22"
YELLOW = "#E9A832"
BLACK = "#171512"
CREAM = "#F5EBDD"
GREEN = "#174A38"
RED = "#B52B2A"

# Each beaded colour: the shade between the beads, the bead, and the light on it. On the board the
# beads read a little brighter than the flat palette, green most of all, so the light is generous.
BEADS = {
    "o": ("#7E2A08", "#EA5E22", "#FF9A5C"),
    "y": ("#8A5408", "#EDAD34", "#FFD884"),
    "r": ("#4F0C0F", "#B92C2B", "#E8716A"),
    "g": ("#07231A", "#1F6048", "#5B9C82"),
}
FLAT = {"o": ORANGE, "y": YELLOW, "r": RED, "g": GREEN}

# The badge's kente band: colour and width of each block, in beads (81 across), left to right.
BLOCKS = (("o", 10), ("y", 9), ("r", 10), ("y", 14), ("o", 12), ("g", 11), ("y", 7), ("o", 8))

# PAUL MNISI in the badge: capitals 169 units high, baseline 422, as measured on the board.
LETTERS = {
    "P": "M104.5 253H183.2A60 60 0 0 1 183.2 373H146V422H104.5ZM146 291V336.5H178A22.75 22.75 0 0 0 178 291Z",
    "A": "M302.6 253H342.5L413.2 422H367.7L354.6 390H289.8L276.5 422H231.3ZM322 304.5L301.4 355H342.6Z",
    "U": "M419.4 253H462.6V356A31.7 31.7 0 0 0 526 356V253H568.2V351.6A74.4 74.4 0 0 1 419.4 351.6Z",
    "L": "M595.8 253H638.6V383.2H710V422H595.8Z",
    "M": "M777.8 253H817L870.7 330.8L921 253H962.7V422H921V324.8L871 400.5L818.8 325.3V422H777.8Z",
    "N": "M991 253H1028.2L1097.3 348.3V253H1138.4V422H1102L1032.5 326.2V422H991Z",
    "I": "M1165.5 253H1208.1V422H1165.5Z",
    "S": "M1227.5 394C1243 414 1266 425.6 1292 425.6C1331 425.6 1356.5 405 1356.5 371.5C1356.5 338 1334 328 1304 319.6"
         "C1282 313.5 1274.4 309.5 1274.4 299.5C1274.4 291 1282 286.2 1294 286.2C1307 286.2 1319 291.5 1330.5 302L1353 277"
         "C1338 262 1318 250 1294 250C1258 250 1232.8 270.5 1232.8 302.5C1232.8 336 1255 346 1285 354"
         "C1306 359.8 1315.5 364 1315.5 373.5C1315.5 383.5 1306 389.6 1291 389.6C1275 389.6 1261.5 382 1250.5 369Z",
    "I2": "M1377.7 253H1419.2V422H1377.7Z",
}
PAUL = "".join(LETTERS[c] for c in "PAUL")
MNISI = "".join(LETTERS[c] for c in ("M", "N", "I", "S", "I2"))

# The monogram. The gap round the P's bowl is one circle (radius 210 on the bowl's centre), and it
# cuts both the top corner of the M and the top of its yellow leg, exactly as on the board.
MONO_P = "M50 47H302A176.5 176.5 0 0 1 302 400H177V571H50ZM177 155V297H291A71 71 0 0 0 291 155Z"
MONO_M = "M469 47H497L683 279L868 47H969V571H842V274L683 474L508.5 259A210 210 0 0 0 469 96.5Z"
MONO_LEG = "M374 420.6A210 210 0 0 0 497 302V571H374Z"

# The path of the pen, stroke by stroke in the order the name is written: the reveal uncovers the
# signature along it. Drawn over a 1404-wide enlargement, so scaled to the signature's own frame.
PEN = (
    ("M288 128C262 190 180 330 125 440C92 505 68 560 62 625", .8),
    ("M8 290C30 235 90 190 180 148C270 108 370 95 420 115C480 140 450 215 380 265C300 325 200 355 105 388", 1.3),
    ("M398 330C350 315 300 360 272 412C255 455 300 455 345 395C372 360 380 335 392 322C370 380 360 415 385 418C410 415 430 385 470 300", .9),
    ("M470 300C445 350 430 390 450 405C480 395 510 345 542 298C525 340 505 380 530 390C550 385 575 365 595 345", .7),
    ("M595 345C660 270 720 195 706 150C680 145 625 240 600 310C570 385 575 435 620 430C650 420 665 400 678 380", .8),
    ("M843 100C790 190 725 360 704 470", .5),
    ("M843 100C850 150 815 290 824 352C850 340 890 240 950 175C985 140 1010 115 1036 88", .8),
    ("M1036 88C1005 160 905 330 922 465", .5),
    ("M1012 280C1000 310 985 360 972 408C1000 350 1040 290 1075 296C1090 310 1050 370 1080 368C1110 355 1130 330 1152 275", .8),
    ("M1152 275C1130 325 1118 365 1140 366C1165 360 1190 335 1215 312", .4),
    ("M1270 285C1275 255 1230 245 1212 290C1205 330 1250 330 1243 360C1235 410 1190 435 1182 410C1180 385 1220 350 1300 305", .9),
    ("M1326 270C1300 330 1295 365 1318 365C1345 360 1370 330 1402 298", .5),
    ("M1172 220L1166 268", .15),
    ("M1350 205L1340 256", .15),
)
PEN_SCALE = 1044 / 1404


def _n(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def _bead_defs(pre: str, w: float, h: float, x: float = 0, y: float = 0, keys: str = "oyrg") -> str:
    """A tile per colour, each one bead: the shade behind, the bead, and a glint on its shoulder."""
    out = []
    for k in keys:
        dark, bead, light = BEADS[k]
        out.append(
            f'<pattern id="{pre}{k}" patternUnits="userSpaceOnUse" x="{_n(x)}" y="{_n(y)}" width="{_n(w)}" height="{_n(h)}">'
            f'<path fill="{dark}" d="M0 0H{_n(w)}V{_n(h)}H0Z"/>'
            f'<rect x="{_n(w * .04)}" y="{_n(h * .07)}" width="{_n(w * .92)}" height="{_n(h * .86)}" rx="{_n(min(w, h) * .4)}" fill="{bead}"/>'
            f'<ellipse cx="{_n(w * .42)}" cy="{_n(h * .33)}" rx="{_n(w * .24)}" ry="{_n(h * .13)}" fill="{light}" opacity=".75"/></pattern>'
        )
    return "".join(out)


def _blocks(x: float, y: float, bead_w: float, h: float, fill) -> str:
    out = []
    for key, n in BLOCKS:
        out.append(f'<path fill="{fill(key)}" d="M{_n(x)} {_n(y)}h{_n(n * bead_w)}v{_n(h)}h-{_n(n * bead_w)}z"/>')
        x += n * bead_w
    return "".join(out)


def _stitches(x0: float, x1: float, y: float, dash: float, n: int, w: float) -> str:
    """n cream stitches with rounded ends, evenly spaced from x0 to x1."""
    step = (x1 - x0 - dash) / (n - 1)
    d = "".join(f"M{_n(x0 + w / 2 + i * step)} {_n(y)}h{_n(dash - w)}" for i in range(n))
    return f'<path fill="none" stroke="{CREAM}" stroke-width="{_n(w)}" stroke-linecap="round" d="{d}"/>'


# --------------------------------------------------------------------------------------------- symbols
# Each returns (viewBox, definitions, drawing). Colours are fixed, except the P of the monogram and
# the signature's name, which take the colour of the text around them: black on cream, cream on black.

BADGE_BOX = "14 13 1484 629"
BW, BH = 1454 / 81, 137 / 7


def _badge_shell() -> str:
    return f'<rect x="16" y="15" width="1480" height="625" rx="58" fill="{BLACK}"/>'


def _badge_edge() -> str:
    # On the board the badge sits on cream and its black cloth is its edge. On a black page the edge needs a thread.
    return f'<rect class="edge" x="18" y="17" width="1476" height="621" rx="56" fill="none" stroke="{CREAM}" stroke-opacity=".3" stroke-width="4"/>'


def badge() -> tuple[str, str, str]:
    defs = _bead_defs("bb", BW, BH, 28, 28) + '<clipPath id="bbc"><rect x="28" y="27" width="1456" height="602" rx="46"/></clipPath>' \
        + '<pattern id="bbw" patternUnits="userSpaceOnUse" width="14" height="14"><path fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="3" stroke-linecap="round" d="M2 3l4 3M9 10l4 3"/></pattern>'
    fill = lambda k: f"url(#bb{k})"
    art = (
        _badge_shell() + '<rect x="16" y="15" width="1480" height="625" rx="58" fill="url(#bbw)"/>'
        f'<g clip-path="url(#bbc)">{_blocks(28, 28, BW, 137, fill)}{_blocks(28, 28 + 3 * BH * 8.093, BW, 126, fill)}</g>'
        + _stitches(42, 1470, 199, 42, 23, 17) + _stitches(42, 1470, 473, 42, 23, 17)
        + f'<path fill="{CREAM}" fill-rule="evenodd" d="{PAUL}{MNISI}"/>' + _badge_edge()
    )
    return BADGE_BOX, defs, art


def badge_small() -> tuple[str, str, str]:
    """The same badge at the same proportions with flat blocks and fewer, bolder stitches: for the bar."""
    defs = '<clipPath id="bsc"><rect x="28" y="27" width="1456" height="602" rx="46"/></clipPath>'
    fill = lambda k: BEADS[k][1]
    art = (
        _badge_shell() + f'<g clip-path="url(#bsc)">{_blocks(28, 28, BW, 137, fill)}{_blocks(28, 503, BW, 126, fill)}</g>'
        + _stitches(42, 1470, 203, 62, 15, 24) + _stitches(42, 1470, 469, 62, 15, 24)
        + f'<path fill="{CREAM}" fill-rule="evenodd" d="{PAUL}{MNISI}"/>' + _badge_edge()
    )
    return BADGE_BOX, defs, art


def _mono_foot() -> str:
    dots = "".join(f'<circle cx="{_n(68 + i * 80.36)}" cy="647" r="18"/>' for i in range(12))
    bars = "".join(f'<path fill="{c}" d="M{x} 718h211v59h-211z"/>' for c, x in ((GREEN, 50), (YELLOW, 286), (RED, 521), (GREEN, 758)))
    return f'<g fill="{ORANGE}">{dots}</g>{bars}'


def monogram() -> tuple[str, str, str]:
    defs = _bead_defs("mb", 19, 19, 50, 47, "oy") + (
        '<pattern id="mbw" patternUnits="userSpaceOnUse" x="50" y="47" width="12.7" height="12.7">'
        '<path fill="none" stroke="#7a6a55" stroke-opacity=".38" stroke-width="1.6" d="M0 6.35H12.7M6.35 0V12.7"/></pattern>'
    )
    art = (
        f'<path fill="currentColor" fill-rule="evenodd" d="{MONO_P}"/><path fill="url(#mbw)" fill-rule="evenodd" d="{MONO_P}"/>'
        f'<path fill="url(#mbo)" d="{MONO_M}"/><path fill="url(#mby)" d="{MONO_LEG}"/>' + _mono_foot()
    )
    return "46 43 927 738", defs, art


def monogram_small() -> tuple[str, str, str]:
    """The letters alone in flat colour: for the icons and small tiles."""
    art = f'<path fill="currentColor" fill-rule="evenodd" d="{MONO_P}"/><path fill="{ORANGE}" d="{MONO_M}"/><path fill="{YELLOW}" d="{MONO_LEG}"/>'
    return "46 43 927 532", "", art


def monogram_flat() -> tuple[str, str, str]:
    """The whole monogram, dots and bar included, in flat colour: for tiles too small to show beads."""
    return "46 43 927 738", "", monogram_small()[2] + _mono_foot()


def round_badge() -> tuple[str, str, str]:
    """PAUL over MNISI in a circle: the board's round application."""
    w, h = 16.4, 18.6
    defs = _bead_defs("rb", w, h, 86, 0) + '<clipPath id="rbc"><circle cx="459" cy="462" r="441"/></clipPath>'
    cols = (("o", 9), ("y", 11), ("r", 10), ("g", 9), ("y", 11))  # from the left edge to the right, in beads
    out, x = [], 86 - 5 * w
    cols = (("o", 14),) + cols[1:]
    for k, n in cols:
        out.append(f'<path fill="url(#rb{k})" d="M{_n(x)} 18.6h{_n(n * w)}v167.4h-{_n(n * w)}zM{_n(x)} 688.2h{_n(n * w)}v223.2h-{_n(n * w)}z"/>')
        x += n * w
    # Both words sit on the board's own lines: capitals 281 to 420, then 446 to 592.
    paul = f'<path transform="translate(125.6 72.9) scale(.847 .8225)" d="{PAUL}"/>'
    mnisi = f'<path transform="translate(-520 227.4) scale(.9 .864)" d="{MNISI}"/>'
    art = (
        f'<circle cx="459" cy="462" r="445" fill="{BLACK}"/><g clip-path="url(#rbc)">{"".join(out)}</g>'
        + _stitches(113, 813, 226, 42, 12, 18) + _stitches(111, 822, 651, 42, 12, 18)
        + f'<g fill="{CREAM}" fill-rule="evenodd">{paul}{mnisi}</g>'
        + f'<circle class="edge" cx="459" cy="462" r="443" fill="none" stroke="{CREAM}" stroke-opacity=".3" stroke-width="4"/>'
    )
    return "12 15 894 894", defs, art


def signature_art() -> tuple[str, str, str]:
    w, h = SIGNATURE["size"]
    art = f'<path fill="currentColor" fill-rule="evenodd" d="{SIGNATURE["name"]}"/><g fill="{ORANGE}"><path d="{SIGNATURE["underline"]}"/>' \
        + "".join(f'<path d="{d}"/>' for d in SIGNATURE["rays"]) + "</g>"
    return f"0 0 {w} {h}", "", art


SYMBOLS = {
    "badge": badge, "badge-s": badge_small, "mono": monogram, "mono-m": monogram_flat,
    "mono-s": monogram_small, "round": round_badge,
}


def sprite() -> str:
    """Every mark once, hidden at the top of the body. The signature's outlines are plain paths here, so
    the cover can uncover them stroke by stroke and every other place can draw them whole."""
    defs, syms = [], []
    for name, fn in SYMBOLS.items():
        vb, d, art = fn()
        defs.append(d)
        syms.append(f'<symbol id="ci-{name}" viewBox="{vb}">{art}</symbol>')
    defs.append(f'<path id="sg-name" fill-rule="evenodd" d="{SIGNATURE["name"]}"/><path id="sg-line" d="{SIGNATURE["underline"]}"/>')
    return f'<svg class="ci-sprite" width="0" height="0" aria-hidden="true" focusable="false"><defs>{"".join(defs)}</defs>{"".join(syms)}</svg>'


def _a11y(label: str | None) -> str:
    return f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'


def use(name: str, cls: str, label: str | None = None) -> str:
    """One of the marks, drawn from the sprite."""
    w, h = SYMBOLS[name]()[0].split()[2:]
    return f'<svg class="{cls}" viewBox="0 0 {w} {h}" {_a11y(label)} focusable="false"><use href="#ci-{name}"/></svg>'


def signature(cls: str = "pm-sign", label: str | None = None, reveal: bool = False) -> str:
    """The signature: the name in the colour of the text around it, the underline and rays in orange.
    With reveal=True it is written in: a mask follows the pen, stroke by stroke, then the underline is
    drawn and the rays go up (see .reveal in styles.css). The last thing in the mask is a plain sheet
    that clears it, so the finished signature is always whole, and without scripts it is never masked."""
    w, h = SIGNATURE["size"]
    rays = "".join(f'<path class="ray" style="--i:{i}" d="{d}"/>' for i, d in enumerate(SIGNATURE["rays"]))
    name, line = '<use href="#sg-name"/>', '<use href="#sg-line"/>'
    defs = ""
    if reveal:
        total, t, strokes = sum(u for _, u in PEN), 0.0, []
        for d, u in PEN:
            strokes.append(f'<path class="ln" pathLength="1" style="--t:{t / total:.3f};--u:{u / total:.3f}" d="{d}"/>')
            t += u
        defs = (
            f'<defs><mask id="sgm" maskUnits="userSpaceOnUse" x="0" y="0" width="{w}" height="{h}">'
            f'<g transform="scale({PEN_SCALE:.4f})" fill="none" stroke="#fff" stroke-width="50" stroke-linejoin="round">{"".join(strokes)}</g>'
            f'<path class="sheet" fill="#fff" d="M0 0H{w}V{h}H0Z"/></mask>'
            f'<mask id="sgu" maskUnits="userSpaceOnUse" x="0" y="0" width="{w}" height="{h}">'
            f'<path class="ln ul" pathLength="1" fill="none" stroke="#fff" stroke-width="60" d="M108 480C260 420 480 385 700 370C850 360 930 365 1000 390"/>'
            f'<path class="sheet" fill="#fff" d="M0 0H{w}V{h}H0Z"/></mask></defs>'
        )
        name, line = f'<g mask="url(#sgm)">{name}</g>', f'<g mask="url(#sgu)">{line}</g>'
    return (
        f'<svg class="{cls}" viewBox="0 0 {w} {h}" {_a11y(label)} focusable="false">{defs}'
        f'<g class="nm" fill="currentColor">{name}</g><g class="ac" fill="{ORANGE}">{line}{rays}</g></svg>'
    )


# --------------------------------------------------------------------------------------------- patterns

def _svg(w: float, h: float, body: str, box: str | None = None) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box or f"0 0 {_n(w)} {_n(h)}"}" width="{_n(w)}" height="{_n(h)}">{body}</svg>'


def strip(rows: int = 3) -> str:
    """The kente bead strip: one run of the badge's blocks, 81 beads long, any number of rows deep."""
    b = 6
    return _svg(81 * b, rows * b, f'<defs>{_bead_defs("s", b, b)}</defs>' + _blocks(0, 0, b, rows * b, lambda k: f"url(#s{k})"))


def _satin(d: str, color: str, w: float) -> str:
    """A band of satin stitch: the colour, with the fine shadow between its threads running across it."""
    return (
        f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{_n(w)}" stroke-linejoin="miter"/>'
        f'<path d="{d}" fill="none" stroke="{BLACK}" stroke-opacity=".34" stroke-width="{_n(w)}" stroke-dasharray="1.2 5" stroke-linejoin="miter"/>'
    )


def _zig(x0: int, x1: int, half: float, y_hi: float, y_lo: float, flip: bool = False) -> str:
    pts, x, up = [], x0, True
    while x <= x1:
        y = y_hi if up else y_lo
        pts.append((x, 418 - y if flip else y))
        x += half
        up = not up
    return "M" + "L".join(f"{_n(px)} {_n(py)}" for px, py in pts)


def band() -> str:
    """The embroidered band: orange and yellow zigzags at both edges, a row of diamonds between, each
    ringed with cream stitches that cross where two diamonds meet. The tile holds two diamonds, one
    with a red heart and one with an orange one, and joins itself left to right."""
    W, H, out = 560, 418, [f'<path fill="{BLACK}" d="M0 0H560V418H0Z"/>']
    for flip in (False, True):
        out.append(_satin(_zig(-140, 700, 70, 8, 64, flip), ORANGE, 27))
        out.append(_satin(_zig(-140, 700, 70, 47, 103, flip), YELLOW, 27))
    dashes = []
    for i, heart in enumerate((RED, ORANGE)):
        cx, cy = 140 + i * 280, H / 2
        dia = lambda a, b: f"M{_n(cx - a)} {_n(cy)}L{_n(cx)} {_n(cy - b)}L{_n(cx + a)} {_n(cy)}L{_n(cx)} {_n(cy + b)}Z"
        out.append(f'<path fill="{heart}" d="{dia(52, 42)}"/>' + _satin(dia(34, 27), heart, 14) + _satin(dia(12, 9.5), YELLOW if heart == ORANGE else heart, 7))
        out.append(_satin(dia(72, 58), YELLOW, 30))
        for sx in (-1, 1):
            for sy in (-1, 1):
                for a, b in ((.14, .3), (.42, .58), (.7, .86)):  # three stitches from the side towards the point
                    p = lambda t: f"{_n(cx + sx * 140 * (1 - t))} {_n(cy + sy * 112 * t)}"
                    dashes.append(f"M{p(a)}L{p(b)}")
        dashes += [f"M{_n(cx)} {_n(cy - 110)}v-1", f"M{_n(cx)} {_n(cy + 110)}v1"]
    for x in (0, 280, 560):
        dashes += [f"M{x - 7} {_n(H / 2 - 6)}l14 12", f"M{x - 7} {_n(H / 2 + 6)}l14 -12"]
    out.append(f'<path fill="none" stroke="{CREAM}" stroke-width="13" stroke-linecap="round" d="{"".join(dashes)}"/>')
    return _svg(W, H, "".join(out))


def border() -> str:
    """The upright border from the Live Performance banner: a red cord, a cream one, a line of stitches
    and a double zigzag. The tile joins itself top to bottom."""
    W, H = 320, 190
    zig = lambda dx: "M" + "L".join(f"{_n((232 if i % 2 else 146) + dx)} {_n(-95 + i * 95)}" for i in range(5))
    body = (
        f'<path fill="{BLACK}" d="M0 0H320V190H0Z"/>'
        + _satin("M24 -10V200", RED, 44) + _satin("M80 -10V200", CREAM, 28)
        + f'<path stroke="{CREAM}" stroke-width="20" stroke-linecap="round" d="M130 72v46"/>'
        + _satin(zig(12), YELLOW, 33) + _satin(zig(62), ORANGE, 33)
    )
    return _svg(W, H, body)


def data_uri(svg: str) -> str:
    return "data:image/svg+xml," + quote(svg, safe=" /=:;,-.()'")


def standalone(name: str, ink: str = CREAM) -> str:
    """A mark as a complete SVG of its own, for the icons and the share image."""
    vb, defs, art = signature_art() if name == "signature" else SYMBOLS[name]()
    return f'<svg xmlns="http://www.w3.org/2000/svg" class="{name}" viewBox="{vb}" color="{ink}"><defs>{defs}</defs>{art}</svg>'


if __name__ == "__main__":
    # make_assets.mjs reads the marks from here, so the icons and the share image use the page's own artwork.
    marks = {n: standalone(n) for n in (*SYMBOLS, "signature")}
    print(json.dumps(marks | {"strip": strip(), "strip7": strip(7), "band": band(), "border": border()}))
