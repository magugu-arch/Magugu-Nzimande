#!/usr/bin/env python3
"""Build The Heart of Creative Excellence website.

Outputs (paths relative to the gauteng-creative-economy/ folder):
  site/                          hosted website: 8 pages, 404, sitemap, robots,
                                 manifest, icons, service worker, share images
  Gauteng_Creative_Economy.html  the whole site in one file (images, fonts and
                                 styles embedded, no JavaScript) for WhatsApp
  og-image.jpg                   1200 x 630 share image

Usage:  python3 -I src/build.py [--site-url https://example.org/]
Needs Python 3.9+ and Pillow. Nothing else.
"""
import argparse, base64, datetime, hashlib, html, io, json, math, os, re, shutil, sys, urllib.parse
from PIL import Image, ImageChops, ImageDraw

SRC = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SRC)
SITE = os.path.join(ROOT, 'site')

# ---------------------------------------------------------------- images
# id: (alt text, crop box on the source or None, focal x/y for share crops)
# Alt text describes what each picture shows. The pictures are illustrative
# concept images: never caption them as real programme people or events.
IMAGES = {
 'a01': ("A designer pins the shoulder of an olive-green dress on a dress form in a sunlit studio", None, (.6, .4)),
 'a02': ("A young cinematographer frames a shot on a cinema camera while a sound recordist listens on headphones", None, (.4, .4)),
 'a03': ("A maker adds gold leaf to a sculpture of a human heart built from wire, denim and paper", None, (.45, .45)),
 'a04': ("A music producer in headphones listens back at a mixing desk in a recording studio", None, (.3, .4)),
 'a05': ("A painter in a paint-spattered shirt works on a large canvas in a studio", None, (.45, .35)),
 'a06': ("A vocalist waits backstage beside a microphone and a lit make-up mirror", None, (.5, .3)),
 'a07': ("A maker carves a geometric pattern into a gourd at a wooden workbench", None, (.5, .5)),
 'a08': ("Five creatives carrying a guitar case, a camera, a garment bag and a woven basket walk through a city district at golden hour", None, (.55, .5)),
 'a09': ("Six creatives, among them a painter, a saxophonist, a dancer and a basket weaver, pose together in a studio", None, (.5, .45)),
 'a10': ("Three designers examine a felt pouch prototype over sketches and fabric swatches, with the city skyline through the window", None, (.45, .45)),
 'a11': ("An open-air creative market and stage on a hillside at sunset, with craft stalls, a live band, dancers and the city skyline beyond", None, (.6, .45)),
 'a12': ("A dancer in a printed skirt and head wrap leads a rehearsal in a bright studio", None, (.5, .35)),
 'a13': ("Festival-goers in bright prints walk towards an outdoor stage under colourful banners, with the city skyline beyond", None, (.5, .45)),
 'a14': ("A food entrepreneur fills jars and boxes with fresh produce in a small kitchen", None, (.5, .4)),
 'a15': ("An elder craftsman shows two young makers how to finish a carved wooden bowl", None, (.5, .45)),
 'a16': ("A saxophonist plays under warm stage lights", None, (.5, .35)),
 'a17': ("A digital artist draws on a pen display in a bright studio", None, (.4, .4)),
 'a18': ("A women-led band performs for a packed room under purple stage lights", None, (.5, .4)),
 'a19': ("Four collaborators plan a project around a studio table covered in sketches and samples", None, (.5, .45)),
 'a20': ("An elder creative receives an award on stage as the audience applauds", None, (.55, .4)),
 'a21': ("A creative entrepreneur who uses a wheelchair works at a studio desk", None, (.5, .4)),
 'a22': ("A jazz band plays to a full indoor arena under blue stage lights", None, (.5, .5)),
 'a23': ("A technical lead in a headset works the sound desk during a live concert", None, (.35, .45)),
 'a24': ("An audience watches a live performance in a warmly lit venue", None, (.5, .45)),
 'a25': ("A maker packs candles and soaps for online orders at a studio table", None, (.6, .45)),
 'a26': ("Crowds gather in front of an open-air stage at dusk", None, (.4, .5)),
 'a27': ("Children paint at a long table during a supervised outdoor art activity", (0, 200, 1024, 688), (.5, .5)),
 'a28': ("A dance ensemble in printed costumes performs on an outdoor stage", None, (.5, .4)),
 'a29': ("A creative entrepreneur checks a phone in a busy shared studio", None, (.5, .35)),
 'a30': ("Grandparents, parents and children paint together at an outdoor family art table", (0, 112, 1344, 752), (.5, .4)),
 'a31': ("A basket maker shows woven baskets to a customer at a craft market stall", None, (.35, .4)),
 'a32': ("A young woman reads her phone in front of a colourful street mural", (300, 0, 896, 894), (.5, .4)),
 'a33': ("Two young artists paint a large geometric mural on a public wall", None, (.5, .45)),
 'a34': ("A DJ plays to a cheering crowd at an outdoor event at sunset", None, (.75, .45)),
 'a35': ("A programme adviser helps a participant with something on a phone", None, (.5, .35)),
 'a36': ("A delivery team plans around a meeting table with laptops and printed schedules", None, (.5, .4)),
 'a37': ("Creative professionals talk at an industry showcase among garments, artworks and crafts", None, (.45, .4)),
 'a38': ("Two colleagues review charts on a large dashboard screen", (115, 0, 1024, 688), (.5, .4)),
 'a39': ("A woman who uses a wheelchair moves along a step-free walkway in a cultural venue while a show plays on stage", None, (.4, .5)),
 'a40': ("Families walk between basket, beadwork and food stalls at an open-air market beside a river", None, (.45, .5)),
}
WIDTHS = (480, 768, 1080, 1440)

