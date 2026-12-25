#!/usr/bin/env python3
"""Makes the ready street of "Your own street under another sky": the Bund in Shanghai at night, all the way around, and what of it is sky. Run it once; the
results are committed.

    pip install opencv-python numpy scipy pillow
    python3 -I tools/make-bund.py <shanghai_bund_4k.hdr>      # needs node as well

  shanghai_bund_4k.hdr   "Shanghai Bund" by Greg Zaal, Poly Haven, CC0
                         https://polyhaven.com/a/shanghai_bund

Nobody wrote down which way it faces or when it was taken, but it shows stars. 44 of 45 dots in its sky lie within 0.36 degrees of a star of our own catalog,
and half of them within 0.2, if its left border points to 236.8 degrees and the stars stood as they do over Shanghai at 11:33 sidereal time. The Moon is in it as
well, 34% lit. On April 21, 2018, it came within 0.1 degrees of the same spot, which makes that 9:28 PM. The Moon was there seven minutes earlier than the stars, so
the lower pictures of the panorama must have been taken first. The Pearl Tower stands due east. See BUND in site/js/street.js, and test/street.test.js.

The stars and the Moon are taken out here, so that the page can put its own in their place, or something else. The first guess at what is sky comes from
site/js/skyline.js, the same code that looks at the photos of visitors. Signs that shine into the haze and towers as dark as the sky are harder than what a
visitor has to put up with, so here they get some more care.
"""
import os, subprocess, sys, tempfile
import cv2, numpy as np
from PIL import Image
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'site', 'art', 'street')
W, H = 4096, 2048
ROWS = 1707  # from straight up to 60 degrees below the horizon. The rest is a tripod
LOW = 1160  # below this row there is no sky for sure
PAD = 512  # so many dots of the other end on both sides, because it goes all the way around
MOON = (458, 693)
# Shanghai Tower has floors as dark as the sky behind them, so it is outlined by hand: x and y in the panorama.
TOWER = [(2699, 781), (2720, 781), (2720, 802), (2723, 814), (2723, 844), (2724, 871), (2725, 928), (2695, 928), (2696, 905), (2698, 869), (2700, 814), (2699, 802)]
EDGE = cv2.BORDER_REPLICATE


def light(path):
    """The light in a Radiance file, as floats."""
    with open(path, 'rb') as f:
        while f.readline().strip():
            pass
        assert f.readline().split() == [b'-Y', b'%d' % H, b'+X', b'%d' % W]
        data = np.frombuffer(f.read(), np.uint8)
    out, p = np.empty((H, W, 4), np.uint8), 0
    for y in range(H):
        assert data[p] == data[p + 1] == 2
        p += 4
        for c in range(4):
            x = 0
            while x < W:
                n, p = int(data[p]), p + 1
                if n > 128:
                    n -= 128
                    out[y, x : x + n, c] = data[p]
                    p += 1
                else:
                    out[y, x : x + n, c] = data[p : p + n]
                    p += n
                x += n
    scale = np.ldexp(np.ones((H, W), np.float32), out[..., 3].astype(np.int32) - 136) * (out[..., 3] > 0)
    return out[..., :3].astype(np.float32) * scale[..., None]


def film(c):
    """The same as film() in site/js/gl/shared.js, without the grain."""
    top = c.max(-1, keepdims=True)
    each, together = 1 - np.exp(-1.2 * c), c * (1 - np.exp(-1.2 * top)) / np.maximum(top, 1e-6)
    return np.power(np.clip(each * 0.35 + together * 0.65, 0, 1), 1 / 2.2).astype(np.float32)


wrap = lambda a: np.concatenate([a[:, -PAD:], a, a[:, :PAD]], 1)
cut = lambda a: a[:, PAD:-PAD]
soft = lambda a, s: cv2.GaussianBlur(a, (0, 0), s, borderType=EDGE)


def behind(picture, sky, s):
    """The color of the sky at every dot, from the parts of it nearby."""
    much = soft(sky.astype(np.float32), s)
    return soft(picture * sky[..., None].astype(np.float32), s) / np.maximum(much, 1e-4)[..., None], much


