"""Draws the app's icons: python3 desktop/make-icons.py   The mark is the one of site/art/icon.svg: a world, and something small above it."""
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent / 'icons'
HERE.mkdir(exist_ok=True)
SIZE, FINE = 1024, 4


def mark(draw, k, x, y, world, small):
    """The mark in a square of 512, at the scale `k`, moved by x and y."""
    draw.ellipse([x + 40 * k, y + 152 * k, x + 360 * k, y + 472 * k], fill=world)
    draw.rectangle([x + 384 * k, y + 48 * k, x + 464 * k - 1, y + 128 * k - 1], fill=small)


def tile(margin, round_):
    """The mark on a black tile."""
    n = SIZE * FINE
    image = Image.new('RGBA', (n, n))
    draw = ImageDraw.Draw(image)
    m = margin * FINE
    draw.rounded_rectangle([m, m, n - m - 1, n - m - 1], round_ * FINE, fill=(0, 0, 0, 255))
    inside = n - 2 * m
    k = inside * 0.86 / 512
    mark(draw, k, m + inside * 0.07, m + inside * 0.07, (255, 255, 255, 255), (255, 180, 48, 255))
    return image.resize((SIZE, SIZE), Image.LANCZOS)


def small(size, world, dot):
    """Only the mark, for the menu bar."""
    n = size * 8
    image = Image.new('RGBA', (n, n))
    mark(ImageDraw.Draw(image), n / 512, 0, 0, world, dot)
    return image.resize((size, size), Image.LANCZOS)


mac = tile(100, 185)  # the margin that icons have on a Mac
mac.save(HERE / 'afar.icns', sizes=[(s, s) for s in (16, 32, 64, 128, 256, 512, 1024)])
wide = tile(24, 180)
wide.save(HERE / 'afar.ico', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
wide.resize((512, 512), Image.LANCZOS).save(HERE / 'afar.png')
black = (0, 0, 0, 255)
small(18, black, black).save(HERE / 'menuTemplate.png')
small(36, black, black).save(HERE / 'menuTemplate@2x.png')
small(32, (255, 255, 255, 255), (255, 180, 48, 255)).save(HERE / 'tray.png')
print(*sorted(p.name for p in HERE.iterdir()))
