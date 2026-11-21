"""Regenerates static/icons/*.png. Needs Pillow. Run: python tools/make-icons.py"""
from PIL import Image, ImageDraw

S = 1024
BG, LINE = (14, 38, 48), (46, 196, 166)  # #0E2630, #2EC4A6
PTS = [(.14, .5), (.26, .22), (.38, .78), (.5, .36), (.62, .5), (.86, .5)]  # spikes settle to a flat line

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * .22), fill=BG)
pts = [(x * S, y * S) for x, y in PTS]
w = int(S * .10)
d.line(pts, fill=LINE, width=w, joint="curve")
for x, y in (pts[0], pts[-1]):
    d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=LINE)
for n in (16, 32, 48, 128):
    img.resize((n, n), Image.LANCZOS).save(f"static/icons/icon{n}.png")