PAGES = ['home', 'corridors', 'events', 'opportunities', 'creatives', 'impact', 'partner', 'about']
NAV = [('corridors', 'Corridors'), ('events', 'Events'), ('opportunities', 'Opportunities'),
       ('creatives', 'Creatives'), ('impact', 'Impact'), ('partner', 'Partner'), ('about', 'About')]

esc = lambda s: html.escape(s, quote=True)


def src_image(iid):
    im = Image.open(os.path.join(SRC, 'images', iid + '.jpg')).convert('RGB')
    crop = IMAGES[iid][1]
    return im.crop(crop) if crop else im


_dims = {}
def dims(iid):
    if iid not in _dims:
        _dims[iid] = src_image(iid).size
    return _dims[iid]


def widths_for(iid):
    w = dims(iid)[0]
    out = [x for x in WIDTHS if x < w - 40]
    return out + [w]


def build_images():
    d = os.path.join(SITE, 'assets', 'img'); os.makedirs(d, exist_ok=True)
    for iid in IMAGES:
        srcf = os.path.join(SRC, 'images', iid + '.jpg')
        im = None
        for w in widths_for(iid):
            out = os.path.join(d, f'{iid}-{w}.webp')
            if os.path.exists(out) and os.path.getmtime(out) > max(os.path.getmtime(srcf), os.path.getmtime(__file__)):
                continue
            im = im or src_image(iid)
            r = im if w == im.size[0] else im.resize((w, round(im.size[1] * w / im.size[0])), Image.LANCZOS)
            r.save(out, 'WEBP', quality=74 if w <= 768 else 70, method=6)


_inline_cache = {}
def inline_webp(iid, w):
    key = (iid, w)
    if key not in _inline_cache:
        im = src_image(iid)
        w = min(w, im.size[0])
        r = im.resize((w, round(im.size[1] * w / im.size[0])), Image.LANCZOS)
        b = io.BytesIO(); r.save(b, 'WEBP', quality=60, method=6)
        _inline_cache[key] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    return _inline_cache[key]


def og_crop(iid, size=(1200, 630)):
    im = src_image(iid); fx, fy = IMAGES[iid][2]
    W, H = im.size; tr = size[0] / size[1]
    if W / H > tr:
        cw, ch = round(H * tr), H
    else:
        cw, ch = W, round(W / tr)
    x = min(max(0, round(fx * W - cw / 2)), W - cw)
    y = min(max(0, round(fy * H - ch / 2)), H - ch)
    return im.crop((x, y, x + cw, y + ch)).resize(size, Image.LANCZOS)


# ---------------------------------------------------------------- partner logos
# The lock-ups supplied on the programme letterhead, each cut whole (emblem and
# descriptor together), in full colour and never redrawn or recoloured. Shown only
# on white. Swap these files for the official logo pack before publication.
LOGOS = [
 ('dsac', 'Department of Sport, Arts and Culture, Republic of South Africa', 'crest'),
 ('gauteng-sacr', 'Gauteng Province, Sport, Arts, Culture and Recreation, Republic of South Africa', 'crest'),
 ('moratwe', 'Moratwe Consultants', 'mark'),
]
_logo_cache = {}
def logo_webp(name):
    if name not in _logo_cache:
        im = Image.open(os.path.join(SRC, 'logos', name + '.png')).convert('RGB')
        b = io.BytesIO(); im.save(b, 'WEBP', quality=92, method=6)
        _logo_cache[name] = (b.getvalue(), im.size)
    return _logo_cache[name]


def build_logos():
    d = os.path.join(SITE, 'assets', 'logos'); os.makedirs(d, exist_ok=True)
    for name, _, _ in LOGOS:
        with open(os.path.join(d, name + '.webp'), 'wb') as f:
            f.write(logo_webp(name)[0])


def logos_html(ctx):
    items = []
    for name, alt, kind in LOGOS:
        data, (w, h) = logo_webp(name)
        src = ('data:image/webp;base64,' + base64.b64encode(data).decode()) if ctx.mode == 'share' \
            else f'{ctx.prefix}assets/logos/{name}.webp'
        items.append(f'<li class="logos__{kind}"><img src="{src}" width="{w}" height="{h}" alt="{esc(alt)}" loading="lazy" decoding="async"></li>')
    return '<ul class="logos">' + ''.join(items) + '</ul>'


def endorse(ctx, foot=False):
    return (f'<div class="endorse{" endorse--foot" if foot else ""}"><div class="wrap endorse__in">'
            f'<p class="endorse__label">A Gauteng Provincial Flagship Programme</p>{logos_html(ctx)}</div></div>')


# ---------------------------------------------------------------- the mark
# The Heart of Creative Excellence logo, rebuilt as vectors from the brand guideline pages
# supplied: symbol traced, wordmark set in Bodoni Moda
# and Montserrat and kept as outlines. Swap src/brand/*.svg for the official vector files.
# Finishes follow the guide: full colour (Heart Blue on ivory) and reversed (ivory on blue).
HEART_BLUE, IVORY = (50, 69, 146), (245, 242, 235)
FINISHES = {
    'full': None,
    'reversed': {'mark': '#F5F2EB', 'word': '#F5F2EB', 'tag': '#F5F2EB', 'rule': '#F5F2EB'},
}
LOGO_SIZES = {'horizontal': (588, 164), 'stacked': (275, 269), 'symbol': (200, 164)}


