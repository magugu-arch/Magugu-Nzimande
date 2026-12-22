"""Draws the beadwork that hangs down the left of every page: glass seed beads, each lit from the upper left,
sewn in chevrons with a stepped edge, on nothing at all, so the colour of each section shows beside it."""

from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
OUT = Path(__file__).parent / "scenes"
rng = np.random.default_rng(16)
C = {k: np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float) / 255 for k, h in
     {"o": "#F4631F", "y": "#F7B02C", "r": "#C22A2B", "g": "#1D6B4D", "k": "#1B1815", "c": "#F7EBDA"}.items()}

def bead(col, w, h, ss=4):
    """One bead, seen from the front: a short glass barrel. Returns RGBA at w x h."""
    W, H = w * ss, h * ss
    y, x = np.mgrid[0:H, 0:W]
    u = (x + .5) / W * 2 - 1; v = (y + .5) / H * 2 - 1
    u = u / (1.0 + rng.normal(0, .012)); v = v / (.995 + rng.normal(0, .012))
    r = (np.abs(u) ** 2.7 + np.abs(v) ** 2.5) ** (1 / 2.6)
    a = np.clip((1 - r) * W / 2 / ss * 1.4 + .5, 0, 1)
    z = np.sqrt(np.clip(1 - np.clip(r, 0, 1) ** 2, 0, 1))
    n = np.stack([u * .86, v * .92, z + .22], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    l = np.array([-.5, -.68, .62]); l /= np.linalg.norm(l)
    d = np.clip((n * l).sum(-1), 0, 1)
    lum = .46 + .72 * d ** 1.05
    # light that has come through the glass collects at the far side
    t = np.clip((n * np.array([.55, .7, .2])).sum(-1), 0, 1) ** 2.2
    base = np.clip(col * rng.normal(1, .05) + rng.normal(0, .008, 3), 0, 1)
    rgb = base[None, None] * lum[..., None] + (base ** .72)[None, None] * t[..., None] * .30
    hv = np.array([-.42, -.6, 1.28]); hv /= np.linalg.norm(hv)
    s = np.clip((n * hv).sum(-1), 0, 1)
    glint = np.clip((s - .955) / .03, 0, 1) ** 1.3 * .82 + s ** 26 * .2
    rgb = rgb + glint[..., None] * np.array([1, .97, .92])
    rgb *= (1 - .5 * np.clip((r - .84) / .16, 0, 1) ** 2)[..., None]
    im = np.dstack([np.clip(rgb, 0, 1) * a[..., None], a]).reshape(h, ss, w, ss, 4).mean((1, 3))
    return im  # premultiplied

def cloth(pattern, cols, rows, bw, bh, out, q=86):
    W, H = cols * bw, rows * bh
    acc = np.zeros((H + 2 * bh, W + 8, 4))
    mask = np.zeros((H + 2 * bh, W + 8))
    for j in range(-1, rows + 1):
        for i in range(cols):
            k = pattern(i, j % rows)
            if not k: continue
            st = rng.bit_generator.state; rng.bit_generator.state = np.random.default_rng((j % rows) * 997 + i).bit_generator.state
            b = bead(C[k], bw, bh); dx = int(round(rng.normal(0, .25)));  rng.bit_generator.state = st
            y0, x0 = (j + 1) * bh, max(0, i * bw + dx)
            if y0 < 0 or y0 + bh > acc.shape[0]: continue
            ba = b[..., 3:]
            acc[y0:y0+bh, x0:x0+bw] = b + acc[y0:y0+bh, x0:x0+bw] * (1 - ba)
            mask[y0:y0+bh, i*bw:i*bw+bw] = 1
    # the dark thread and backing between the beads
    m = Image.fromarray((mask * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(.8))
    back = np.asarray(m, float)[..., None] / 255
    bc = np.array([.075, .062, .05])
    under = np.dstack([bc[None, None] * back, back])
    res = acc + under * (1 - acc[..., 3:])
    res = res[bh:bh + H, :W]
    al = np.clip(res[..., 3:], 1e-6, 1)
    im = np.dstack([np.clip(res[..., :3] / al, 0, 1), res[..., 3]])
    Image.fromarray((im * 255 + .5).astype("uint8"), "RGBA").save(out, "WEBP", quality=q, method=6, alpha_quality=90)
    print(out, (W, H), Path(out).stat().st_size)

def tri(j, p, amp):
    t = (j % p) / p
    return round(amp * (1 - abs(2 * t - 1)) + 1e-9)

P = 24
def wide(i, j):
    z = tri(j, P, 6); v = i - z
    edge = {9: "o", 8: "o", 7: "o", 6: "y", 5: "y", 4: "r", 3: "r", 2: "k", 1: "c", 0: "k", -1: "g", -2: "g"}
    if v > 9: return None
    if v in edge: return edge[v]
    # the pocket behind the chevron: a diamond, sewn from the outside in
    m = abs((j % P) - P / 2) / 2 + i
    return "y" if m < 1.6 else "o" if m < 3.1 else "k"

Q = 16
def slim(i, j):
    z = tri(j, Q, 3); v = i - z
    edge = {3: "o", 2: "o", 1: "y", 0: "r"}
    if v > 3: return None
    if v in edge: return edge[v]
    return "k" if v == -1 else "g"

def frost(out, n=240):
    """The grain of frosted glass: a whisper of specks, too fine and too faint to make out one by one. It only keeps
    the glass from looking like plastic and its soft gradients from banding. The tile repeats without a seam, and
    head.html draws it at a third of its size, so on a phone's sharp screen one speck is one dot of the screen."""
    rng = np.random.default_rng(7)
    g = rng.normal(size=(n, n))
    a = np.clip(g, 0, 2.6) / 2.6 * 13
    im = np.dstack([np.full((n, n), 255), np.full((n, n), 250), np.full((n, n), 240), a]).astype("uint8")
    Image.fromarray(im, "RGBA").save(out, "WEBP", lossless=True, method=6)
    print(out, (n, n), Path(out).stat().st_size)


if __name__ == "__main__":
    cloth(wide, 16, P * 3, 12, 11, OUT / "beads-wide.webp")
    cloth(slim, 7, Q * 4, 11, 10, OUT / "beads-slim.webp")
    frost(OUT / "frost.webp")
