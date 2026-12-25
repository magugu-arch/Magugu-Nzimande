"""Pages, menu and photographs that open with no script and no change of address.  Single file only.

Chat, mail and preview apps show a file without running its script, and many show it in a frame or refuse to
follow a link. A plain #link then does nothing, or puts the app's own page in place of the site. A label is
different: a press on one only ticks a control in the page, which no viewer has a reason to stop. So every link
to a place in the site carries an empty label over it, each label ticks one hidden radio button, and the style
sheet shows the page that belongs to the button that is ticked.

    a, b   the visitor has just arrived: the page starts at its top. Two, so that a press on a link to the
           page already open still does something: it goes from a to b, or back, and returns to the top.
    m      the menu is open over the page.
    c      the menu has been closed again, and the page is where the visitor left it.

With nothing ticked the file is one long page, as before, so everything can still be read where no press is
passed on at all. The links under the labels stay as they are, for the keyboard and for browsers that run the
script; app.js takes everything here out of the page before it starts.
"""
import re

PAGES = {
    "home": "Home", "stories": "Stories", "music": "Music", "about": "About Paul", "events": "Events", "gallery": "Gallery",
    "press": "Press kit", "contact": "Contact", "book": "Book Paul", "partner": "Partner with Paul",
}
# Links to a part of a page open the page from that part on. The place is found in the page, so a section can move.
PARTS = {
    "intro": "home", "on-air": "home", "culture-list": "home", "stages": "about", "book-dj": "book",
    "stories-culture-files": "stories", "stories-origins": "stories", "stories-next-voice": "stories",
    "privacy": "policies", "cookies": "policies", "terms": "policies", "accessibility": "policies",
}
FRESH, HOLD = 60, 70  # how long that moment lasts, in milliseconds, and for how much of it the page has no height
NEXT = ["home", "stories", "music", "about", "events", "gallery", "press", "contact", "book", "partner"]


def _page(body: str, page: str) -> str:
    start = body.index(f'<div class="page" id="{page}"')
    return body[start:body.index("\n</div>\n", start)]


def _above(body: str, part: str) -> list[str]:
    """Selectors for what stands above a part in its page, and is left out when the page opens at that part."""
    page = PARTS[part]
    text = _page(body, page)
    at = text.index(f'id="{part}"')
    if page == "policies":
        n = text[:at].count('<section class="policy"') - 1
        return [] if n == 0 else [f"#{page}>.page-head", f"#{page} .policy:nth-of-type(-n+{n})"]
    if page == "stories":
        n = text[text.index('<ol class="series-list'):at].count("<li") - 1
        return [f"#{page}>.page-head"] + ([f"#{page} .series-list>li:nth-child(-n+{n})"] if n else [])
    n = len(re.findall(r"\n  <(?:section|header|div)\b", text[:at])) - 1
    if n < 1:
        raise SystemExit(f"views.py: #{part} is not a section of #{page} any more")
    return [f"#{page}>:nth-child(-n+{n})"]


def _label(target: str, cls: str = "") -> str:
    return f'<label class="tap{cls}" for="{target}"></label>'


def _cover(body: str, href: str, labels: str) -> str:
    """Puts labels inside every link to href, last, so that they lie over it."""
    pattern = re.compile(rf'(<a\b[^>]*\shref="#{re.escape(href)}"[^>]*>.*?)(</a>)', re.S)
    return pattern.sub(lambda m: m.group(1) + labels + m.group(2), body)


def _end(page: str, icons: dict[str, str]) -> str:
    """The foot of a page that is open on its own: where to go next, since the site's footer is not on show."""
    following = NEXT[(NEXT.index(page) + 1) % len(NEXT)] if page in NEXT else "home"
    row = f'<a class="btn btn-quiet" href="#home">{icons["left"]}<span>Home</span></a>' if "home" not in (page, following) else ""
    row += "" if "book" in (page, following) else f'<a class="btn btn-primary" href="#book">Book Paul {icons["ne"]}</a>'
    legal = " ".join(f'<a class="textlink" href="#{k}">{t}</a>' for k, t in (("privacy", "Privacy"), ("cookies", "Cookies"), ("terms", "Terms"), ("accessibility", "Accessibility")))
    return (
        f'\n  <div class="view-end f-ink"><div class="wrap"><p class="eyebrow">Next</p>'
        f'<a class="view-next" href="#{following}"><span>{PAGES[following]}</span>{icons["right"]}</a>'
        f'<div class="row">{row}</div><p class="foot-legal">{legal}</p></div></div>'
    )