def logo_svg(kind, finish='full'):
    svg = read(os.path.join(SRC, 'brand', f'heart-{kind}.svg')).strip()
    cols = FINISHES[finish]
    if cols:
        svg = re.sub(r'class="lg-(\w+)" fill="#[0-9A-Fa-f]{6}"', lambda m: f'class="lg-{m.group(1)}" fill="{cols[m.group(1)]}"', svg)
        svg = re.sub(r'stroke="#[0-9A-Fa-f]{6}"', f'stroke="{cols["word"]}"', svg)
    return svg


def logo_src(ctx, kind, finish='full'):
    if ctx.mode == 'share':
        return 'data:image/svg+xml,' + urllib.parse.quote(logo_svg(kind, finish), safe='=:/,.-')
    suffix = '' if finish == 'full' else '-' + finish
    return f'{ctx.prefix}assets/brand/heart-{kind}{suffix}.svg'


def build_brand():
    d = os.path.join(SITE, 'assets', 'brand'); os.makedirs(d, exist_ok=True)
    for kind in LOGO_SIZES:
        for finish in FINISHES:
            suffix = '' if finish == 'full' else '-' + finish
            with open(os.path.join(d, f'heart-{kind}{suffix}.svg'), 'w', encoding='utf8') as f:
                f.write(logo_svg(kind, finish) + '\n')


def symbol_polys(steps=20):
    """The symbol path (absolute M/L/C/Z only) as polygons in its 200-unit box."""
    d = re.search(r'class="lg-mark"[^>]*\sd="([^"]+)"', read(os.path.join(SRC, 'brand', 'heart-symbol.svg'))).group(1)
    toks = re.findall(r'[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?', d)
    polys, cur, i, pos = [], [], 0, (0, 0)
    while i < len(toks):
        t = toks[i]; i += 1
        if t == 'M':
            if cur: polys.append(cur)
            pos = (float(toks[i]), float(toks[i + 1])); i += 2; cur = [pos]
        elif t == 'L':
            pos = (float(toks[i]), float(toks[i + 1])); i += 2; cur.append(pos)
        elif t == 'C':
            c = [float(x) for x in toks[i:i + 6]]; i += 6
            p0, p1, p2, p3 = pos, (c[0], c[1]), (c[2], c[3]), (c[4], c[5])
            for k in range(1, steps + 1):
                u = k / steps; v = 1 - u
                cur.append((v**3*p0[0] + 3*v*v*u*p1[0] + 3*v*u*u*p2[0] + u**3*p3[0],
                            v**3*p0[1] + 3*v*v*u*p1[1] + 3*v*u*u*p2[1] + u**3*p3[1]))
            pos = p3
        elif t == 'Z':
            if cur: polys.append(cur)
            cur = []
    if cur: polys.append(cur)
    return polys


def draw_icon(size, maskable=False, bleed=False):
    """Ivory symbol on Heart Blue, the guide's reversed finish. bleed: square tile for iOS, which rounds it."""
    S = 8; N = size * S
    im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if maskable or bleed:   # full-bleed square: the launcher applies its own mask
        d.rectangle([0, 0, N, N], fill=HEART_BLUE + (255,))
    else:
        d.rounded_rectangle([0, 0, N - 1, N - 1], radius=N * 0.22, fill=HEART_BLUE + (255,))
    w = (0.56 if maskable else 0.68) * N; s = w / 200; h = 163.6 * s
    ox, oy = (N - w) / 2, (N - h) / 2
    mask = Image.new('L', (N, N), 0)
    for poly in symbol_polys():             # even-odd: the e's counter cuts through
        m = Image.new('L', (N, N), 0)
        ImageDraw.Draw(m).polygon([(ox + x * s, oy + y * s) for x, y in poly], fill=255)
        mask = ImageChops.logical_xor(mask.convert('1'), m.convert('1')).convert('L')
    im.paste(IVORY + (255,), (0, 0), mask)
    return im.resize((size, size), Image.LANCZOS)


def build_icons():
    d = SITE
    draw_icon(180, bleed=True).convert('RGB').save(os.path.join(d, 'apple-touch-icon.png'))
    draw_icon(192).save(os.path.join(d, 'icon-192.png'))
    draw_icon(512).save(os.path.join(d, 'icon-512.png'))
    draw_icon(512, maskable=True).save(os.path.join(d, 'icon-maskable-512.png'))
    draw_icon(48).save(os.path.join(d, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])
    sym = logo_svg('symbol', 'reversed')
    inner = sym[sym.index('<path'):sym.rindex('</svg>')]
    with open(os.path.join(d, 'favicon.svg'), 'w') as f:
        f.write('<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><rect width="64" height="64" rx="14" fill="#324592"/>'
                f'<g transform="translate(10.24 14.2) scale(.2176)">{inner}</g></svg>\n')


# ---------------------------------------------------------------- pages
def read(p):
    with open(p, encoding='utf8') as f:
        return f.read()


def load_page(name):
    raw = read(os.path.join(SRC, 'pages', name + '.html'))
    m = re.match(r'\s*<!--meta\s*(\{.*?\})\s*-->', raw, re.S)
    meta = json.loads(m.group(1)); meta['name'] = name
    meta['body'] = raw[m.end():]
    meta['slug'] = '' if name == 'home' else name + '/'
    return meta


