#!/usr/bin/env python3
"""Builds the site twice from the same templates:

    ../Paul_Mnisi_Website.html   one self-contained file with every font, image and script
                                 inside it, so it opens offline and can be sent as a single
                                 attachment
    ../hosted/                   the same page for the web address: index.html with the
                                 photographs beside it in img/, each loaded only when it is
                                 about to be seen, the share image, the home-screen icons
                                 and manifest.webmanifest, plus the server's part for
                                 Hostinger (src/server/): .htaccess and its visible copy
                                 htaccess.txt, index.php, 404.php, 404.html, contact.php,
                                 robots.php and sitemap.php. Upload the folder's contents
                                 into public_html as they are (see ../DEPLOY.md).

    python3 build.py

Templates:  head.html, body.html, styles.css, app.js
Shorthands in the templates:
    {{PIC:key|object-position|flags}}  a <picture> for an image (flags: hi = load first, deco = no alt text)
    {{IMG:key}}                        an image as a data: URI (used for the hero, which must paint first)
    {{I:name}}                         an inline SVG icon
    {{SPRITE}}                         every mark of the C.I. once, hidden (see brand.py)
    {{MARK:name|class}}                a mark drawn from the sprite: badge, badge-s, mono or mono-s
    {{SIGNATURE:class[|reveal]}}       the signature; with reveal it is written in, stroke by stroke
    {{DRAWN_FONTS}}                    the lettering as shapes, in the single file only (see svgfonts.py)
    {{FORM_NOTE:form}} {{FORM_AWAY:form}}  what stands in for a form with no script, and the line above one that cannot send
"""
import base64
import hashlib
import json
import re
import shutil
from html import unescape
from pathlib import Path

from PIL import Image

import brand
import svgfonts
import views

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "Paul_Mnisi_Website.html"
HOSTED = HERE.parent / "hosted"
SHARE_IMAGE = HERE.parent / "paul-mnisi-share.jpg"
SITE_URL = "https://paulmnisi.com"  # used by the single file only; the hosted page takes its address from the server
ASSETS = HERE / "assets"
FONTS = HERE / "fonts"
SERVER = HERE / "server"
SCENES = HERE / "scenes"  # the beadwork (drawn by beads.py) and the two pictures that fill whole sections: decoration, never in the gallery
SERVER_FILES = ("index.php", "404.php", "contact.php", "robots.php", "sitemap.php", "_site.php")