def apply(body: str, icons: dict[str, str]) -> tuple[str, str]:
    """Returns the page with its labels and radio buttons, and the rules that go with them."""
    keys = [*PAGES, *PARTS]
    linked = set(re.findall(r'<a\b[^>]*\shref="#([a-z][a-z-]*)"', body)) - {"main", "menu", "closed", "stories-all"}
    if linked - set(keys):
        raise SystemExit(f"views.py: links with no view: {sorted(linked - set(keys))}")
    above = {part: _above(body, part) for part in PARTS}

    for page in [*PAGES, "policies"]:
        start = body.index(f'<div class="page" id="{page}"')
        end = body.index("\n</div>\n", start)
        body = body[:end] + _end(page, icons) + body[end:]
    for key in keys:
        body = _cover(body, key, _label(f"v-{key}-a") + _label(f"v-{key}-b", " tap-b"))
    views = ["start", *keys]
    body = _cover(body, "menu", "".join(_label(f"v-{k}-m", "" if k == "start" else " tap-b") for k in views))
    body = _cover(body, "closed", "".join(_label(f"v-{k}-c", "" if k == "start" else " tap-b") for k in views))

    # The photographs on the Gallery page open to the whole screen, and close on the next press.
    count = 0

    def zoom(m: re.Match) -> str:
        nonlocal count
        count += 1
        return f'{m.group(1)}<input class="v zoom" type="checkbox" id="z-{count}" aria-label="Show this photograph full screen" hidden>{m.group(2)}{_label(f"z-{count}", " tap-zoom")}{m.group(3)}'

    grid = body.index('<ul class="g-grid g-static')
    stop = body.index("</ul>", grid)
    body = body[:grid] + re.sub(r'(<li class="g-item[^"]*">)(<figure class="g-fig">.*?)(<figcaption)', zoom, body[grid:stop], flags=re.S) + body[stop:]

    radio = '<input class="v v-{s}{o}" type="radio" name="view" id="v-{k}-{s}" aria-label="{k}" hidden>'
    controls = "".join(radio.format(k=k, s=s, o="" if k == "start" else " v-on") for k in views for s in ("mc" if k == "start" else "abmc"))
    body = body.replace("<body>\n", "<body>\n" + controls + "\n", 1)

    css = []
    for key in keys:
        page = PARTS.get(key, key)
        states = {s: f"html:not(.js) #v-{key}-{s}:checked" for s in "abmc"}
        css.append(",".join(f"{sel}~main>#{page}" for sel in states.values()) + "{display:block!important}")
        if above.get(key):
            css.append(",".join(f"{sel}~main {part}" for sel in states.values() for part in above[key]) + "{display:none!important}")
            if page in ("policies", "stories"):  # these parts stand close together, so the first needs room under the bar
                css.append(",".join(f"{sel}~main #{page}>.f-cream" for sel in states.values()) + "{padding-top:calc(var(--nav-h) + env(safe-area-inset-top,0px) + 12px)}")
        if key == "book-dj":  # on a phone the picture beside the form comes first, and this link is to the form
            css.append("@media (max-width:899px){" + ",".join(f"{sel}~main .book-aside" for sel in states.values()) + "{display:none}" + ",".join(f"{sel}~main .book-main" for sel in states.values()) + "{padding-top:16px}}")
        # The browser remembers how far down a page was. For the first moment after a link is pressed the page has no
        # height, which puts it back at its top. Opening and closing the menu leaves it where it is. Each view has
        # a name of its own here, or a link from one part of a page to another would not start it again.
        for s in "ab":
            css.append(f"@keyframes top-{key}-{s}{{0%,{HOLD}%{{height:0;min-height:0;padding-block:0;border-width:0;overflow:hidden}}}}")
            css.append(f"{states[s]}~main>.page>*{{animation:top-{key}-{s} {FRESH}ms}}")
        # The link to the page just opened now ticks the other button.
        css.append(f'{states["a"]}~* .tap[for="v-{key}-b"],' + ",".join(f'{states[s]}~.topbar .tap[for="v-{key}-m"]' for s in "abc") + f',{states["m"]}~.menu-dlg .tap[for="v-{key}-c"]' + "{display:block}")
    return body, "\n".join(css)
