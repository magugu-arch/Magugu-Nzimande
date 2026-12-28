"""Cut the two extended "Sindi, will you marry me?" pictures to one matching 4:5 frame (photo 071).

Usage:
    python3 -I make_tall_hero.py <club_extended.png> <plain_extended.png> <masters_dir>

The inputs are photo 070 (plain and club-branded) extended to 4:5 with an
outpaint pass. This cuts both to the same framing, with the sheet centred,
softens marks the extension invented (scoreboard lettering, shirt marks in the
lower-left crowd of the club version) and blends the foot of the frame to
near-black, where the Home screen sets its words. It writes
OP1_FANMOMENTS_071_THE-QUESTION-TALL_4x5_v01.png and its _CLUB twin into
<masters_dir>; run add_photos.py on that folder next.
"""
import sys, pathlib
from PIL import Image, ImageFilter, ImageDraw

def feather_blur(im, box, radius, feather):
    x0, y0, x1, y1 = box
    blurred = im.filter(ImageFilter.GaussianBlur(radius))
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rectangle(box, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(feather))
    return Image.composite(blurred, im, mask)

def foot(im, start, end, colour=(11, 11, 12)):
    """Blend rows from start..end (fractions of height) towards colour."""
    w, h = im.size
    grad = Image.new("L", (1, h), 0)
    px = grad.load()
    for y in range(h):
        t = (y / h - start) / (end - start)
        t = max(0.0, min(1.0, t))
        px[0, y] = int(255 * (t * t * (3 - 2 * t)))
    grad = grad.resize((w, h))
    return Image.composite(Image.new("RGB", im.size, colour), im, grad)

def frac(im, fx0, fy0, fx1, fy1):
    w, h = im.size
    return (int(w * fx0), int(h * fy0), int(w * fx1), int(h * fy1))

club, plain, out = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)

c = Image.open(club).convert("RGB")
c = feather_blur(c, frac(c, .322, .192, .492, .305), 7, 8)         # scoreboard lettering
c = feather_blur(c, frac(c, 0, .79, .34, 1.0), 14, 26)            # shirt marks, lower-left crowd
c = c.crop(frac(c, .07, .14, .93, 1.0))
c = foot(c, .66, .97)
c.save(out / "OP1_FANMOMENTS_071_THE-QUESTION-TALL_4x5_v01_CLUB.png")

p = Image.open(plain).convert("RGB")
p = p.crop(frac(p, .075, .14, .935, 1.0))
p = foot(p, .68, .97)
p.save(out / "OP1_FANMOMENTS_071_THE-QUESTION-TALL_4x5_v01.png")

H = 900
row = Image.new("RGB", (int(c.width * H / c.height) * 2 + 20, H), "white")
for i, im in enumerate((c, p)):
    r = im.resize((int(im.width * H / im.height), H))
    row.paste(r, (i * (r.width + 20), 0))
row.save(out / "_071_side_by_side.jpg", quality=88)  # for a look; not a master
print(c.size, p.size)