# Width, height and description for every photograph. Alt text says what is in the frame.
IMAGES = {
    "paul-mnisi-home-hero": (2688, 1520, "Paul Mnisi seated in a leather armchair in a warmly lit studio, in a bright green beret, a black neck cord, beaded bracelets and a white T-shirt printed with a blue line drawing of a face with red earrings."),
    "paul-mnisi-about-portrait": (1792, 2240, "Portrait of Paul Mnisi smiling in a red knitted beanie and a black tunic with bright embroidery, against a terracotta backdrop."),
    "paul-mnisi-about-lead": (1792, 2240, "Portrait of Paul Mnisi in round blue glasses, a black beret and a dark embroidered velvet tunic, against a warm plaster wall."),
    "paul-mnisi-on-air": (2688, 1520, "Paul Mnisi laughing at a studio microphone, a hand on his headphones, in a patchwork bucket hat and a grey sweatshirt."),
    "paul-mnisi-studio-visit": (2688, 1520, "Paul Mnisi with his arms folded in front of a large analogue mixing desk, in a black bucket hat, amber glasses and a blue patterned jumper."),
    "culture-files-interview-master": (2688, 1520, "Paul Mnisi in a black bowler hat and cobalt blue trousers, laughing with a guest across a low table in a studio lined with records."),
    "culture-files-listening-closeup": (1792, 2240, "Paul Mnisi listening closely, his cheek resting on his hand, in a cream bucket hat and a grey sweatshirt."),
    "culture-files-on-the-sofa": (2688, 1520, "Paul Mnisi in a green beret and a woven kente shirt, laughing with an older woman in an indigo headwrap on a teal sofa, a piano behind them."),
    "culture-files-vertical-promo": (1520, 2688, "Paul Mnisi behind a podcast microphone in a dark studio, in a navy newsboy cap and a blue patterned jumper."),
    "the-origins-archive": (2688, 1520, "Paul Mnisi in round blue glasses, a black beret and a white linen shirt, studying a vinyl record at a desk with cassettes and old sleeves."),
    "origins-record-shop": (2688, 1520, "Paul Mnisi in a green beret and a plain white T-shirt, a leather satchel across his chest, going through a crate of records in a record shop."),
    "the-next-voice-feature": (2688, 1520, "Paul Mnisi in a green beanie and a grey hoodie, listening as a young musician talks across a round table in a rehearsal room."),
    "next-voice-first-release": (2688, 1520, "Paul Mnisi in a red beanie and a white henley, leaning in beside a young producer at a keyboard in a small studio."),
    "paul-mnisi-radio-heritage": (2688, 1520, "Paul Mnisi in a newsboy cap, headphones and a woven striped shirt, speaking into a broadcast microphone above a lit mixing console."),
    "paul-mnisi-live-moderation": (2688, 1520, "Paul Mnisi on stage in a tan flat cap, a cream jacket and maroon printed trousers, speaking into a microphone beside a panellist."),
    "paul-mnisi-on-stage": (2688, 1520, "Paul Mnisi on a festival stage in blue light, a microphone in one hand and the other arm outstretched, in a black tunic with red and gold embroidery."),
    "paul-mnisi-live-set": (2688, 1520, "Paul Mnisi playing records at a garden party under a flowering jacaranda, in a grey bucket hat, sunglasses and a woven striped shirt."),
    "paul-mnisi-booking-portrait": (1792, 2240, "Paul Mnisi speaking into a handheld microphone at an evening event, in a black beret, a black suit jacket and an open-collared white shirt."),
    "paul-mnisi-on-the-decks": (1792, 2240, "Paul Mnisi at a DJ mixer in a red beanie, headphones and a scarf in blocks of red, blue, green and gold."),
    "paul-mnisi-behind-the-scenes": (2688, 1520, "Paul Mnisi talking with a director on a film set, in a crocheted skullcap, a black quilted jacket and black-and-white printed trousers."),
    "paul-mnisi-contact-background": (2688, 1520, "Paul Mnisi in an olive flat cap, a navy blazer and a white T-shirt, seated in a leather chair on the right of a dark frame."),
    "paul-mnisi-press-portrait": (1792, 2240, "Head-and-shoulders portrait of Paul Mnisi in a black bowler hat and a black shirt with knotted buttons, against a grey backdrop."),
    "paul-mnisi-green-door": (1792, 2240, "Paul Mnisi smiling in front of a weathered green door, a hand on the brim of his flat cap, in a navy blazer and a white T-shirt."),
    "paul-mnisi-culture-connector": (2688, 1520, "Paul Mnisi in a green beret and a woven kente shirt, one hand raised to his beret, looking into the camera against a black background."),
    "paul-mnisi-partnership-workshop": (2688, 1520, "Paul Mnisi in an olive flat cap and a white henley, going through printed photographs and fabric swatches with three collaborators."),
    "paul-mnisi-partner-table": (2688, 1520, "Paul Mnisi in a crocheted skullcap, a pale grey hoodie and maroon printed trousers, talking two collaborators through a wall of ideas."),
    "stage-before-doors": (2688, 1520, "An empty theatre stage before the doors open: a microphone stand and a leather armchair in front of a red curtain."),
    # Studio still lifes, for atmosphere, with no faces in frame.
    "studio-microphone": (2000, 848, "A quiet studio at dusk: a microphone with a pop filter, headphones hanging from the stand and a lamp lit on the desk by the window."),
    "listening-still-life": (1000, 1250, "Studio headphones, a portable field recorder and a vinyl record half out of its sleeve on a dark stone table."),
    "reel-to-reel-archive": (1600, 900, "An old reel-to-reel tape recorder beside tins of tape, a handwritten notebook and worn headphones on a wooden desk."),
    "analogue-studio": (2000, 848, "An analogue studio in low light: a mixing desk, a patched modular synthesiser, headphones and a turntable."),
    "tonearm-closeup": (1500, 1000, "A hand lowering the tonearm of a turntable onto a spinning record."),
}
# These two ride inline in the hero's <picture>, so the JSON bundle skips them.
INLINE = {"paul-mnisi-home-hero"}
# The cover photograph again for upright screens, with a soft continuation below it to fade out over (made by upright.py).
TALL = "paul-mnisi-home-hero-tall"
UPRIGHT = "(max-width: 56.1875em), (max-aspect-ratio: 1/1), (max-height: 411px)"  # as in styles.css and body.html

