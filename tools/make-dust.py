#!/usr/bin/env python3
"""Makes the map of the dust between the stars, and the list of how strongly dust shines at each wavelength. Run it once; the results are
committed.

    pip install numpy pillow
    python3 -I tools/make-dust.py <SFD_dust_4096_ngp.fits> <SFD_dust_4096_sgp.fits> <DL07_MW3.1_60.dat>

The map is that of Schlegel, Finkbeiner and Davis (1998, https://doi.org/10.7910/DVN/EWCNL5), made from what two satellites, IRAS and COBE, measured
of its heat. It says how much the dust in each direction reddens the stars behind it, in magnitudes. The two halves of the sky are from
https://github.com/kbarbary/sfddata.

The light is that of the dust model of Draine and Li (2007), as it comes with FSPS (https://github.com/cconroy20/fsps, MIT License): dust with 4.6 percent
soot, in starlight as strong as it is around the Sun.
"""
import json, os, sys
import numpy as np
from PIL import Image

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
WIDE, HIGH, SIDE = 4096, 2048, 4096
LEAST, DECADES = -2.4, 4.6  # the picture goes from 10 ** -2.4 magnitudes, black, over so many powers of ten to white
CELL = 10  # the coarse map in the list has squares of so many degrees
AT_100 = 54.3  # MJy/sr from dust that reddens by one magnitude, at 100 micrometers, as the map itself was made (its p = 0.0184)


def half(path):
    """One half of the sky. A FITS file starts with blocks of 2880 letters, the last of which has the word END."""
    raw, at = open(path, 'rb').read(), 0
    while True:
        block, at = raw[at:at + 2880], at + 2880
        if any(block[k:k + 8] == b'END     ' for k in range(0, 2880, 80)):
            break
    return np.frombuffer(raw, dtype='>f4', count=SIDE * SIDE, offset=at).reshape(SIDE, SIDE).astype(np.float32)


# The middle of the galaxy is in the middle, its north at the top, and east on the left, as one sees it from inside.
l = np.radians((0.5 - (np.arange(WIDE) + 0.5) / WIDE) * 360)[None]
b = np.radians((0.5 - (np.arange(HIGH) + 0.5) / HIGH) * 180)[:, None]


def look(m, n):
    """What a half says about every direction. It shows the sky from above its pole, so that equal pieces of the sky are equally large."""
    r = np.sqrt(np.maximum(0, 1 - n * np.sin(b))) * SIDE / 2
    x, y = r * np.cos(l) + SIDE / 2 - 0.5, -n * r * np.sin(l) + SIDE / 2 - 0.5
    x0, y0 = np.clip(np.floor(x).astype(int), 0, SIDE - 2), np.clip(np.floor(y).astype(int), 0, SIDE - 2)
    u, v = np.clip(x - x0, 0, 1), np.clip(y - y0, 0, 1)
    return m[y0, x0] * (1 - u) * (1 - v) + m[y0, x0 + 1] * u * (1 - v) + m[y0 + 1, x0] * (1 - u) * v + m[y0 + 1, x0 + 1] * u * v


dust = np.where(b >= 0, look(half(sys.argv[1]), 1), look(half(sys.argv[2]), -1)).astype(np.float32)
os.makedirs(os.path.join(SITE, 'art', 'boost'), exist_ok=True)
path = os.path.join(SITE, 'art', 'boost', 'dust.webp')
gray = np.clip((np.log10(np.maximum(dust, 1e-4)) - LEAST) / DECADES, 0, 1)
Image.fromarray((gray * 255 + 0.5).astype(np.uint8)).save(path, quality=80, method=6)
print('map', WIDE, 'x', HIGH, os.path.getsize(path) // 1024, 'KB')

# The same map in large squares, as a mean of the dust itself, in thousandths of a magnitude.
weight = np.cos(b) * np.ones_like(dust)
col = ((np.arange(WIDE) + 0.5) / WIDE * 360 // CELL).astype(int)[None] * np.ones((HIGH, 1), int)
row = ((np.arange(HIGH) + 0.5) / HIGH * 180 // CELL).astype(int)[:, None] * np.ones((1, WIDE), int)
index = (row * (360 // CELL) + col).ravel()
cells = np.bincount(index, (dust * weight).ravel()) / np.bincount(index, weight.ravel())

table = np.array([[float(v) for v in line.split()] for line in open(sys.argv[3]) if line.strip() and not line.startswith('#')])
micro, light = table[:, 0], table[:, 1 + 2 * 8]  # the ninth of the strengths of starlight, 1, and only that one
light = light / np.interp(100, micro, light) * AT_100
# Two neighbors make one: the lines of soot are at least that wide.
micro = np.exp((np.log(micro[:1000:2]) + np.log(micro[1:1001:2])) / 2)
light = (light[:1000:2] + light[1:1001:2]) / 2
out = {'micro': [round(float(micro[0]), 5), round(float(micro[-1]), 2)], 'light': [int(round(float(np.log10(v)) * 1000)) for v in light], 'cells': [int(round(float(v) * 1000)) for v in cells]}
path = os.path.join(SITE, 'data', 'dust.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print('list', len(out['light']), 'wavelengths,', len(out['cells']), 'squares,', os.path.getsize(path), 'bytes')