def attrs(s):
    return dict(re.findall(r'([\w-]+)(?:="([^"]*)")?', s))


class Ctx:
    def __init__(self, cfg, mode, page=None):
        self.cfg, self.mode, self.page = cfg, mode, page
        self.prefix = '' if (page is None or page['name'] == 'home' or mode == 'share') else '../'
        if page is not None and page['name'] == '404':
            self.prefix = cfg['site_url_path']
        self.used = []

    def link(self, target):
        name, _, frag = target.partition('#')
        if self.mode == 'share':
            if frag:
                return '#' + frag
            return '#top' if name == 'home' else '#p-' + name
        path = self.prefix + ('' if name == 'home' else name + '/')
        if path == '':
            path = './'
        return path + ('#' + frag if frag else '')

    # The one-file version is opened in previewers (WhatsApp, Files, the Claude app) that run
    # no JavaScript and block every link tap, so a #fragment link there does nothing. Its pages
    # switch instead with a radio button per page and <label for> buttons: a form control
    # works in any viewer that can show the page.
    def a(self, target, inner, cls='', extra=''):
        c = f' class="{cls}"' if cls else ''
        if self.mode == 'share':
            return f'<label{c} for="go-{target.partition("#")[0]}"{extra}>{inner}</label>'
        return f'<a{c} href="{self.link(target)}"{extra}>{inner}</a>'

    def img(self, a):
        iid = a['src']; alt, _, _ = IMAGES[iid]
        w, h = dims(iid)
        self.used.append(iid)
        cls = f' class="{a["class"]}"' if 'class' in a else ''
        style = f' style="object-position:{a["pos"]}"' if 'pos' in a else ''
        alt = '' if 'decor' in a else esc(alt)
        if self.mode == 'share':
            sw = int(a.get('share', '900'))
            return (f'<img src="{inline_webp(iid, sw)}" width="{w}" height="{h}" alt="{alt}"{cls}{style} decoding="async">')
        ws = widths_for(iid)
        srcset = ', '.join(f'{self.prefix}assets/img/{iid}-{x}.webp {x}w' for x in ws)
        mid = [x for x in ws if x >= 1080] or ws[-1:]
        sizes = a.get('sizes', '100vw')
        load = ' fetchpriority="high"' if 'eager' in a else ' loading="lazy"'
        return (f'<img src="{self.prefix}assets/img/{iid}-{mid[0]}.webp" srcset="{srcset}" sizes="{sizes}" '
                f'width="{w}" height="{h}" alt="{alt}"{cls}{style}{load} decoding="async">')

    def render(self, body):
        body = re.sub(r'<x-img ([^>]*)></x-img>', lambda m: self.img(attrs(m.group(1))), body)
        if self.mode == 'share':
            # links to other pages become page buttons (see Ctx.a); links within a page
            # (the corridor list) become plain rows, as the sections follow right below
            body = re.sub(r'<a\b([^>]*?)\shref="@([\w-]+)(?:#[\w-]+)?"([^>]*)>(.*?)</a>',
                          lambda m: f'<label{m.group(1)} for="go-{m.group(2)}"{m.group(3)}>{m.group(4)}</label>', body, flags=re.S)
            body = re.sub(r'<a href="#[\w-]+">(.*?)</a>', r'<span class="row">\1</span>', body, flags=re.S)
        body = re.sub(r'href="@([\w-]+(?:#[\w-]+)?)"', lambda m: f'href="{self.link(m.group(1))}"', body)
        body = re.sub(r'<x-icon (\w[\w-]*)></x-icon>', lambda m: icon(m.group(1)), body)
        body = body.replace('<x-endorse></x-endorse>', endorse(self))
        cfg = self.cfg
        rep = {
            '{{SITE_URL}}': cfg['site_url'],
            '{{WA_SHARE}}': wa_share(cfg, self.page),
            '{{CONTACT}}': contact_html(cfg),
            '{{YEAR}}': str(datetime.date.today().year),
        }
        for k, v in rep.items():
            body = body.replace(k, v)
        body = re.sub(r'<x-only (site|share)>(.*?)</x-only>',
                      lambda m: m.group(2) if m.group(1) == self.mode else '', body, flags=re.S)
        return body


def wa_share(cfg, page):
    url = cfg['site_url'] + (page['slug'] if page and page.get('slug') else '')
    title = page['share'] if page and page.get('share') else 'The Heart of Creative Excellence: Gauteng\'s creative economy, in one place.'
    from urllib.parse import quote
    return 'https://wa.me/?text=' + quote(f'{title} {url}')


def contact_html(cfg):
    parts = []
    if cfg.get('whatsapp_number'):
        n = re.sub(r'\D', '', cfg['whatsapp_number'])
        parts.append(f'<a class="btn btn--gold" href="https://wa.me/{n}">{icon("chat")}Message us on WhatsApp</a>')
    if cfg.get('contact_email'):
        parts.append(f'<a class="btn btn--line" href="mailto:{esc(cfg["contact_email"])}">{icon("mail")}{esc(cfg["contact_email"])}</a>')
    if parts:
        return '<div class="actions">' + ''.join(parts) + '</div>'
    return ('<p class="note note--quiet">The programme\'s official contact details will be published here at launch. '
            'Until then, share this site with anyone who should know about it.</p>')


