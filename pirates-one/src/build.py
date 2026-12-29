"""Build Pirates One.

Usage:
    python3 -I build.py <out_dir> [--site] [--out-name NAME] [--site-url URL]

Default: one self-contained HTML file (every photo, font and brand file
inlined), which works offline and can be sent as a file.
--site: a hosted build instead: index.html plus img/, a web app manifest,
a service worker and home-screen icons.

Inputs: ../photos/ (70 WebP photos + photos.json, from prepare_photos.py and
add_photos.py) and
../brand/ (club-supplied crest and kit photo; kept out of git). Without
brand files the app shows a labelled placeholder brand slot.

Run prerender.js on the output afterwards so the page reads fully with
JavaScript off (iPhone Files, WhatsApp document previews).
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

from PIL import Image, ImageDraw

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PHOTOS = ROOT / "photos"
BRAND = ROOT / "brand"


def b64(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def png_bytes(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def icon(size: int, crest) -> Image.Image:
    """Square app icon: the supplied crest on black, or a P1 placeholder."""
    im = Image.new("RGB", (size, size), (11, 11, 12))
    if crest is not None:
        c = crest.copy()
        inner = int(size * 0.82)
        c.thumbnail((inner, inner), Image.LANCZOS)
        im.paste(c, ((size - c.width) // 2, (size - c.height) // 2), c)
    else:
        d = ImageDraw.Draw(im)
        d.ellipse([size * .12, size * .12, size * .88, size * .88], outline=(244, 244, 242), width=max(2, size // 40))
        d.text((size * .36, size * .36), "P1", fill=(244, 244, 242))
    return im


def og_image(out: pathlib.Path, crest):
    src = Image.open(PHOTOS / "001.webp").convert("RGB")
    w, h = src.size
    th = round(w * 630 / 1200)
    og = src.crop((0, (h - th) // 2, w, (h - th) // 2 + th)).resize((1200, 630), Image.LANCZOS)
    grad = Image.linear_gradient("L").rotate(-90).resize((1200, 630))  # 255 on the left, 0 on the right
    og = Image.composite(Image.new("RGB", og.size, (11, 11, 12)), og, grad.point(lambda v: int(v * 0.6)))
    if crest is not None:
        c = crest.copy()
        c.thumbnail((220, 220), Image.LANCZOS)
        og.paste(c, (64, 630 - 64 - c.height), c)
    og.save(out / "og-image.jpg", "JPEG", quality=84, optimize=True, progressive=True)


def render(out: pathlib.Path, site: bool, site_url: str, app_url: str, download: str, use_brand: bool = True, use_kit: bool = True):
    """Return (page, brand, crest_img). In site mode, copies images into out/img/."""
    meta = json.loads((PHOTOS / "photos.json").read_text("utf8"))
    photos = meta["photos"]
    missing = [p["id"] for p in photos if not (PHOTOS / (p["id"] + ".webp")).exists()]
    if len(photos) < 60 or missing:
        sys.exit(f"photo library incomplete: {len(photos)} listed, missing files {missing}")

    crest_file, kit_file = BRAND / "crest.webp", BRAND / "kit.webp"
    crest_img = Image.open(BRAND / "crest.png").convert("RGBA") if use_brand and (BRAND / "crest.png").exists() else None

    css = []

    def url_for(path: pathlib.Path, rel: str, mime: str) -> str:
        if site:
            dest = out / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, dest)
            return rel
        return f"data:{mime};base64,{b64(path.read_bytes())}"

    club_photos = []  # club-branded twins of library photos (brand/photos/NNN.webp), kept out of git
    for p in photos:
        src = PHOTOS / (p["id"] + ".webp")
        if use_brand and (BRAND / "photos" / src.name).exists():
            src = BRAND / "photos" / src.name
            club_photos.append(p["id"])
        css.append(f".p{p['id']}{{--img:url({url_for(src, 'img/' + p['id'] + '.webp', 'image/webp')})}}")
    brand = {"crest": use_brand and crest_file.exists(), "kit": use_brand and use_kit and kit_file.exists()}
    if brand["crest"]:
        css.append(f".crest{{background-image:url({url_for(crest_file, 'img/crest.webp', 'image/webp')})}}")
    if brand["kit"]:
        css.append(f".pkit{{--img:url({url_for(kit_file, 'img/kit.webp', 'image/webp')})}}")

    faces = [("Barlow Condensed", "barlow-condensed-latin-600-normal.woff2", "600"),
             ("Barlow Condensed", "barlow-condensed-latin-700-normal.woff2", "700"),
             ("Barlow Condensed", "barlow-condensed-latin-800-normal.woff2", "800"),
             ("Inter", "inter-latin-wght-normal.woff2", "100 900")]
    fonts = "\n".join(
        f'@font-face{{font-family:"{fam}";src:url(data:font/woff2;base64,{b64((HERE / "fonts" / f).read_bytes())}) format("woff2");'
        f"font-style:normal;font-weight:{wt};font-display:swap}}" for fam, f, wt in faces)

    keys = ("id", "title", "section", "ratio", "width", "height", "bytes", "alt", "use", "flag",
            "placement", "camera", "lens", "prompt", "source")
    manifest = {
        "library": meta["library"], "model": meta["model"], "settings": meta.get("settings", ""),
        "status": meta["status"], "generated": dt.date.today().isoformat(), "count": len(photos), "brand": brand,
        "photos": [{k: p.get(k, "") for k in keys} for p in photos],
    }
    if brand["crest"]:
        manifest["brandFiles"] = [
            {"id": "crest", "title": "Club crest", "use": "Header, match cards, app icon", "note": "Supplied by the agency; used as supplied, not redrawn. Club approval needed."}]
    if brand["kit"]:
        manifest.setdefault("brandFiles", []).append(
            {"id": "kit", "title": "Away kit product photo", "use": "Official Shop", "note": "Supplied by the agency; cropped to the kit, no face. Confirm rights."})
    for pid in club_photos:
        for mp in manifest["photos"]:
            if mp["id"] == pid:  # say so on the photo itself, where a reviewer will look
                mp["flag"] = (mp["flag"] + " " if mp["flag"] else "") + "This build shows the club-branded version, which carries the supplied crest. Club approval needed."
        manifest.setdefault("brandFiles", []).append(
            {"id": "photo-" + pid, "title": f"Photo {pid}, club-branded version", "use": "Fan Moments",
             "note": "The club-branded version of this photo, carrying the supplied crest. Club approval needed."})
    manifest_json = json.dumps(manifest, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    build_json = json.dumps({"mode": "site" if site else "single", "appUrl": app_url, "download": download,
                             "built": dt.date.today().isoformat()}).replace("</", "<\\/")

    js_files = sorted((HERE / "js").glob("*.js"))
    js = "(() => {\n'use strict';\n" + "\n".join(f.read_text("utf8") for f in js_files) + "\n})();"

    head = (HERE / "head.html").read_text("utf8")
    body = (HERE / "body.html").read_text("utf8")
    if not brand["crest"]:  # no club artwork in this build: the crest spots in the page's own markup become the labelled slot too
        slot = '<span class="crest placeholder" role="img" aria-label="Club crest goes here (supplied artwork)"></span>'
        for spot in ('<span class="crest" role="img" aria-label="Orlando Pirates crest (club-supplied artwork)"></span>',
                     '<span class="crest" role="img" aria-label="Orlando Pirates crest"></span>'):
            assert body.count(spot) == 1, spot
            body = body.replace(spot, slot)
        assert body.count('<span class="crest"></span>') == 1
        body = body.replace('<span class="crest"></span>', '<span class="crest placeholder"></span>')
    styles = (HERE / "styles.css").read_text("utf8")
    page = (head.replace("__FONTS__", fonts).replace("__ASSET_CSS__", "\n".join(css)).replace("__STYLES__", styles)
            .replace("__ICON_64__", b64(png_bytes(icon(64, crest_img))))
            .replace("__ICON_180__", b64(png_bytes(icon(180, crest_img))))
            .replace("__PWA_LINKS__", '<link rel="manifest" href="manifest.webmanifest">' if site else "")
            .replace("__SITE_URL__", site_url)
            + "\n" + body.replace("__ASSET_MANIFEST__", manifest_json).replace("__BUILD__", build_json)
            .replace("__APP_URL__", html.escape(app_url)).replace("__APP_LINK_HIDDEN__", "" if app_url else "hidden")
            .replace("__APP_JS__", js))
    if "example.com" in site_url:  # no hosting address given: drop web-address metadata rather than ship a placeholder
        page = re.sub(r'\n<link rel="canonical"[^>]*>', "", page)
        page = re.sub(r'\n<meta property="og:url"[^>]*>', "", page)
        page = page.replace(site_url + "og-image.jpg", "og-image.jpg")
    left = sorted(set(re.findall(r"__[A-Z0-9_]+__", page)))
    if left:
        sys.exit(f"unfilled placeholders: {left}")
    if "example.com" in page:
        sys.exit("placeholder address left in the page")
    return page, brand, crest_img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out_dir")
    ap.add_argument("--site", action="store_true", help="hosted build: index.html, img/, manifest, service worker, icons, plus the single file to download")
    ap.add_argument("--out-name", default=None)
    ap.add_argument("--site-url", default="https://example.com/pirates-one/", help="where the build is hosted (canonical and preview-image URLs)")
    ap.add_argument("--no-brand", action="store_true", help="leave the club-supplied crest, kit photo and club-branded photos out, even when brand/ is on disk")
    ap.add_argument("--no-kit", action="store_true", help="leave the kit product photo out and keep the crest (the photo shows sponsor marks)")
    ap.add_argument("--app-url", default="", help="the shareable link to the hosted app, shown in the static preview and offered for sharing")
    a = ap.parse_args()
    out = pathlib.Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    site_url = a.site_url if a.site_url.endswith("/") else a.site_url + "/"
    app_url = a.app_url or (site_url if a.site and "example.com" not in site_url else "")
    single = "Pirates_One.html"
    if a.site:
        # The hosted build also carries the single file, so supporters can download it from the app.
        page, brand, crest_img = render(out, False, site_url, app_url, "", not a.no_brand, not a.no_kit)
        (out / single).write_text(page, "utf8")
        page, brand, crest_img = render(out, True, site_url, app_url, single, not a.no_brand, not a.no_kit)
        name = a.out_name or "index.html"
    else:
        page, brand, crest_img = render(out, False, site_url, app_url, "", not a.no_brand, not a.no_kit)
        name = a.out_name or single
    (out / name).write_text(page, "utf8")
    og_image(out, crest_img)
    if a.site:
        for f in ("manifest.webmanifest", "sw.js"):
            shutil.copyfile(HERE / "pwa" / f, out / f)
        icon(192, crest_img).save(out / "icon-192.png", optimize=True)
        icon(512, crest_img).save(out / "icon-512.png", optimize=True)
    size = (out / name).stat().st_size / 1048576
    print(f"wrote {out / name} ({size:.2f} MB) · brand files: crest={brand['crest']} kit={brand['kit']}"
          + (f" · plus {single} for download" if a.site else ""))


if __name__ == "__main__":
    main()
