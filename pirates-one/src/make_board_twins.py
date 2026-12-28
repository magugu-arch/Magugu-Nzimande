"""Make the two masters of the birthday big-screen picture from one generated frame.

Usage: python3 -I make_board_twins.py <generated.png> <crest.png> <out_plain.png> <out_club.png>

The generated frame carries a redrawn crest in the board's top-right corner. The plain master has that
corner cleared to the board's own dark surface; the club master has the supplied crest set there instead,
so the crest is the club's artwork and not a redraw.
"""
import sys
from PIL import Image, ImageFilter
import numpy as np

src, crest_path, out_plain, out_club = sys.argv[1:5]
im = Image.open(src).convert('RGB')
W, H = im.size
s = W / 1024.0
box = tuple(int(round(v * s)) for v in (749, 134, 824, 209))      # the redrawn crest, with a small margin
strip = tuple(int(round(v * s)) for v in (729, 134, 748, 209))    # clean board surface just left of it
patch = im.crop(strip)
flip = patch.transpose(Image.FLIP_LEFT_RIGHT)
plain = im.copy()
x = box[0]; k = 0
while x < box[2]:
    plain.paste(patch if k % 2 else flip, (x, box[1]))
    x += patch.width; k += 1
# keep everything outside the box exactly as generated
keep = im.copy(); keep.paste(plain.crop(box), box[:2]); plain = keep
plain.save(out_plain)

crest = Image.open(crest_path).convert('RGBA')
d = int(round(64 * s))
crest = crest.resize((d, int(round(d * crest.height / crest.width))), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.35 * s))
club = plain.copy()
cx, cy = 785.5 * s, 171.5 * s
club.paste(crest, (int(round(cx - crest.width / 2)), int(round(cy - crest.height / 2))), crest)
club.save(out_club)
print('plain', plain.size, 'club', club.size)
