"""Set the supplied club crest onto scarves and banners in library photos, as club-branded twins.

Usage: python3 -I make_scarf_twins.py [--preview DIR] [ID ...]

Reads scarf_crests.json (where each crest sits, in the library photo's own pixels), the plain photo
from ../photos/NNN.webp and the supplied crest from ../brand/crest.png. Writes ../brand/photos/NNN.webp,
which build.py uses in place of the plain photo. The crest is the club's artwork, placed and shaded to
sit in the knit; it is never redrawn. brand/ stays out of git.
"""
import json, pathlib, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PHOTOS, BRAND = ROOT / "photos", ROOT / "brand"


def lum(a):
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def scaled(m, k):
    """A mark given in the library photo's pixels, for the same picture at k times that size (a master)."""
    if k == 1:
        return m
    o = dict(m)
    for key in ("cx", "cy", "d"):
        if key in o:
            o[key] = o[key] * k
    for key in ("u", "v"):
        if key in o:
            o[key] = [x * k for x in o[key]]
    o["blur"] = o.get("blur", 0.55) * k
    o["_k"] = k
    return o


def stamp(im, marks, crest, seed=0, scale=1.0):
    """Set the crest at every mark of one picture. scale is the picture's width over the library photo's."""
    rng = np.random.default_rng(seed)
    for m in marks:
        place(im, crest, scaled(m, scale), rng)
    return im


def load_crest():
    return Image.open(BRAND / "crest.png").convert("RGBA")


def load_spec():
    return json.loads((HERE / "scarf_crests.json").read_text("utf8"))["photos"]


