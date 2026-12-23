"""Makes assets/paul-mnisi-home-hero-tall.webp: the cover photograph for upright screens.

On a phone the photograph fades out under the signature. It ends just below Paul's hand, too close to the beads on his
wrist to fade before it stops, so this copy goes on a little: the last dark rows are drawn out downwards, blurred more
the further they go. The photograph itself is untouched. Run it again if the cover photograph is ever replaced:

    python3 upright.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ASSETS = Path(__file__).parent / "assets"
HEIGHT = 1216          # of the photograph itself: enough for a phone's sharpest screen
MORE = .18             # how much is added below it (.hero-home in styles.css counts on this)
BLURS = [0, 3, 7, 14, 26, 44]


def main() -> None:
    im = Image.open(ASSETS / "paul-mnisi-home-hero.webp").convert("RGB")
    im = im.resize((round(im.width * HEIGHT / im.height), HEIGHT), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    more = round(HEIGHT * MORE)
    # Each new row mirrors one of the last rows, moving up at under half the speed: it never reaches the white T-shirt.
    at = np.arange(more + 260) * .42
    i, f = at.astype(int), (at % 1)[:, None, None]
    below = a[HEIGHT - 1 - i] * (1 - f) + a[HEIGHT - 2 - i] * f
    whole = Image.fromarray(np.concatenate([a[-400:], below]).astype(np.uint8))
    layers = [np.asarray(whole.filter(ImageFilter.GaussianBlur(b)) if b else whole).astype(np.float32)[400:400 + more] for b in BLURS]
    out = np.zeros_like(layers[0])
    for y, t in enumerate(np.linspace(0, 1, more) ** .75 * (len(BLURS) - 1)):
        n = min(int(t), len(BLURS) - 2)
        out[y] = layers[n][y] * (1 - t + n) + layers[n + 1][y] * (t - n)
    out *= np.linspace(1, .6, more)[:, None, None]
    tall = Image.fromarray(np.concatenate([a, out]).clip(0, 255).astype(np.uint8))
    tall.save(ASSETS / "paul-mnisi-home-hero-tall.webp", quality=80, method=6)
    print(tall.size)


if __name__ == "__main__":
    main()
