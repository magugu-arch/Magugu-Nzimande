"""The 2x upscale of the birthday board redrew one small word wrongly ("biessed"). Put the small red
line back from the frame as generated, so the lettering reads exactly as it was made.

Usage: python3 -I fix_board_line.py <generated_1k.png> <upscaled.png> <out.png>
"""
import sys
from PIL import Image, ImageFilter, ImageDraw
import numpy as np

gen, up, out = sys.argv[1:4]
a = Image.open(gen).convert('RGB'); b = Image.open(up).convert('RGB')
s = b.width / a.width
A = np.asarray(a).astype(int)
# the small line is the only soft-red lettering on the right two-thirds of the board
reg = (slice(230, 330), slice(400, 840))
red = (A[reg][..., 0] > 150) & (A[reg][..., 1] < 110) & (A[reg][..., 2] < 110)
rows = np.where(red.sum(axis=1) >= 12)[0]             # rows of the line itself, not stray fringes of the big letters
y0, y1 = rows.min() + 230, rows.max() + 230
xs = np.where(red[rows.min():rows.max() + 1].any(axis=0))[0]
x0, x1 = xs.min() + 400, xs.max() + 400
print('small line in the generated frame: x %d-%d, y %d-%d' % (x0, x1, y0, y1))
# room for ascenders and descenders (the rows above are the x-height only), short of the big letters above
box = (x0 - 10, y0 - 9, x1 + 11, y1 + 13)
big = tuple(int(round(v * s)) for v in box)
patch = a.crop(box).resize((big[2] - big[0], big[3] - big[1]), Image.LANCZOS)
patch = patch.filter(ImageFilter.UnsharpMask(radius=2.2, percent=70, threshold=2))
mask = Image.new('L', patch.size, 0)
f = int(round(3 * s))
ImageDraw.Draw(mask).rectangle((f, f, patch.width - f - 1, patch.height - f - 1), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(f / 2.2))
b.paste(patch, big[:2], mask)
b.save(out)
print('wrote', out, b.size)
