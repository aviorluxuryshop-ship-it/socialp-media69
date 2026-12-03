"""Dark bronze SOCIALP MEDIA OFFICE letters on the travertine top band of facade_photo.jpg."""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

src, out = sys.argv[1], sys.argv[2]
cx, cy, size, track = (int(v) for v in sys.argv[3:7]) if len(sys.argv) > 6 else (726, 236, 34, 13)
im = Image.open(src).convert("RGB")
font = ImageFont.truetype("/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf", size)
text = "SOCIALP MEDIA OFFICE"

widths = [font.getlength(c) for c in text]
total = sum(widths) + track * (len(text) - 1)
mask = Image.new("L", im.size, 0)
d = ImageDraw.Draw(mask)
x = cx - total / 2
for c, w in zip(text, widths):
    d.text((x, cy), c, font=font, fill=255, anchor="lm")
    x += w + track

# soft cast shadow (letters stand off the wall, sun from upper left)
shadow = mask.filter(ImageFilter.GaussianBlur(2.2))
sh = Image.new("L", im.size, 0); sh.paste(shadow, (3, 4))
im = Image.composite(Image.new("RGB", im.size, (60, 50, 38)), im, sh.point(lambda v: v * 0.55))

# brushed brass vertical gradient
top, bot = cy - size // 2, cy + size // 2
brass = Image.new("RGB", im.size)
bd = ImageDraw.Draw(brass)
for yy in range(im.height):
    t = min(max((yy - top) / max(bot - top, 1), 0), 1)
    c0, c1 = (112, 88, 60), (52, 40, 28)
    bd.line([(0, yy), (im.width, yy)], fill=tuple(int(a + (b - a) * t) for a, b in zip(c0, c1)))
im = Image.composite(brass, im, mask.filter(ImageFilter.GaussianBlur(0.4)))
im.save(out, quality=94)