ICONS = {
 'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
 'pin': '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
 'calendar': '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 'spark': '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
 'users': '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-6 6.5-6s5.9 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c2 .8 3.2 2.8 3.5 5.6"/>',
 'briefcase': '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>',
 'store': '<path d="M4 9.5V20h16V9.5M3 4h18l-1.5 5.5H4.5Z"/><path d="M9.5 20v-5.5h5V20"/>',
 'learn': '<path d="M2.5 9 12 4.5 21.5 9 12 13.5Z"/><path d="M6.5 11v5c1.5 1.6 3.4 2.5 5.5 2.5s4-.9 5.5-2.5v-5M21.5 9v5"/>',
 'heart': '<path d="M12 20.5 4.4 13a4.8 4.8 0 0 1 6.8-6.8l.8.8.8-.8a4.8 4.8 0 0 1 6.8 6.8Z"/>',
 'chat': '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.3 7.4L3.5 20.5l1.6-4.5A8.4 8.4 0 1 1 20.5 11.6Z"/>',
 'mail': '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.8 6.5 8.2 6.3 8.2-6.3"/>',
 'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
 'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
 'check': '<path d="m4.5 12.5 4.5 4.5L19.5 6.5"/>',
 'chart': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
 'shield': '<path d="M12 21s7.5-3.2 7.5-9.5V5.5L12 3 4.5 5.5v6C4.5 17.8 12 21 12 21Z"/><path d="m8.8 11.8 2.3 2.3 4.2-4.4"/>',
 'access': '<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5 12 10l7-1.5M12 10v4.5M12 14.5 8.5 21M12 14.5l3.5 6.5"/>',
 'share': '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12"/>',
 'map': '<path d="M9 4.5 3.5 6.5v13l5.5-2 6 2 5.5-2v-13l-5.5 2Z"/><path d="M9 4.5v13M15 6.5v13"/>',
 'layers': '<path d="M12 3.5 21.5 8.5 12 13.5 2.5 8.5Z"/><path d="m2.5 12.5 9.5 5 9.5-5M2.5 16.5l9.5 5 9.5-5"/>',
 'download': '<path d="M12 3.5V15M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 18.5v1A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-1"/>',
}


def icon(name, cls='i'):
    return (f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[name]}</svg>')


def brand(ctx, kind='horizontal', finish='full'):
    w, h = LOGO_SIZES[kind]
    img = f'<img class="brand__logo" src="{logo_src(ctx, kind, finish)}" width="{w}" height="{h}" alt="{{}}" decoding="async">'
    if ctx.mode == 'share':   # a page button, so the name goes on the image
        return ctx.a('home', img.format('The Heart of Creative Excellence, home'), f'brand brand--{kind}')
    return ctx.a('home', img.format(''), f'brand brand--{kind}', ' aria-label="The Heart of Creative Excellence, home"')


def header(ctx):
    cur = ctx.page['name'] if ctx.page else ''
    links = ''.join(
        f'<li><a href="{ctx.link(n)}"' + (' aria-current="page"' if n == cur else '') + f'>{esc(l)}</a></li>'
        for n, l in NAV)
    if ctx.mode == 'share':
        chips = ''.join(f'<li>{ctx.a(n, esc(l))}</li>' for n, l in [('home', 'Home')] + NAV)
        return (f'<header class="bar" id="bar"><div class="wrap bar__in">{brand(ctx)}'
                f'<a class="btn btn--gold btn--sm" href="{wa_share(ctx.cfg, None)}">{icon("share")}<span>Share</span></a></div>'
                f'<nav class="jump" aria-label="Pages"><ul>{chips}</ul></nav></header>')
    return (f'<header class="bar" id="bar"><div class="wrap bar__in">{brand(ctx)}'
            f'<nav class="nav" aria-label="Main"><ul>{links}</ul></nav>'
            '<details class="menu"><summary aria-label="Menu"><span class="menu__label">Menu</span><span class="menu__icon" aria-hidden="true"></span></summary>'
            f'<nav class="menu__sheet" aria-label="Main"><ul><li><a href="{ctx.link("home")}"' + (' aria-current="page"' if cur == 'home' else '') + f'>Home</a></li>{links}</ul>'
            f'<a class="btn btn--gold btn--block" href="{wa_share(ctx.cfg, ctx.page)}">{icon("share")}Share on WhatsApp</a></nav></details>'
            '</div></header>')


def footer(ctx):
    cfg = ctx.cfg
    links = ''.join(f'<li>{ctx.a(n, esc(l))}</li>' for n, l in NAV)
    concept =('<p class="foot__note">Concept website for the programme. The name, imagery and wording are proposals until approved by DSAC '
               'and Gauteng SACR. The logos are shown for that review and are to be replaced with the official logo pack before publication.</p>') if cfg.get('concept_notice') else ''
    live = ''
    if ctx.mode == 'share' and cfg.get('site_live'):
        live = f'<p><a href="{esc(cfg["site_url"])}">{esc(cfg["site_url"])}</a></p>'
    offline = ''
    if ctx.mode == 'site':
        offline = (f'<li><a href="{ctx.prefix}{cfg["share_file"]}" download>{icon("download")}Download the one-file version</a></li>')
    return (f'<footer class="foot">{endorse(ctx, foot=True)}<div class="foot__body"><div class="wrap foot__grid">'
            f'<div class="foot__brand">{brand(ctx, "stacked", "reversed")}'
            '<p class="foot__promise">Discover. Connect. Create. Grow.</p>'
            '<p>A three-year Gauteng Provincial Flagship Programme, 2026/27 to 2028/29, funded under the Department of Sport, Arts and '
            'Culture (DSAC) Provincial Flagship Grant Framework and delivered with the Gauteng Department of Sport, Arts, Culture and Recreation (SACR).</p>'
            f'{live}</div>'
            f'<nav aria-label="Footer"><h2 class="foot__h">Explore</h2><ul class="foot__links">{links}</ul></nav>'
            f'<div><h2 class="foot__h">Share</h2><ul class="foot__links">'
            f'<li><a href="{wa_share(cfg, ctx.page)}">{icon("chat")}Share on WhatsApp</a></li>{offline}'
            f'<li>{ctx.a("about#accessibility", icon("access") + "Accessibility")}</li>'
            f'<li>{ctx.a("about#privacy", icon("shield") + "Privacy")}</li></ul></div>'
            '</div><div class="wrap foot__base">'
            '<p>Photographs on this site are illustrative and do not show specific programme participants, venues or events.</p>'
            f'{concept}<p>© {datetime.date.today().year} Gauteng Provincial Flagship Creative Economy Programme.</p></div></div>'
            f'<img class="foot__mark" src="{logo_src(ctx, "symbol", "reversed")}" width="200" height="164" alt="" aria-hidden="true" decoding="async"></footer>')


