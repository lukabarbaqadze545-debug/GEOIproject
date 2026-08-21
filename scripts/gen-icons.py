#!/usr/bin/env python3
"""Generate the PWA icon set for GEOI Training OS.

The mark is a terminal chevron plus a rising progress bar: a prompt you answer
every day, and the line that goes up when you do.
"""
from PIL import Image, ImageDraw

BG = (11, 15, 20, 255)          # --bg  #0b0f14
BG2 = (17, 24, 33, 255)         # subtle top highlight
ACCENT = (45, 212, 191, 255)    # teal  #2dd4bf
ACCENT_DIM = (56, 189, 248, 255)  # sky  #38bdf8


def rounded_bg(size: int, radius_ratio: float, bleed: bool) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bleed:
        d.rectangle([0, 0, size, size], fill=BG)
    else:
        r = int(size * radius_ratio)
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=BG)
    # soft diagonal highlight
    hl = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.polygon([(0, 0), (size, 0), (0, size)], fill=(*BG2[:3], 90))
    img = Image.alpha_composite(img, Image.composite(hl, Image.new("RGBA", (size, size), (0, 0, 0, 0)), img.split()[3]))
    return img


def draw_mark(img: Image.Image, scale: float) -> None:
    """Draw chevron + rising bars, `scale` = fraction of canvas the mark spans."""
    size = img.width
    d = ImageDraw.Draw(img)
    s = size * scale
    ox = (size - s) / 2
    oy = (size - s) / 2

    def px(x: float, y: float) -> tuple[float, float]:
        return (ox + x * s, oy + y * s)

    w = max(2.0, s * 0.115)  # stroke width

    # Chevron ">"
    d.line([px(0.06, 0.10), px(0.44, 0.44), px(0.06, 0.78)], fill=ACCENT, width=int(w), joint="curve")
    # round the caps
    for pt in (px(0.06, 0.10), px(0.44, 0.44), px(0.06, 0.78)):
        d.ellipse([pt[0] - w / 2, pt[1] - w / 2, pt[0] + w / 2, pt[1] + w / 2], fill=ACCENT)

    # Rising bars to the right of the chevron
    bar_w = s * 0.115
    bars = [(0.60, 0.62), (0.78, 0.42), (0.96, 0.16)]
    for i, (bx, top) in enumerate(bars):
        x0, y0 = px(bx - 0.115, top)
        x1, y1 = px(bx, 0.90)
        color = ACCENT if i == 2 else (*ACCENT_DIM[:3], 235 - i * 40)
        d.rounded_rectangle([x0, y0, x1, y1], radius=bar_w * 0.35, fill=color)


def build(size: int, path: str, maskable: bool = False) -> None:
    img = rounded_bg(size, 0.22, bleed=maskable)
    draw_mark(img, 0.56 if maskable else 0.72)
    img.save(path, "PNG", optimize=True)
    print("wrote", path, f"{size}x{size}")


build(64, "public/icons/pwa-64.png")
build(192, "public/icons/pwa-192.png")
build(512, "public/icons/pwa-512.png")
build(512, "public/icons/maskable-512.png", maskable=True)
build(180, "public/icons/apple-touch-icon.png")
build(32, "public/icons/favicon-32.png")

# Social / og preview card
og = Image.new("RGBA", (1200, 630), BG)
ogd = ImageDraw.Draw(og)
ogd.polygon([(0, 0), (1200, 0), (0, 630)], fill=(*BG2[:3], 120))
mark = Image.new("RGBA", (360, 360), (0, 0, 0, 0))
draw_mark(mark, 0.78)
og.alpha_composite(mark, (110, 135))
og.convert("RGB").save("public/og-image.png", "PNG", optimize=True)
print("wrote public/og-image.png")
