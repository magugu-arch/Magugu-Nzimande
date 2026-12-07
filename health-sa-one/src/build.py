"""Build the single-file Health SA One concept app.

Usage:
    python3 -I build.py <out_dir> [--site-url https://host/path/] [--app-url https://link]
        [--pwa] [--out-name Health_SA_One_Concept_App.html] [--viewer-host NAME]

Reads the 40 photographs prepared by prepare_photos.py (../photos), re-encodes
each as WebP (which drops camera and editing metadata), records its details,
and inlines everything — styles, script, images and metadata — into one
self-contained HTML file that works offline.

--site-url fills the canonical, Open Graph and structured-data URLs (where the
page will be hosted); --app-url is the link the app offers for WhatsApp and
"copy link"; --pwa writes the installable-app files beside the page (hosted
site build); --viewer-host names the global an embedding viewer exposes.

Run prerender.js on the output afterwards so every screen reads fully when
JavaScript is off (iPhone Files and WhatsApp document previews).
"""
import argparse
import base64
import datetime as dt
import html
import io
import json
import pathlib
import re
import shutil
import sys
import urllib.parse

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
PHOTOS = HERE.parent / "photos"

SCREENS = {
    "home": "Home", "find-care": "Find care", "appointments": "Appointments", "my-health": "My Health",
    "more": "More", "medicines": "Medicines", "messages": "Messages", "family": "Family",
    "health-info": "Health information", "help": "Help & feedback", "health-workers": "For health workers",
    "about": "About this concept", "image-library": "Image library",
}
# Places the script shows a photo (sheets), beyond the screens' own markup.
SHEET_USES = {
    "01": ["About-this-concept sheet"], "02": ["facility sheet"], "05": ["link preview image"],
    "06": ["facility sheet"], "07": ["Care plans sheet"], "10": ["facility sheet"], "12": ["facility sheet"],
    "13": ["My Health sign-in sheet"], "15": ["facility sheet"], "16": ["Results sheet"],
    "18": ["topic sheet"], "19": ["WhatsApp help sheet"], "20": ["topic sheet"], "24": ["topic sheet"],
    "25": ["topic sheet"], "26": ["topic sheet"], "27": ["topic sheet"], "30": ["facility sheet"],
    "31": ["topic sheet"], "33": ["topic sheet"], "35": ["topic sheet"],
}
# Where to anchor the crop (CSS background-position) when a photo is shown
# in a frame of a different shape; the default keeps faces in view.
FOCUS = {"01": "50% 28%", "03": "50% 30%", "06": "50% 45%", "12": "45% 30%", "14": "40% 30%",
         "18": "40% 30%", "19": "50% 30%", "20": "45% 30%", "22": "45% 28%", "26": "50% 25%",
         "32": "50% 30%", "35": "50% 30%", "36": "50% 30%"}
HERO = {"01", "05", "22"}  # shown wide: keep more pixels


def encode(path):
    im = Image.open(path).convert("RGB")
    edge = 1400 if path.stem[-2:] in HERO else 1000
    im.thumbnail((edge, edge), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=70, method=6)  # no exif/icc/xmp passed: metadata dropped
    return buf.getvalue(), im.size