def jsonld(cfg, page, pages_meta):
    base = cfg['site_url']
    url = base + page['slug']
    graph = [{
        '@type': 'WebSite', '@id': base + '#website', 'url': base, 'name': cfg['site_name'],
        'alternateName': ['Gauteng Creative Economy Hub', cfg['programme']],
        'inLanguage': cfg['lang'], 'description': pages_meta['home']['description'],
    }, {
        '@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': page['title'],
        'description': page['description'], 'inLanguage': cfg['lang'], 'isPartOf': {'@id': base + '#website'},
        'primaryImageOfPage': {'@type': 'ImageObject', 'url': f'{base}assets/og/{page["name"]}.jpg', 'width': 1200, 'height': 630},
        'about': {'@type': 'Thing', 'name': 'Creative economy of Gauteng, South Africa'},
        'spatialCoverage': {'@type': 'Place', 'name': 'Gauteng, South Africa'},
    }]
    if page['name'] != 'home':
        graph.append({'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': base},
            {'@type': 'ListItem', 'position': 2, 'name': page['label'], 'item': url}]})
    for extra in page.get('jsonld', []):
        graph.append(extra)
    return json.dumps({'@context': 'https://schema.org', '@graph': graph}, ensure_ascii=False, separators=(',', ':'))


def head(ctx, page, css_tag, pages_meta, font_tags, extra=''):
    cfg = ctx.cfg
    url = cfg['site_url'] + page['slug']
    og = f'{cfg["site_url"]}assets/og/{page["name"]}.jpg'
    hero_alt = IMAGES[page['hero']][0]
    # While the footer says this is a concept awaiting approval, ask search
    # engines not to list it. Turning concept_notice off at launch opens indexing.
    if page['name'] == '404' or cfg.get('concept_notice'):
        robots = 'noindex, follow'
    else:
        robots = 'index, follow, max-image-preview:large'
    canonical = '' if page['name'] == '404' else f'<link rel="canonical" href="{url}">\n'
    p = ctx.prefix
    icons = (f'<link rel="icon" href="{p}favicon.ico" sizes="48x48">\n<link rel="icon" href="{p}favicon.svg" type="image/svg+xml">\n'
             f'<link rel="apple-touch-icon" href="{p}apple-touch-icon.png">\n<link rel="manifest" href="{p}site.webmanifest">\n') if ctx.mode == 'site' else ''
    ld = '' if page['name'] == '404' else f'<script type="application/ld+json">{jsonld(cfg, page, pages_meta)}</script>\n'
    return f'''<!doctype html>
<html lang="{cfg["lang"]}" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(page["title"])}</title>
<meta name="description" content="{esc(page["description"])}">
<meta name="robots" content="{robots}">
{canonical}<meta name="theme-color" content="{cfg["theme_color"]}">
<meta name="color-scheme" content="light">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="application-name" content="{esc(cfg["short_name"])}">
<meta name="apple-mobile-web-app-title" content="{esc(cfg["short_name"])}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="geo.region" content="ZA-GP">
<meta name="geo.placename" content="Gauteng">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{esc(cfg["site_name"])}">
<meta property="og:locale" content="{cfg["locale"]}">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{esc(page.get("og_title", page["title"]))}">
<meta property="og:description" content="{esc(page["description"])}">
<meta property="og:image" content="{og}">
<meta property="og:image:secure_url" content="{og}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{esc(hero_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(page.get("og_title", page["title"]))}">
<meta name="twitter:description" content="{esc(page["description"])}">
<meta name="twitter:image" content="{og}">
<meta name="twitter:image:alt" content="{esc(hero_alt)}">
{icons}{font_tags}{css_tag}
{ld}{extra}</head>'''


def font_face_css(urls):
    return (f'@font-face{{font-family:"Playfair Display";src:url({urls[0]}) format("woff2");font-weight:400 900;font-style:normal;font-display:swap}}'
            f'@font-face{{font-family:"Playfair Display";src:url({urls[1]}) format("woff2");font-weight:400 900;font-style:italic;font-display:swap}}'
            f'@font-face{{font-family:"Inter";src:url({urls[2]}) format("woff2");font-weight:100 900;font-style:normal;font-display:swap}}')

FONT_FILES = ['playfair-display-latin-wght-normal.woff2', 'playfair-display-latin-wght-italic.woff2', 'inter-latin-wght-normal.woff2']