def place(im, crest, m, rng):
    """Paste the crest so that it follows the cloth under it: tone, folds, knit and focus."""
    W, H = im.size
    k = m.get("_k", 1.0)
    cx, cy = m["cx"], m["cy"]
    if "u" in m:  # full-width and full-height vectors of the crest, for cloth seen at an angle
        ux, uy = m["u"]; vx, vy = m["v"]
    else:
        import math
        d, r = m["d"], math.radians(m.get("rot", 0))
        sx, sy = m.get("sx", 1.0), m.get("sy", 1.0)
        ux, uy = d * sx * math.cos(r), -d * sx * math.sin(r)
        vx, vy = d * sy * math.sin(r), d * sy * math.cos(r)
    pad = int(round(6 * k))
    xs = [cx + a * ux / 2 + b * vx / 2 for a in (-1, 1) for b in (-1, 1)]
    ys = [cy + a * uy / 2 + b * vy / 2 for a in (-1, 1) for b in (-1, 1)]
    x0, y0 = int(min(xs)) - pad, int(min(ys)) - pad
    x1, y1 = int(max(xs)) + pad + 1, int(max(ys)) + pad + 1
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    bw, bh = x1 - x0, y1 - y0
    S = crest.width
    # PIL wants the map from output pixel to crest pixel: invert [u v] around the centre
    det = ux * vy - vx * uy
    a, b = vy / det * S, -vx / det * S
    c, d2 = -uy / det * S, ux / det * S
    ox, oy = cx - x0, cy - y0
    coeff = (a, b, S / 2 - a * ox - b * oy, c, d2, S / 2 - c * ox - d2 * oy)
    patch = crest.transform((bw, bh), Image.AFFINE, coeff, resample=Image.BICUBIC)
    P = np.asarray(patch).astype(np.float32)
    alpha = P[..., 3] / 255.0
    rgb = P[..., :3] / 255.0
    under = np.asarray(im.crop((x0, y0, x1, y1))).astype(np.float32)
    L = lum(under)
    inside = alpha > 0.5
    if inside.sum() < 30:
        return
    # tones come from the cloth around the crest as well as under it, so a crest on one band still gets both
    ring = np.asarray(im.crop((max(0, x0 - bw // 2), max(0, y0 - bh // 2), min(W, x1 + bw // 2), min(H, y1 + bh // 2)))).astype(np.float32)
    Lr = lum(ring)
    lo = float(m.get("lo", min(np.percentile(L[inside], 4), np.percentile(Lr, 6))))
    hi = float(m.get("hi", max(np.percentile(L[inside], 96), np.percentile(Lr, 94))))
    hi = max(hi, lo + 60)
    mid = (lo + hi) / 2
    white = L > mid
    wsel = white & inside
    dsel = (~white) & inside
    rw, rd = ring[Lr > mid], ring[Lr <= mid]
    white_ref = np.median(under[wsel], axis=0) if wsel.sum() > 20 else (np.median(rw, axis=0) if len(rw) > 20 else np.array([hi] * 3, np.float32))
    white_ref = np.maximum(white_ref, hi * 0.9)
    dark_ref = np.median(rd, axis=0) if len(rd) > 20 else np.array([lo] * 3, np.float32)
    dark_ref = np.minimum(dark_ref, lo + 16)
    # folds: how light each pixel is against its own band, smoothed so the stripes do not print through
    ratio = np.where(white, L / max(1.0, np.median(L[wsel]) if wsel.sum() > 20 else hi),
                     np.clip(L / max(1.0, np.median(L[dsel]) if dsel.sum() > 20 else lo), 0.8, 1.25))
    ratio = np.clip(ratio, 0.5, 1.15)
    sig = max(1.2, min(bw, bh) / 30.0)
    ratio_s = np.asarray(Image.fromarray((ratio * 200).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sig))).astype(np.float32) / 200
    shade = m.get("shade", 1.0)
    fold = 1 + (ratio_s - 1) * shade
    # knit: the fine texture of the cloth, carried into the crest
    Lb = np.asarray(Image.fromarray(np.clip(L, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6 * k))).astype(np.float32)
    knit = np.clip(L - Lb, -14, 14) * m.get("knit", 0.55)
    out = dark_ref[None, None, :] + rgb * (white_ref - dark_ref)[None, None, :]
    out = out * fold[..., None] + knit[..., None]
    out += rng.normal(0, m.get("grain", 1.6), out.shape[:2])[..., None]
    out = np.clip(out, 0, 255)
    soft = m.get("blur", 0.55)
    op = Image.fromarray(out.astype(np.uint8)).filter(ImageFilter.GaussianBlur(soft))
    am = Image.fromarray((alpha * 255 * m.get("alpha", 0.97)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(max(0.5, soft)))
    im.paste(op, (x0, y0), am)


def main():
    args = sys.argv[1:]
    preview = None
    if "--preview" in args:
        i = args.index("--preview"); preview = pathlib.Path(args[i + 1]); del args[i:i + 2]
        preview.mkdir(parents=True, exist_ok=True)
    spec = {"photos": load_spec()}
    crest = load_crest()
    (BRAND / "photos").mkdir(parents=True, exist_ok=True)
    for pid, marks in spec["photos"].items():
        if args and pid not in args:
            continue
        im = Image.open(PHOTOS / f"{pid}.webp").convert("RGB")
        stamp(im, marks, crest, seed=int(pid))
        im.save(BRAND / "photos" / f"{pid}.webp", "WEBP", quality=74, method=6)
        if preview:
            for k, m in enumerate(marks):
                r = int(max(m.get("d", 0), abs(m.get("u", [0, 0])[0]) + abs(m.get("v", [0, 0])[0]), 60) * 1.7)
                box = (max(0, int(m["cx"] - r)), max(0, int(m["cy"] - r)), min(im.width, int(m["cx"] + r)), min(im.height, int(m["cy"] + r)))
                c = im.crop(box); c = c.resize((c.width * 2, c.height * 2), Image.LANCZOS)
                c.save(preview / f"{pid}_{k}.jpg", quality=90)
            im.save(preview / f"{pid}_full.jpg", quality=88)
        print(pid, len(marks), "crest(s)")


if __name__ == "__main__":
    main()
