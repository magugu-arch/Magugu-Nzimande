"""Add the Fan Moments photographs to the Pirates One photo library.

Usage:
    python3 -I add_photos.py <masters_dir>

<masters_dir> holds the PNG masters listed in fan_moments_library.json (061 to
071 with the model and settings of the first sixty: GPT Image 2.5, 1K, high
quality; 072 to 074 with GPT Image 2.6), named with the library's convention
OP1_FANMOMENTS_<NNN>_<SHORT-NAME>_<RATIO>_v01.png.

Writes ../photos/NNN.webp with the same encoding as prepare_photos.py and adds
or replaces the matching entries in ../photos/photos.json. Run it after
prepare_photos.py, which rewrites photos.json for the first sixty.

A master may have a club-branded twin named <same name>_CLUB.png, showing the
club crest. That one is written to ../brand/photos/NNN.webp, which is kept out
of git with the rest of the club artwork; build.py embeds it in place of the
unbranded photo when it is there.
"""
import json
import pathlib
import sys

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent


def encode(src: pathlib.Path, dest: pathlib.Path):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    box = (1200, 1200) if w > h else (840, 1120) if w < h else (960, 960)
    im.thumbnail(box, Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "WEBP", quality=70, method=6)
    return im.size


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    masters = pathlib.Path(sys.argv[1])
    lib = json.loads((HERE / "fan_moments_library.json").read_text("utf8"))
    out = ROOT / "photos"
    meta = json.loads((out / "photos.json").read_text("utf8"))
    photos = {p["id"]: p for p in meta["photos"]}
    branded = []
    for p in lib["photos"]:
        src = masters / p["source"]
        if not src.exists():
            sys.exit(f"missing master: {src.name}")
        dest = out / f"{p['id']}.webp"
        w, h = encode(src, dest)
        photos[p["id"]] = {"id": p["id"], "title": p["title"], "section": p["section"], "ratio": p["ratio"],
                           "width": w, "height": h, "alt": p["alt"], "use": p["use"], "flag": p["flag"],
                           "source": p["source"], "bytes": dest.stat().st_size, "placement": p["placement"],
                           "camera": p["camera"], "lens": p["lens"], "prompt": p["prompt"]}
        club = src.with_name(src.stem + "_CLUB.png")
        if club.exists():
            encode(club, ROOT / "brand" / "photos" / f"{p['id']}.webp")
            branded.append(p["id"])
    meta["photos"] = [photos[k] for k in sorted(photos)]
    meta["library"] = f"Orlando Pirates One Cinematic Photography Prompt Library ({len(meta['photos'])} assets)"
    (out / "photos.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n", "utf8")
    print(f"library now holds {len(meta['photos'])} photos, {sum(p['bytes'] for p in meta['photos']) / 1048576:.2f} MB")
    if branded:
        print("club-branded versions written to brand/photos/ (not in git):", ", ".join(branded))


if __name__ == "__main__":
    main()