def minify_css(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    css = re.sub(r'\s+', ' ', css)
    # never touch spaces around ":" (".a :focus" differs from ".a:focus") or "+"/"-" (calc)
    css = re.sub(r'\s*([{};,>])\s*', r'\1', css)
    css = css.replace(';}', '}')
    return css.strip()


SW_REGISTER = ('<script>if("serviceWorker"in navigator&&location.protocol==="https:")'
               'addEventListener("load",function(){navigator.serviceWorker.register("{p}sw.js")})</script>')


def build(site_url=None):
    cfg = json.loads(read(os.path.join(SRC, 'config.json')))
    if site_url:
        cfg['site_url'] = site_url
    if not cfg['site_url'].endswith('/'):
        cfg['site_url'] += '/'
    from urllib.parse import urlparse
    cfg['site_url_path'] = urlparse(cfg['site_url']).path or '/'

    if os.path.isdir(SITE):
        for n in os.listdir(SITE):
            if n == 'assets':
                for sub in os.listdir(os.path.join(SITE, 'assets')):
                    if sub != 'img':
                        shutil.rmtree(os.path.join(SITE, 'assets', sub))
                continue
            pth = os.path.join(SITE, n)
            shutil.rmtree(pth) if os.path.isdir(pth) else os.remove(pth)
    os.makedirs(os.path.join(SITE, 'assets', 'fonts'), exist_ok=True)
    os.makedirs(os.path.join(SITE, 'assets', 'css'), exist_ok=True)
    os.makedirs(os.path.join(SITE, 'assets', 'og'), exist_ok=True)

    build_images(); build_icons(); build_logos(); build_brand()
    for f in FONT_FILES:
        shutil.copy(os.path.join(SRC, 'fonts', f), os.path.join(SITE, 'assets', 'fonts', f))
    for f in ('OFL-PlayfairDisplay.txt', 'OFL-Inter.txt'):
        shutil.copy(os.path.join(SRC, 'fonts', f), os.path.join(SITE, 'assets', 'fonts', f))

    css_src = minify_css(read(os.path.join(SRC, 'styles.css')))
    site_css = font_face_css([f'../fonts/{f}' for f in FONT_FILES]) + css_src
    h = hashlib.sha256(site_css.encode()).hexdigest()[:10]
    css_name = f'styles.{h}.css'
    with open(os.path.join(SITE, 'assets', 'css', css_name), 'w', encoding='utf8') as f:
        f.write(site_css)

    pages = {n: load_page(n) for n in PAGES}
    pages['404'] = load_page('404')

    # share images (Open Graph)
    for n, p in pages.items():
        og_crop(p['hero']).save(os.path.join(SITE, 'assets', 'og', f'{n}.jpg'), quality=82, optimize=True, progressive=True)
    shutil.copy(os.path.join(SITE, 'assets', 'og', 'home.jpg'), os.path.join(ROOT, 'og-image.jpg'))

    used_all = {}
    for n, p in pages.items():
        ctx = Ctx(cfg, 'site', p)
        pre = ctx.prefix
        font_tags = ''.join(f'<link rel="preload" href="{pre}assets/fonts/{f}" as="font" type="font/woff2" crossorigin>\n'
                            for f in (FONT_FILES[0], FONT_FILES[2]))
        css_tag = f'<link rel="stylesheet" href="{pre}assets/css/{css_name}">'
        body = ctx.render(p['body'])
        used_all[n] = ctx.used
        if p.get('faq'):   # FAQPage built from the questions shown on the page
            strip = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s)).strip()
            qa = re.findall(r'<details><summary>(.*?)</summary><div>(.*?)</div></details>', body, re.S)
            p['jsonld'] = p.get('jsonld', []) + [{'@type': 'FAQPage', 'mainEntity': [
                {'@type': 'Question', 'name': html.unescape(strip(q)),
                 'acceptedAnswer': {'@type': 'Answer', 'text': html.unescape(strip(a))}} for q, a in qa]}]
        doc = (head(ctx, p, css_tag, pages, font_tags) +
               f'\n<body class="pg-{n}">\n<a class="skip" href="#main">Skip to content</a>\n{header(ctx)}\n'
               f'<main id="main">\n{body}\n</main>\n{footer(ctx)}\n' +
               ('' if n == '404' else SW_REGISTER.replace('{p}', pre)) + '\n</body>\n</html>\n')
        out = os.path.join(SITE, p['slug'], 'index.html') if n not in ('home', '404') else os.path.join(SITE, 'index.html' if n == 'home' else '404.html')
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(out, 'w', encoding='utf8') as f:
            f.write(doc)

    # every image once across the eight pages
    flat = [i for n in PAGES for i in used_all[n]]
    dup = sorted({i for i in flat if flat.count(i) > 1}); missing = sorted(set(IMAGES) - set(flat))
    if dup or missing:
        print('WARNING images used twice:', dup, 'unused:', missing)

    today = datetime.date.today().isoformat()
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    for n in PAGES:
        p = pages[n]
        sm.append(f'<url><loc>{cfg["site_url"]}{p["slug"]}</loc><lastmod>{today}</lastmod>')
        for iid in used_all[n]:
            sm.append(f'<image:image><image:loc>{cfg["site_url"]}assets/img/{iid}-{widths_for(iid)[-1]}.webp</image:loc></image:image>')
        sm.append('</url>')
    sm.append('</urlset>')
    with open(os.path.join(SITE, 'sitemap.xml'), 'w') as f:
        f.write('\n'.join(sm) + '\n')
    with open(os.path.join(SITE, 'robots.txt'), 'w') as f:
        f.write(f'User-agent: *\nAllow: /\n\nSitemap: {cfg["site_url"]}sitemap.xml\n')

    manifest = {
        'name': cfg['site_name'] + ' | Gauteng Creative Economy', 'short_name': cfg['short_name'],
        'description': pages['home']['description'], 'lang': cfg['lang'], 'dir': 'ltr',
        'start_url': './', 'scope': './', 'id': './', 'display': 'standalone',
        'background_color': cfg['background_color'], 'theme_color': cfg['theme_color'],
        'categories': ['entertainment', 'lifestyle', 'business'],
        'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                  {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                  {'src': 'icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}],
    }
    with open(os.path.join(SITE, 'site.webmanifest'), 'w') as f:
        json.dump(manifest, f, indent=1)

    precache = ['./', *[n + '/' for n in PAGES if n != 'home'], f'assets/css/{css_name}',
                *[f'assets/fonts/{x}' for x in FONT_FILES], 'icon-192.png', 'favicon.svg',
                'assets/brand/heart-horizontal.svg', 'assets/brand/heart-stacked-reversed.svg', 'assets/brand/heart-symbol-reversed.svg']
    sw = read(os.path.join(SRC, 'sw.js'))
    assert '[/* __PRECACHE__ */]' in sw and '__VERSION__' in sw, 'sw.js placeholders missing'
    sw = sw.replace('__VERSION__', h).replace('[/* __PRECACHE__ */]', json.dumps(precache))
    with open(os.path.join(SITE, 'sw.js'), 'w') as f:
        f.write(sw)
    # Apache wants the 404 page as a path from the domain root, so a site in a
    # subfolder points at its own 404.html.
    base_path = re.sub(r'^https?://[^/]+', '', cfg['site_url']) or '/'
    with open(os.path.join(SITE, '.htaccess'), 'w') as f:
        f.write(read(os.path.join(SRC, 'htaccess.txt')).replace('ErrorDocument 404 /404.html', f'ErrorDocument 404 {base_path}404.html'))

    build_share(cfg, pages, css_src)
    shutil.copy(os.path.join(ROOT, cfg['share_file']), os.path.join(SITE, cfg['share_file']))
    print('site:', SITE)
    print('share file:', os.path.join(ROOT, cfg['share_file']), round(os.path.getsize(os.path.join(ROOT, cfg['share_file'])) / 1e6, 2), 'MB')


