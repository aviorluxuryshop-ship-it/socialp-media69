import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
W, H = im.size
text = "SOCIALP MEDIA OFFICE"
font = ImageFont.truetype("/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf", 19)
track = 7
widths = [font.getlength(c) for c in text]
total = sum(widths) + track * (len(text) - 1)
cx, cy = 688, 350
layer = Image.new("RGBA", im.size, (0, 0, 0, 0))
shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
d, ds = ImageDraw.Draw(layer), ImageDraw.Draw(shadow)
x = cx - total / 2
for c, w in zip(text, widths):
    ds.text((x + 1, cy + 1), c, font=font, fill=(0, 0, 0, 200), anchor="lm")
    d.text((x, cy), c, font=font, fill=(214, 212, 206, 255), anchor="lm")
    x += w + track
shadow = shadow.filter(ImageFilter.GaussianBlur(1.2))
# hafif dokulu metal harf: üstten aşağı ton geçişi
grad = Image.linear_gradient("L").resize((W, 24))
im = im.convert("RGBA")
im.alpha_composite(shadow)
im.alpha_composite(layer)
im.convert("RGB").save(out, quality=94)