def uses_in(body):
    """Screen titles each data-ph placeholder sits in, from the markup itself."""
    out = {}
    marks = [(m.start(), m.group(1)) for m in re.finditer(r'<section class="screen" id="s-([\w-]+)"', body)]
    for m in re.finditer(r'data-ph="(\d{2})"', body):
        sec = [s for pos, s in marks if pos < m.start()]
        if sec:
            out.setdefault(m.group(1), [])
            t = SCREENS[sec[-1]]
            if t not in out[m.group(1)]:
                out[m.group(1)].append(t)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out_dir")
    ap.add_argument("--site-url", default="https://example.com/health-sa-one/")
    ap.add_argument("--app-url", default="")
    ap.add_argument("--pwa", action="store_true")
    ap.add_argument("--out-name", default="Health_SA_One_Concept_App.html")
    ap.add_argument("--viewer-host", default="")
    a = ap.parse_args()
    out_dir = pathlib.Path(a.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    site_url = a.site_url if a.site_url.endswith("/") else a.site_url + "/"
    app_url = a.app_url
    build_date = dt.date.today().isoformat()

    info = json.loads((PHOTOS / "photos.json").read_text("utf8"))
    if len(info["photos"]) != 40:
        sys.exit(f"expected 40 photographs, found {len(info['photos'])}")
    head = (HERE / "head.html").read_text("utf8")
    body = (HERE / "body.html").read_text("utf8")
    css = (HERE / "styles.css").read_text("utf8")
    js = (HERE / "app.js").read_text("utf8")
    screen_uses = uses_in(body)

    assets, asset_css = [], []
    for p in info["photos"]:
        n = p["id"]
        data, (w, h) = encode(PHOTOS / f"hsa-{n}.jpg")
        where = screen_uses.get(n, []) + SHEET_USES.get(n, [])
        where.append("Image library")
        hires = p["source"].startswith("IMG_")
        assets.append({
            "id": n, "title": p["title"], "alt": p["title"].rstrip("."),
            "use": " · ".join(where),
            "source": (p["source"].split(" ")[0] + " (user upload, higher resolution)") if hires else "Briefing document (embedded image)",
            "srcWidth": p["srcWidth"], "srcHeight": p["srcHeight"], "width": w, "height": h,
            "format": "image/webp", "bytes": len(data), "aiGenerated": True,
        })
        pos = FOCUS.get(n, "50% 36%")
        asset_css.append(f".a{n}{{background-image:url(data:image/webp;base64,{base64.b64encode(data).decode('ascii')});background-position:{pos}}}")
    A = {x["id"]: x for x in assets}

    manifest = {
        "name": "Health SA One — concept image library",
        "brief": info["brief"],
        "generated": build_date,
        "note": info["note"],
        "assets": assets,
    }
    manifest_json = json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    json_ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebApplication", "@id": site_url + "#app", "name": "Health SA One (concept)", "url": site_url,
                "description": "Concept prototype of one patient-facing front door for public health services in South Africa. Sample data only.",
                "disambiguatingDescription": "A working concept by LegacyLeverage Creative Agency. Not an official National Department of Health product or service.",
                "applicationCategory": "HealthApplication", "operatingSystem": "Android, iOS, any modern browser",
                "browserRequirements": "Any current browser. Reads fully without JavaScript.",
                "inLanguage": "en-ZA", "isAccessibleForFree": True, "creativeWorkStatus": "Concept",
                "creator": {"@type": "Organization", "name": "LegacyLeverage Creative Agency"},
                "dateCreated": "2026-12-07", "dateModified": build_date, "image": site_url + "og-image.jpg",
            },
            {
                "@type": "ImageGallery", "name": "Health SA One concept photographs", "isPartOf": {"@id": site_url + "#app"},
                "description": info["note"], "numberOfItems": len(assets),
                "hasPart": [{
                    "@type": "ImageObject", "identifier": f"ASSET {x['id']}", "name": x["title"], "description": x["alt"],
                    "width": x["width"], "height": x["height"], "encodingFormat": "image/webp",
                    "creditText": "AI-generated concept visual", "contentLocation": "Embedded in this page",
                } for x in assets],
            },
        ],
    }
    json_ld_text = json.dumps(json_ld, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    def ph(m):
        n = m.group(1)
        x = A[n]
        before = body_text[max(0, m.start() - 300):m.start()]
        tag = "" if re.search(r'<button class="fac[^>]*>\s*$', before) else '<b class="tag-ai" aria-hidden="true">AI concept</b>'
        return f'<i class="ph a{n}" role="img" aria-label="{html.escape(x["alt"], quote=True)} (AI-generated concept image)">{tag}</i>'
    body_text = body
    body = re.sub(r'<i data-ph="(\d{2})"></i>', ph, body)
    if "data-ph=" in body:
        sys.exit("a photo placeholder was not filled")

    library = "\n".join(
        f'<a class="lib-i press" href="#image-library" data-asset="{x["id"]}">'
        f'<i class="ph a{x["id"]}" role="img" aria-label="{html.escape(x["alt"], quote=True)} (AI-generated concept image)"></i>'
        f'<div class="lc"><b>ASSET {x["id"]}</b><span>{html.escape(x["title"])}</span>'
        f'<dl><dt>Used in</dt><dd>{html.escape(x["use"])}</dd><dt>Source</dt><dd>{html.escape(x["source"])}, '
        f'{x["srcWidth"]}×{x["srcHeight"]} px; embedded at {x["width"]}×{x["height"]} WebP</dd></dl></div></a>'
        for x in assets)

    icon = HERE / "pwa" / "apple-touch-icon.png"
    # Inter (SIL OFL 1.1) with optical-size and weight axes, for Android and
    # Windows; Apple devices use San Francisco, listed first in --font.
    inter = base64.b64encode((HERE / "fonts" / "inter-latin-opsz-normal.woff2").read_bytes()).decode("ascii")
    fonts = (
        '@font-face{font-family:"Inter var";font-style:normal;font-weight:100 900;font-display:swap;'
        f'src:url(data:font/woff2;base64,{inter}) format("woff2");'
        "unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,"
        "U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}"
    )
    share = "Health SA One — a concept app for public health services (sample data, not an official service)" + (f"\n{app_url}" if app_url else "")
    page = (
        head.replace("__FONTS__", fonts).replace("__STYLES__", css).replace("__ASSET_CSS__", "\n".join(asset_css))
            .replace("__APPLE_TOUCH_ICON__", base64.b64encode(icon.read_bytes()).decode("ascii"))
            .replace("__JSON_LD__", json_ld_text)
            .replace("__PWA_LINKS__", '<link rel="manifest" href="manifest.webmanifest">' if a.pwa else "")
        + "\n"
        + body.replace("__ASSET_MANIFEST__", manifest_json).replace("__LIBRARY__", library).replace("__APP_JS__", js)
    )
    page = (page.replace("__SITE_URL__", site_url).replace("__BUILD_DATE__", build_date)
                .replace("__APP_URL_TEXT__", html.escape(app_url) if app_url else "the hosted app link")
                .replace("__APP_URL__", app_url)
                .replace("__WA_HREF__", "https://wa.me/?text=" + urllib.parse.quote(share))
                .replace("__APP_LINK_HIDDEN__", "" if app_url else "hidden")
                .replace("'__PWA__'", "'on'" if a.pwa else "'off'")
                .replace("'__VIEWER_HOST__'", repr(a.viewer_host)))
    left = sorted(set(re.findall(r"__[A-Z_]+__", page)))
    if left:
        sys.exit(f"unfilled placeholders: {left}")
    out = out_dir / a.out_name
    out.write_text(page, "utf8")
    shutil.copyfile(HERE / "pwa" / "og-image.jpg", out_dir / "og-image.jpg")
    total = sum(x["bytes"] for x in assets)
    print(f"wrote {out} ({out.stat().st_size / 1048576:.2f} MB; 40 images, {total / 1048576:.2f} MB WebP)")
    if a.pwa:
        for f in ("manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png"):
            shutil.copyfile(HERE / "pwa" / f, out_dir / f)
        print(f"wrote installable-app files to {out_dir}")


if __name__ == "__main__":
    main()
