"""The site's lettering drawn into the page, for viewers that block embedded fonts.

Some file previews on an iPhone or iPad (chat apps, mail, Files) show a page without scripts and refuse every
font file, even one carried inside the page. The words then fall back to whatever the phone has, and the page
loses its look. Safari's engine also understands fonts written as shapes in the page itself (SVG fonts): there is
no file to fetch, so there is nothing to refuse. This module turns the site's own two fonts into that form, trimmed
to the characters the page uses. They sit after the real fonts in --font-display and --font-body, so they are only
used where the real ones cannot load. Other browsers ignore them; Chrome and Firefox load the real fonts.
"""
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = Path(__file__).resolve().parent / "fonts"

# family in the stylesheet, file, weight drawn, the CSS weights it answers to, style, optional glyph features
CUTS = [
    ("PM Headline Drawn", "pm-headline-var.woff2", 520, "520", "normal", ("lnum",)),
    ("PM Headline Drawn", "pm-headline-var.woff2", 570, "570", "normal", ("lnum",)),
    ("PM Headline Drawn", "pm-headline-var-italic.woff2", 530, "520", "italic", ("lnum",)),
    ("Figtree Drawn", "figtree-var.woff2", 500, "500", "normal", ()),
    ("Figtree Drawn", "figtree-var.woff2", 600, "600", "normal", ()),
    ("Figtree Drawn", "figtree-var.woff2", 700, "700", "normal", ()),
]


class PathPen(BasePen):
    """An SVG path in whole units with relative moves, which is about a third shorter than absolute ones."""

    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.d, self.at = [], (0, 0)

    def _pt(self, p):
        return (round(p[0]), round(p[1]))

    def _rel(self, *pts):
        out = []
        for x, y in pts:
            out += [x - self.at[0], y - self.at[1]]
        s = ""
        for n in out:
            s += str(n) if (n < 0 or not s) else " " + str(n)
        return s

    def _moveTo(self, p):
        p = self._pt(p)
        self.d.append("m" + self._rel(p))
        self.at = self.start = p

    def _lineTo(self, p):
        p = self._pt(p)
        if p != self.at:
            self.d.append("l" + self._rel(p))
            self.at = p

    def _qCurveToOne(self, c, p):
        c, p = self._pt(c), self._pt(p)
        self.d.append("q" + self._rel(c, p))
        self.at = p

    def _closePath(self):
        self.d.append("z")
        self.at = self.start


def _lookups(table, tag):
    seen, out = set(), []
    for rec in table.FeatureList.FeatureRecord:
        if rec.FeatureTag == tag:
            for i in rec.Feature.LookupListIndex:
                if i not in seen:
                    seen.add(i)
                    out.append(table.LookupList.Lookup[i])
    return out


def _subtables(lookup):
    for st in lookup.SubTable:
        yield st.ExtSubTable if st.LookupType in (7, 9) and hasattr(st, "ExtSubTable") else st


def _kern(font):
    """How far to pull a pair of glyphs together, from the font's own kerning."""
    subs = [list(_subtables(lk)) for lk in _lookups(font["GPOS"].table, "kern")] if "GPOS" in font else []

    def pair(a, b):
        total = 0
        for group in subs:
            for st in group:
                if not hasattr(st, "Coverage") or not hasattr(st, "Format") or a not in st.Coverage.glyphs:
                    continue
                if st.Format == 1:
                    recs = st.PairSet[st.Coverage.glyphs.index(a)].PairValueRecord
                    hit = next((r for r in recs if r.SecondGlyph == b), None)
                    if hit is None:
                        continue
                    v = hit.Value1
                else:
                    c1 = st.ClassDef1.classDefs.get(a, 0)
                    c2 = st.ClassDef2.classDefs.get(b, 0)
                    v = st.Class1Record[c1].Class2Record[c2].Value1
                total += getattr(v, "XAdvance", 0) or 0 if v else 0
                break
        return total

    return pair


def _attr(ch):
    return {"&": "&amp;", "<": "&lt;", '"': "&quot;", "\u00a0": "&#160;"}.get(ch, ch)


def markup(text: str) -> str:
    """The hidden <svg> that holds the drawn fonts, for the characters and letter pairs found in text."""
    chars = sorted(set(text) & {chr(c) for c in range(0x20, 0x2FFF)} | {chr(c) for c in range(0x20, 0x7F)} | {"\u00a0"})
    pairs = sorted({a + b for a, b in zip(text, text[1:]) if not (a.isspace() or b.isspace())})
    out = []
    for n, (family, file, weight, css_weight, style, feats) in enumerate(CUTS):
        font = instantiateVariableFont(TTFont(FONTS / file), {"wght": weight}, inplace=False)
        cmap, glyphs, hmtx = dict(font.getBestCmap()), font.getGlyphSet(), font["hmtx"]
        for tag in feats:
            for lk in _lookups(font["GSUB"].table, tag):
                for st in _subtables(lk):
                    if hasattr(st, "mapping"):
                        cmap = {c: st.mapping.get(g, g) if isinstance(st.mapping.get(g, g), str) else g for c, g in cmap.items()}
        hhea = font["hhea"]
        rows = [
            f'<font id="drawn-{n}" horiz-adv-x="500"><font-face font-family="{family}" font-weight="{css_weight}" font-style="{style}" '
            f'units-per-em="{font["head"].unitsPerEm}" ascent="{hhea.ascent}" descent="{hhea.descent}"/>'
        ]
        have = [c for c in chars if ord(c) in cmap]
        for c in have:
            name = cmap[ord(c)]
            pen = PathPen(glyphs)
            glyphs[name].draw(pen)
            d = f' d="{"".join(pen.d)}"' if pen.d else ""
            rows.append(f'<glyph unicode="{_attr(c)}" horiz-adv-x="{round(hmtx[name][0])}"{d}/>')
        kern, ok = _kern(font), set(have)
        for p in pairs:
            if p[0] in ok and p[1] in ok:
                k = kern(cmap[ord(p[0])], cmap[ord(p[1])])
                if k:
                    rows.append(f'<hkern u1="{_attr(p[0])}" u2="{_attr(p[1])}" k="{-round(k)}"/>')
        rows.append("</font>")
        out.append("".join(rows))
    return (
        '<svg class="drawn-fonts" width="0" height="0" aria-hidden="true" focusable="false"><defs>' + "".join(out) + "</defs></svg>"
    )


if __name__ == "__main__":
    m = markup("The Culture Files. One story, one insight, and what\u2019s coming next. To Yo We 1995 AVATAR")
    print(len(m), m[:400], m.count("<hkern"))
