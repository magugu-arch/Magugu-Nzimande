"""Collect the 40 Health SA One concept photographs into ../photos/.

Usage:
    python3 -I prepare_photos.py <briefing.docx> [--hires DIR]

The briefing document embeds the 40 numbered assets (ASSET 01-40) at about
1536 px, each with its caption as the image description. --hires points to a
folder of higher-resolution copies the user supplied (IMG_8488.png ...
IMG_8516.png). Each one is matched to the briefing asset it most resembles,
and used only if the match is close and unambiguous.

Writes photos/hsa-NN.jpg (long edge <= 1600 px, metadata stripped) and
photos/photos.json (number, title, source, original size).
"""
import argparse
import html
import io
import json
import pathlib
import re
import sys
import zipfile

from PIL import Image, ImageChops, ImageStat

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "photos"


def doc_assets(docx):
    z = zipfile.ZipFile(docx)
    rels = z.read("word/_rels/document.xml.rels").decode("utf8")
    rmap = {}
    for m in re.finditer(r"<Relationship\b[^>]*>", rels):
        tag = m.group(0)
        rid, tgt = re.search(r'Id="([^"]+)"', tag), re.search(r'Target="([^"]+)"', tag)
        if rid and tgt and tgt.group(1).startswith("media/"):
            rmap[rid.group(1)] = tgt.group(1)
    doc = z.read("word/document.xml").decode("utf8")
    text = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"</w:p>", "\n", doc)))
    numbered = {}
    for num, title in re.findall(r"ASSET (\d{2})\s+(.+)", text):
        numbered.setdefault(title.strip(), num)
    assets = {}
    for m in re.finditer(r'<wp:docPr[^>]*?descr="([^"]*)"[^>]*/>.*?r:embed="(rId\d+)"', doc, re.S):
        title = html.unescape(m.group(1)).strip()
        num = numbered.get(title)
        if num and num not in assets:
            assets[num] = (title, rmap[m.group(2)], z.read("word/" + rmap[m.group(2)]))
    return assets


def similarity(a, b):
    """Mean absolute difference (0-255) between two images at thumbnail size."""
    a = a.convert("L").resize((48, 48))
    b = b.convert("L").resize((48, 48))
    return ImageStat.Stat(ImageChops.difference(a, b)).mean[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("docx")
    ap.add_argument("--hires")
    a = ap.parse_args()
    assets = doc_assets(pathlib.Path(a.docx))
    if sorted(assets) != [f"{n:02d}" for n in range(1, 41)]:
        sys.exit(f"expected ASSET 01-40 in the briefing, found {sorted(assets)}")
    doc_ims = {n: Image.open(io.BytesIO(raw)).convert("RGB") for n, (_, _, raw) in assets.items()}
    hires = {}
    if a.hires:
        for p in sorted(pathlib.Path(a.hires).glob("IMG_*.png")):
            hi = Image.open(p).convert("RGB")
            scores = sorted((similarity(hi, im), n) for n, im in doc_ims.items())
            (best, num), (second, _) = scores[0], scores[1]
            if best > 18 or second - best < 8:
                sys.exit(f"{p.name}: no clear match in the briefing (best ASSET {num} at {best:.1f}, next {second:.1f})")
            if num in hires:
                sys.exit(f"{p.name} and {hires[num].name} both match ASSET {num}")
            hires[num] = p
    OUT.mkdir(exist_ok=True)
    records = []
    for num in sorted(assets):
        title, media, raw = assets[num]
        im, source = doc_ims[num], f"briefing document ({media})"
        if num in hires:
            im, source = Image.open(hires[num]).convert("RGB"), f"{hires[num].name} (higher-resolution copy of the briefing image)"
        sw, sh = im.size
        im = im.copy()
        im.thumbnail((1600, 1600), Image.LANCZOS)
        im.save(OUT / f"hsa-{num}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
        records.append({"id": num, "title": title, "source": source, "srcWidth": sw, "srcHeight": sh,
                        "width": im.width, "height": im.height})
        print(f"{num} {im.width}x{im.height} {title[:60]} <- {source.split(' ')[0]}")
    (OUT / "photos.json").write_text(json.dumps({
        "brief": pathlib.Path(a.docx).name,
        "note": "AI-generated proposal concept visuals supplied for the Health SA One project. "
                "They do not show real Department patients, staff, facilities or services.",
        "photos": records}, indent=1, ensure_ascii=False) + "\n", "utf8")
    print(f"wrote {len(records)} photos to {OUT}")


if __name__ == "__main__":
    main()