def build_share(cfg, pages, css_src):
    """One self-contained file: every page as a chapter, no JavaScript."""
    fonts = []
    for f in FONT_FILES:
        with open(os.path.join(SRC, 'fonts', f), 'rb') as fh:
            fonts.append('data:font/woff2;base64,' + base64.b64encode(fh.read()).decode())
    # Home is the page itself; every other page is a layer over it that opens at its top,
    # shown by its radio button (see Ctx.a). Going back to Home finds it where it was left.
    label = {'home': 'Home', **dict(NAV)}
    others = [n for n in PAGES if n != 'home']
    css = (font_face_css(fonts) + css_src +
           ','.join(f'#go-{n}:checked~main #p-{n}' for n in others) + '{display:block}\n' +
           ','.join(f'#go-{n}:checked~.bar .jump label[for="go-{n}"]' for n in PAGES) +
           '{background:var(--blue);color:#fff;box-shadow:none}\n' +
           ','.join(f'#go-{n}:focus-visible~.bar .jump label[for="go-{n}"]' for n in PAGES) +
           '{outline:3px solid var(--blue);outline-offset:3px}\n')
    home = dict(pages['home'])
    ctx = Ctx(cfg, 'share', home)
    radios = ''.join(f'<input class="go" type="radio" name="go" id="go-{n}" aria-label="{label[n]} page" autocomplete="off"'
                     + (' checked' if n == 'home' else '') + '>' for n in PAGES)
    chapters = []
    for i, n in enumerate(PAGES):
        p = pages[n]; c = Ctx(cfg, 'share', p)
        body = c.render(p['body'])
        if n != 'home':
            body = re.sub(r'<h1\b', '<h2 data-h1', body).replace('</h1>', '</h2>')
            nxt = PAGES[(i + 1) % len(PAGES)]
            more = (c.a(nxt, f'<span class="next__k">Next</span><span class="next__t">{label[nxt]}</span>{icon("arrow")}', 'next')
                    + c.a('home', 'Back to Home', 'link')) if nxt != 'home' else \
                c.a('home', f'<span class="next__k">Back to the start</span><span class="next__t">Home</span>{icon("arrow")}', 'next')
            body = (f'<div class="chapter" id="p-{n}">\n{body}\n'
                    f'<nav class="chapter__end on-night" aria-label="Keep exploring"><div class="wrap">{more}</div></nav>\n</div>')
        chapters.append(body)
    doc = (head(ctx, home, f'<style>{css}</style>', pages, '') +
           f'\n<body class="pg-home is-share" id="top">\n<a class="skip" href="#main">Skip to content</a>\n{radios}\n{header(ctx)}\n'
           f'<main id="main">\n' + '\n'.join(chapters) + f'\n</main>\n{footer(ctx)}\n</body>\n</html>\n')
    with open(os.path.join(ROOT, cfg['share_file']), 'w', encoding='utf8') as f:
        f.write(doc)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--site-url', help='public address of the site, ending in /')
    a = ap.parse_args()
    build(a.site_url)