_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{}</svg>'
_SQ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true" focusable="false">{}</svg>'
ICONS = {
    "ne": _SQ.format('<path d="M7 17 17 7M8.5 7H17v8.5"/>'),
    "se": _SQ.format('<path d="M7 7l10 10M17 8.5V17H8.5"/>'),
    "arrow": _SVG.format('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    "chev": _SVG.format('<path d="M9 5l7 7-7 7"/>'),
    "left": _SVG.format('<path d="M15 5l-7 7 7 7"/>'),
    "right": _SVG.format('<path d="M9 5l7 7-7 7"/>'),
    "close": _SVG.format('<path d="M6 6l12 12M18 6L6 18"/>'),
    "cal": _SVG.format('<rect x="3.5" y="5" width="17" height="15" rx="1"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
    "check": _SVG.format('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    "copy": _SVG.format('<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
    "share": _SVG.format('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M6 11.5H5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 5 20.5h14a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 19 11.5h-1"/>'),
}


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def data_uri(path: Path, mime: str) -> str:
    return f"data:{mime};base64,{b64(path.read_bytes())}"


def version(path: Path) -> str:
    """A short fingerprint of a file. The hosted page names each file with it (photo.webp?v=...), so
    browsers and the CDN may keep a file for a year and still fetch a new one the day it changes."""
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]


def image_uri(key: str, hosted: bool = False) -> str:
    # The hosted page points at the photograph beside it; the single file carries it inside.
    path = ASSETS / f"{key}.webp"
    return f"img/{key}.webp?v={version(path)}" if hosted else data_uri(path, "image/webp")


def repeats(keys: list[str]) -> list[str]:
    return sorted({k for k in keys if keys.count(k) > 1})


def check_sources(js: str, body: str) -> None:
    """Stops the build on slips that would otherwise ship unnoticed."""
    problems = []
    # Each photograph has one place on the pages, and the gallery shows each of them once. The
    # gallery's own no-script list stands in for the story pages, which only the script draws.
    static = body[body.index('<ul class="g-grid g-static'):]
    static = static[:static.index("</ul>")]
    pages = re.findall(r"\{\{(?:PIC|IMG):([^}|]+)", body.replace(static, ""))
    listed = re.findall(r"\{\{PIC:([^}|]+)", static)
    stories = re.findall(r"\bimg: '([^']+)'", js[js.index("const STORIES = ["):js.index("const GALLERY = [")])
    gallery = re.findall(r"\bimg: '([^']+)'", js[js.index("const GALLERY = ["):js.index("const META = {")])
    for key in repeats(pages + stories):
        problems.append(f"{key} is used in more than one place on the pages")
    for key in repeats(gallery):
        problems.append(f"{key} is in the gallery twice")
    if set(gallery) != set(IMAGES):
        problems.append(f"the gallery and IMAGES differ: {sorted(set(gallery) ^ set(IMAGES))}")
    if sorted(listed) != sorted(stories):
        problems.append(f"the gallery's no-script list and the stories differ: {sorted(set(listed) ^ set(stories))}")
    if set(pages + stories) != set(IMAGES):
        problems.append(f"in IMAGES but on no page: {sorted(set(IMAGES) - set(pages + stories))}")
    # Every image tag, and the lightbox, is laid out from the sizes declared in IMAGES, so a
    # photograph replaced with one of another shape would be stretched without a word.
    for key, (w, h, _alt) in IMAGES.items():
        path = ASSETS / f"{key}.webp"
        if not path.exists():
            problems.append(f"{key}: no file at assets/{key}.webp")
            continue
        with Image.open(path) as im:
            if im.size != (w, h):
                problems.append(f"{key}: IMAGES says {w} x {h}, the file is {im.size[0]} x {im.size[1]}")
    # Every photograph the script names must be one the build knows.
    for key in sorted(set(re.findall(r"\bimg: '([^']+)'", js))):
        if key not in IMAGES:
            problems.append(f"app.js uses the image '{key}', which is not in IMAGES")
    if problems:
        raise SystemExit("Build stopped:\n  " + "\n  ".join(problems))


def smart_quotes(html: str) -> str:
    """Typographer's quotes in the page's text: ’ for apostrophes, “ ” and ‘ ’ for quotes.

    Only text between tags changes; attributes, scripts and styles are left as written.
    The straight marks read as typewriter ticks in Playfair Display."""

    def fix(text: str) -> str:
        text = re.sub(r"(?<=\w)'(?=\w)", "\u2019", text)             # don't, Paul's
        text = re.sub(r"'(?=\d0s\b)", "\u2019", text)                  # the ’90s
        text = re.sub(r'(^|[\s(\[\u2014])"', "\\1\u201c", text)        # opening double
        text = text.replace('"', "\u201d")                             # closing double
        text = re.sub(r"(^|[\s(\[\u2014])'", "\\1\u2018", text)        # opening single
        return text.replace("'", "\u2019")                             # closing single, artists’

    out, skip = [], None
    for part in re.split(r"(<[^>]+>)", html):
        if part.startswith("<"):
            tag = re.match(r"</?\s*([a-zA-Z]+)", part)
            name = tag.group(1).lower() if tag else ""
            if name in ("script", "style"):
                skip = None if part.startswith("</") else name
            out.append(part)
        else:
            out.append(part if skip else fix(part))
    return "".join(out)


def font_faces() -> str:
    # PM Headline (Playfair Display, weights 480 to 700, roman and italic) for headlines and Figtree for everything
    # else (weights 500 to 800). Both SIL Open Font License, trimmed to the characters the site uses; see fonts/README.txt.
    faces = [
        ("Figtree", "figtree-var.woff2", "500 800", "normal"),
        ("PM Headline", "pm-headline-var.woff2", "480 700", "normal"),
        ("PM Headline", "pm-headline-var-italic.woff2", "480 700", "italic"),
    ]
    return "\n".join(
        f'@font-face {{ font-family: "{fam}"; src: url("{data_uri(FONTS / f, "font/woff2")}") format("woff2"); '
        f"font-weight: {w}; font-style: {st}; font-display: swap; }}"
        for fam, f, w, st in faces
    )


def brand_mark(match: re.Match) -> str:
    name, cls = match.group(1).split("|")
    return brand.use(name, cls)


def brand_signature(match: re.Match) -> str:
    cls, *flags = match.group(1).split("|")
    return brand.signature(cls, reveal="reveal" in flags)


# The home-screen icons. The single file carries them inside; the hosted page names the files
# beside it, so the 80 KB they weigh no longer sits ahead of the cover's words and photograph.
ICON_FILES = ("icon-32.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png")
MANIFEST_FILE = "manifest.webmanifest"


def icon_uri(name: str, hosted: bool = False) -> str:
    return f"{name}?v={version(ASSETS / name)}" if hosted else data_uri(ASSETS / name, "image/png")


def manifest(hosted: bool = False) -> str:
    """The web app manifest: as a data: URI for the single file, as the file's own text for the hosted page."""
    m = {
        "name": "Paul Mnisi",
        "short_name": "Paul Mnisi",
        "description": "Paul Mnisi: South African broadcaster, host and music maker.",
        "start_url": ".",
        "display": "standalone",
        "background_color": "#171512",
        "theme_color": "#171512",
        "icons": [
            {"src": icon_uri("icon-192.png", hosted), "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
            {"src": icon_uri("icon-512.png", hosted), "sizes": "512x512", "type": "image/png", "purpose": "any maskable"},
        ],
    }
    text = json.dumps(m, separators=(",", ":"))
    return text if hosted else "data:application/manifest+json;base64," + b64(text.encode())


def pic(match: re.Match, hosted: bool = False) -> str:
    parts = match.group(1).split("|")
    key, pos, flags = parts[0], (parts[1] if len(parts) > 1 else ""), set(parts[2:])
    w, h, alt = IMAGES[key]
    # The image itself is in the src, at every place it is used: phone file previews
    # (iPhone Quick Look, which WhatsApp and Mail open files in, and Android's HTML
    # viewer) run no scripts, so nothing may depend on script to show a photograph.
    # On the hosted page the src is the photograph's address, and the browser fetches it
    # only when it is about to come into view (pages not on show are never fetched). A page's
    # lead photograph ("hi") is lazy there too, or opening Home would fetch every other page's
    # lead at the cover's own priority; its high priority puts it first once its page opens.
    attrs = [f'src="{image_uri(key, hosted)}"', f'data-k="{key}"', f'width="{w}"', f'height="{h}"', f'alt="{"" if "deco" in flags else alt}"']
    if "hi" in flags:
        attrs.append('fetchpriority="high"')
    if hosted:
        attrs.append('loading="lazy"')
    if pos:
        attrs.append(f'style="object-position:{pos}"')
    return f"<picture><img {' '.join(attrs)}></picture>"


def scene_uri(name: str, hosted: bool = False) -> str:
    path = SCENES / f"{name}.webp"
    return f"img/{path.name}?v={version(path)}" if hosted else data_uri(path, "image/webp")


# What each form is called on its button, and where it is on the website.
FORMS = {
    "list": ("culture-list", "Join the list", "The sign-up form is on paulmnisi.com."),
    "book": ("book", "Open the booking form", "The booking form is on paulmnisi.com. It takes about two minutes."),
    "partner": ("partner", "Open the partnership form", "The partnership form is on paulmnisi.com."),
    "contact": ("contact", "Open the message form", "The message form is on paulmnisi.com."),
}


def form_note(kind: str, key: str, hosted: bool) -> str:
    """NOTE stands in for a form where no script runs. AWAY is the line above a form that cannot send,
    so nobody fills one in first.
    The single file has no server behind it, so both lead to the same form on the website."""
    place, button, line = FORMS[key]
    if hosted:
        return "" if kind == "AWAY" else '<div class="note nojs-only"><p>This form needs JavaScript. Turn it on in your browser\'s settings, then reload the page.</p></div>'
    href = f"{SITE_URL}/#{place}"
    if kind == "AWAY":
        return f'\n        <p class="form-away">This copy of the site can\'t send forms. <a class="textlink" href="{href}">Use the form on paulmnisi.com</a> to send yours.</p>'
    return f'<div class="note nojs-only"><p>{line}</p><a class="btn btn-primary" href="{href}">{button} {{{{I:ne}}}}</a></div>'


def html_text(html: str) -> str:
    """The words a page shows: no scripts, styles or tags."""
    html = re.sub(r"<(script|style)\b.*?</\1>", " ", html, flags=re.S)
    return unescape(re.sub(r"<[^>]+>", "\n", html))


def full_addresses(head: str) -> str:
    """The single file's link-preview tags and structured data with full addresses, so that a link to the page
    shows its picture in WhatsApp wherever the file is put. On the website index.php does the same per request."""
    share = f"{SITE_URL}/{SHARE_IMAGE.name}"
    head = head.replace(f'"{SHARE_IMAGE.name}"', f'"{share}"')
    head = head.replace('<meta property="og:type"', f'<link rel="canonical" href="{SITE_URL}/">\n<meta property="og:url" content="{SITE_URL}/">\n<meta property="og:type"', 1)
    for part in ("website", "home"):
        head = head.replace(f'"@id": "#{part}",', f'"@id": "{SITE_URL}/#{part}",\n      "url": "{SITE_URL}/",')
    return head.replace('"@id": "#', f'"@id": "{SITE_URL}/#')


def render(hosted: bool) -> str:
    head = (HERE / "head.html").read_text(encoding="utf-8")
    body = (HERE / "body.html").read_text(encoding="utf-8")
    css = (HERE / "styles.css").read_text(encoding="utf-8")
    js = (HERE / "app.js").read_text(encoding="utf-8")
    check_sources(js, body)

    meta = {k: {"w": w, "h": h, "alt": alt} for k, (w, h, alt) in IMAGES.items()}
    # app.js carries each value as a marker comment and an empty value, so it parses (and lints) unbuilt.
    # Only the hosted page has contact.php beside it to send the forms; the single file says nothing was sent.
    form_url = json.dumps("contact.php" if hosted else "")
    site_url = json.dumps("" if hosted else SITE_URL)
    for token, value in (("/*{{IMG_META}}*/ {}", json.dumps(meta, ensure_ascii=False)), ("/*{{ICON_JSON}}*/ {}", json.dumps(ICONS)), ("/*{{FORM_URL}}*/ ''", form_url), ("/*{{SITE_URL}}*/ ''", site_url)):
        if js.count(token) != 1:
            raise SystemExit(f"app.js must hold {token} exactly once")
        js = js.replace(token, value)


    body = re.sub(r"\{\{FORM_(NOTE|AWAY):([a-z]+)\}\}", lambda m: form_note(m.group(1), m.group(2), hosted), body)
    body = smart_quotes(body)
    body = re.sub(r"\{\{PIC:([^}]+)\}\}", lambda m: pic(m, hosted), body)
    body = re.sub(r"\{\{TALL:([^}]+)\}\}", lambda m: image_uri(f"{m.group(1)}-tall", hosted), body)
    body = re.sub(r"\{\{IMG:([^}]+)\}\}", lambda m: image_uri(m.group(1), hosted), body)
    body = re.sub(r"\{\{I:([a-z]+)\}\}", lambda m: ICONS[m.group(1)], body)
    body = re.sub(r"\{\{MARK:([^}]+)\}\}", brand_mark, body)
    body = re.sub(r"\{\{SIGNATURE:([^}]+)\}\}", brand_signature, body)
    body = body.replace("{{SPRITE}}", brand.sprite())
    # Any image the script shows that the page does not already hold travels as data.
    held = set(re.findall(r'data-k="([^"]+)"', body)) | INLINE
    bundle = {k: image_uri(k, hosted) for k in IMAGES if k not in held}
    img_data = '<script type="application/json" id="img-data">' + json.dumps(bundle) + "</script>"
    if not hosted:
        # Every photograph is already in the file, so none waits to be scrolled to; and a link asks for a new tab
        # only where a script runs (the head's script adds it), because some phone viewers ignore a link that asks.
        body = body.replace(' loading="lazy"', "").replace(' target="_blank" rel="noopener"', "")
        # Links, menu and photographs that also work where a viewer runs no script and follows no link.
        body, rules = views.apply(body, ICONS)
        css += "\n" + rules
        # The lettering again, as shapes, for phone viewers that refuse embedded fonts. Last in the page's words,
        # so it is trimmed to exactly the characters they use.
        words = html_text(body)
        body = body.replace("{{DRAWN_FONTS}}", svgfonts.markup(words))
    body = body.replace("{{DRAWN_FONTS}}\n", "").replace("{{IMG_DATA}}", img_data).replace("{{APP_JS}}", js)

    # The hosted page names the cover photograph at its very top, so it is on its way while the page
    # itself is still arriving: on slow mobile data the whole cover then shows at once, about 0.7 s
    # sooner than the photograph alone did. The single file carries the photograph, so has nothing to name.
    hint = (
        f'<link rel="preload" as="image" href="{image_uri("paul-mnisi-home-hero", True)}" media="(min-width: 56.25em) and (min-aspect-ratio: 100001/100000) and (min-height: 412px)" fetchpriority="high">\n'
        f'<link rel="preload" as="image" href="{image_uri(TALL, True)}" media="{UPRIGHT}" fetchpriority="high">\n'
    ) if hosted else ""
    head = (
        head.replace("{{HERO_HINT}}\n", hint)
        .replace("{{ICON32}}", icon_uri("icon-32.png", hosted))
        .replace("{{APPLE_ICON}}", icon_uri("apple-touch-icon.png", hosted))
        .replace("{{MANIFEST}}", f"{MANIFEST_FILE}?v={hashlib.sha256(manifest(hosted=True).encode()).hexdigest()[:10]}" if hosted else manifest())
        .replace("{{FONT_FACES}}", font_faces())
        .replace("{{CSS}}", css)
    )

    if not hosted:
        head = full_addresses(head)
    if hosted:
        # The share image is named with its fingerprint too (link previews keep it by its address).
        share = f'"{SHARE_IMAGE.name}"'
        if head.count(share) != 4:
            raise SystemExit(f"head.html should name {SHARE_IMAGE.name} 4 times (og, twitter, JSON-LD image and contentUrl)")
        head = head.replace(share, f'"{SHARE_IMAGE.name}?v={version(SHARE_IMAGE)}"')

    html = re.sub(r"\{\{SCENE:([a-z-]+)\}\}", lambda m: scene_uri(m.group(1), hosted), head + body)
    # Nothing in the finished page uses double braces, so any that remain are a placeholder
    # that was not filled, whatever its spelling or case.
    left = re.findall(r"\{\{[^{}\n]{0,60}\}{0,2}", html)
    if left:
        raise SystemExit(f"Unfilled placeholders: {sorted(set(left))}")
    return html


# ---------------------------------------------------------------------------------------------
# The server's part of the hosted folder (Hostinger: LiteSpeed reading .htaccess, and PHP)
# ---------------------------------------------------------------------------------------------

# What index.php rewrites in the page with the site's full address. If the head changes so that
# one of these is gone, the build stops rather than ship a page whose link previews quietly break.
INDEX_PHP_NEEDS = (
    '<meta property="og:image" content="paul-mnisi-share.jpg',
    '<meta name="twitter:image" content="paul-mnisi-share.jpg',
    '<meta property="og:type"',
    '<script type="application/ld+json">',
    '"@id": "#website",',
    '"@id": "#home",',
    '"image": "paul-mnisi-share.jpg',
    '"contentUrl": "paul-mnisi-share.jpg',
    '<meta name="robots" content="noindex, nofollow">',
    'index.php changes it to "index, follow".',
)


def not_found_page(page: str) -> str:
    """404.html: the hosted page, opened on its own "page not found" page at whatever address was asked
    for. <base> makes its photographs and links resolve from the site's root, so every link on it leads
    back into the site; the small script sets the address's #part before the router reads it."""
    tag = '<meta charset="utf-8">\n'
    if page.count(tag) != 1:
        raise SystemExit("index.html must start its head with <meta charset=\"utf-8\"> exactly once")
    script = "<script>history.replaceState(null, '', location.pathname + location.search + '#not-found');</script>\n"
    # The cover photograph is not on this page, so it is not fetched ahead.
    page = re.sub(r'<link rel="preload" as="image"[^>]*>\n', "", page, count=1)
    return page.replace(tag, tag + '<base href="/">\n' + script, 1)


def script_hashes(*pages: str) -> list[str]:
    """CSP hashes of every script that runs inline in the pages (JSON and JSON-LD blocks do not run)."""
    found = []
    for page in pages:
        for attrs, code in re.findall(r"<script(\s[^>]*)?>(.*?)</script>", page, re.S):
            if re.search(r'type="application/(ld\+)?json"', attrs or ""):
                continue
            if "src=" in (attrs or ""):
                raise SystemExit("The CSP in src/server/htaccess allows no script files; inline the script")
            h = "'sha256-" + base64.b64encode(hashlib.sha256(code.encode("utf-8")).digest()).decode() + "'"
            if h not in found:
                found.append(h)
    return found


def csp(*pages: str) -> str:
    return "; ".join([
        "default-src 'self'",
        "script-src 'self' " + " ".join(script_hashes(*pages)),
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "media-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ])


def write_server(page: str) -> None:
    missing = [n for n in INDEX_PHP_NEEDS if n not in page]
    if missing:
        raise SystemExit("index.php looks for these in the page, and they are gone:\n  " + "\n  ".join(missing))
    not_found = not_found_page(page)
    (HOSTED / "404.html").write_text(not_found, encoding="utf-8")
    for name in SERVER_FILES:
        shutil.copyfile(SERVER / name, HOSTED / name)
    rules = (SERVER / "htaccess").read_text(encoding="utf-8")
    if rules.count("{{CSP}}") != 1:
        raise SystemExit("src/server/htaccess must hold {{CSP}} exactly once")
    if not rules.startswith("# BEGIN Paul Mnisi website\n") or not rules.endswith("# END Paul Mnisi website\n"):
        raise SystemExit("src/server/htaccess must start and end with the BEGIN and END lines pm_install_rules() looks for")
    # Twice: phones and computers hide a name that starts with a dot, so .htaccess gets left behind in
    # uploads. index.php writes it again from htaccess.txt when it is missing or out of date.
    for name in (".htaccess", "htaccess.txt"):
        (HOSTED / name).write_text(rules.replace("{{CSP}}", csp(page, not_found)), encoding="utf-8")


def main() -> None:
    OUT.write_text(render(hosted=False), encoding="utf-8")
    print(f"Wrote {OUT.name}: {OUT.stat().st_size / 1e6:.2f} MB")

    # The hosted folder is rebuilt from nothing, so a photograph taken out of IMAGES leaves no file behind.
    if HOSTED.exists():
        shutil.rmtree(HOSTED)
    (HOSTED / "img").mkdir(parents=True)
    for key in [*IMAGES, TALL]:
        shutil.copyfile(ASSETS / f"{key}.webp", HOSTED / "img" / f"{key}.webp")
    for path in sorted(SCENES.glob("*.webp")):
        shutil.copyfile(path, HOSTED / "img" / path.name)
    shutil.copyfile(SHARE_IMAGE, HOSTED / SHARE_IMAGE.name)
    for name in ICON_FILES:
        shutil.copyfile(ASSETS / name, HOSTED / name)
    (HOSTED / MANIFEST_FILE).write_text(manifest(hosted=True), encoding="utf-8")
    page = HOSTED / "index.html"
    html = render(hosted=True)
    page.write_text(html, encoding="utf-8")
    photos = sum(f.stat().st_size for f in (HOSTED / "img").iterdir())
    print(f"Wrote hosted/index.html: {page.stat().st_size / 1e6:.2f} MB, and {len(IMAGES)} photographs and the scenes in hosted/img: {photos / 1e6:.2f} MB")
    write_server(html)
    print("Wrote hosted/.htaccess, htaccess.txt, 404.html and the PHP files for Hostinger")


if __name__ == "__main__":
    main()