def first_guess(picture):
    """What skyline.js makes of it, at a quarter of the size."""
    small = cv2.resize(picture, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    h, w = small.shape[:2]
    with tempfile.TemporaryDirectory() as at:
        np.dstack([np.round(small * 255).astype(np.uint8), np.full((h, w), 255, np.uint8)]).tofile(f'{at}/in')
        code = f"""import {{ readFileSync, writeFileSync }} from 'node:fs'; import {{ skyIn }} from 'file://{HERE}/../site/js/skyline.js';
          writeFileSync('{at}/out', skyIn(readFileSync('{at}/in'), {w}, {h}).sky)"""
        subprocess.run(['node', '--input-type=module', '-e', code], check=True)
        return cv2.resize(np.fromfile(f'{at}/out', np.uint8).reshape(h, w), (picture.shape[1], picture.shape[0]), interpolation=cv2.INTER_NEAREST) > 0


def grounded(front):
    """Only what hangs together with the ground. The rest is stars."""
    front[1024:] = True
    names, _ = nd.label(front, np.ones((3, 3)))
    keep = np.unique(names[1000:][front[1000:]])
    return np.isin(names, keep[keep > 0])


def front_of(picture, guess):
    """Everything that stands before the sky."""
    sky = guess[:LOW].copy()
    sky[1024:] = False
    sky = nd.binary_erosion(sky, iterations=14, border_value=1)
    for s, most, wide in ((40, 0.085, 4), (16, 0.06, 3), (9, 0.05, 0)):
        color, much = behind(picture, sky, s)
        off = np.abs(picture - color).max(-1)
        off[much < 0.002] = 9
        front = grounded(off > most)
        sky = ~nd.binary_dilation(front, iterations=wide) if wide else ~front
        sky[1024:] = False
    # The shine around signs and lamps is smooth, and lies on top of the sky.
    calm = soft(picture, 1)
    rough = np.sqrt(sum((cv2.Sobel(calm, cv2.CV_32F, a, 1 - a, ksize=3, borderType=EDGE) ** 2).sum(-1) for a in (0, 1))) / 8
    sure = nd.binary_erosion(sky, iterations=2, border_value=1)
    shine = (rough < 0.022) & ((picture - behind(picture, sure, 40)[0]).min(-1) > -0.03) & (np.arange(LOW)[:, None] < 1010)
    names, _ = nd.label(sure | nd.binary_opening(shine, iterations=2))
    keep = np.unique(names[sure])
    sky |= np.isin(names, keep[keep > 0])
    tower = np.zeros(sky.shape, np.uint8)
    cv2.fillPoly(tower, [np.array(TOWER, np.int32) + [PAD, 0]], 1)
    sky &= tower == 0
    # Small holes in a building are windows.
    names, _ = nd.label(sky)
    size = np.bincount(names.ravel())
    sky &= size[names] > 900
    return nd.binary_closing(~sky, iterations=2) | ~sky


def fine(picture, front, r=6, even=4e-4):
    """How much of every dot is sky, from 0 to 1: the guided filter of He, Sun and Tang. Within two dots of the edge, only the colors around it decide."""
    sky = ~front
    sure = (nd.binary_erosion(sky, iterations=3, border_value=1) | nd.binary_erosion(front, iterations=3, border_value=1)).astype(np.float32) + 0.002
    mean = lambda a: cv2.blur(a * (sure if a.ndim == 2 else sure[..., None]), (2 * r + 1, 2 * r + 1), borderType=EDGE)
    all_, p = mean(np.ones_like(sure)), sky.astype(np.float32)
    m, mp = mean(picture) / all_[..., None], mean(p) / all_
    cross = mean(picture * p[..., None]) / all_[..., None] - m * mp[..., None]
    pairs = np.empty(p.shape + (3, 3), np.float32)
    for a in range(3):
        for b in range(3):
            pairs[..., a, b] = mean(picture[..., a] * picture[..., b]) / all_ - m[..., a] * m[..., b] + (even if a == b else 0)
    by = np.linalg.solve(pairs, cross[..., None])[..., 0]
    off = mp - (by * m).sum(-1)
    q = (cv2.blur(by, (r + 1, r + 1), borderType=EDGE) * picture).sum(-1) + cv2.blur(off, (r + 1, r + 1), borderType=EDGE)
    t = np.clip((q - 0.12) / 0.76, 0, 1)
    q = t * t * (3 - 2 * t)
    near = nd.binary_dilation(front, iterations=5) & nd.binary_dilation(sky, iterations=5)
    return np.where(near, q, p)


def main():
    L = light(sys.argv[1])
    seen = wrap(film(L * 0.5))[:LOW]
    front = front_of(seen, first_guess(wrap(film(L * 2.2))[:ROWS - ROWS % 4]))
    mask = fine(seen, front)
    # Bright walls and dark trees would not fit into one picture, so large bright areas are taken down a little, and large dark ones up.
    around = np.log2(np.maximum((L @ np.float32([0.2126, 0.7152, 0.0722])), 2e-4)).astype(np.float32)
    box = lambda a: cut(cv2.blur(wrap(a), (97, 97), borderType=EDGE))
    m = box(around)
    v = box(around**2) - m * m
    a = v / (v + 1.2)
    base = box(a) * around + box(m - a * m)
    shown = film(L * np.exp2((base + 3) * -0.25)[..., None] * 0.26)
    # The sky without its stars, its Moon and its noise.
    top = wrap(shown)[:LOW]
    clear = ~nd.binary_dilation(front, iterations=3)
    clear[1024:] = False
    stars = cv2.medianBlur((top * 255).astype(np.uint8), 11).astype(np.float32) / 255
    y, x = np.mgrid[:LOW, : W + 2 * PAD]
    clear &= np.hypot(x - PAD - MOON[0], y - MOON[1]) > 60
    near, much = behind(stars, clear, 5)
    far, _ = behind(stars, clear, 45)
    k = np.clip(much * 3, 0, 1)[..., None]
    sky = near * k + far * (1 - k)
    whole = shown.copy()
    q = cut(mask)[..., None]
    whole[:LOW] = shown[:LOW] * (1 - q) + cut(sky) * q
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.round(whole[:ROWS] * 255).astype(np.uint8)).save(f'{OUT}/bund.webp', quality=88, method=6)
    # In red how much is sky.
    Image.fromarray(np.round(cut(mask)[:1100] * 255).astype(np.uint8)).convert('RGB').save(f'{OUT}/bund-sky.webp', lossless=True, method=6)
    for name in ('bund', 'bund-sky'):
        print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')


if __name__ == '__main__':
    main()
