#!/usr/bin/env python3
"""Cuts the pieces of the Moon's ground that words can be dug into out of NASA's height map. Run it once; the results are committed.

    pip install opencv-python numpy
    python3 -I tools/make-ground.py <LDEM_64.IMG>

  LDEM_64.IMG   NASA/GSFC/MIT, LOLA global digital elevation model, 64 heights per degree, V3.1 (public domain)
                https://imbrium.mit.edu/DATA/LOLA_GDR/CYLINDRICAL/IMG/LDEM_64.IMG

Every piece is a flat map that touches the Moon in the middle of it, as seen from very far above, with a height every 474 meters. The heights are in
meters over the mean radius. Each is stored as the difference to what its neighbors to the west and north let us expect, the low bytes of all of them
first. PLACES has to match those in site/js/carve.js.
"""
import gzip, os, sys
import cv2, numpy as np

R, PER_DEGREE, W, H = 1737.4, 64, 1536, 1024
STEP = np.pi * R / 180 / PER_DEGREE  # km
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art', 'ground')
PLACES = {
    'tranquility': (8.5, 30.8),
    'serenity': (28.0, 17.5),
    'rains': (34.0, -16.0),
    'storms': (18.0, -52.0),
    'crises': (17.0, 59.0),
    'clouds': (-20.0, -16.0),
    'moscow': (27.3, 147.9),
}


def cut(globe, lat, lon):
    la, lo = np.radians([lat, lon])
    up = np.array([np.cos(la) * np.cos(lo), np.cos(la) * np.sin(lo), np.sin(la)])
    east = np.array([-np.sin(lo), np.cos(lo), 0])
    north = np.cross(up, east)
    x, y = np.meshgrid((np.arange(W) + 0.5 - W / 2) * STEP / R, (H / 2 - np.arange(H) - 0.5) * STEP / R)
    b = x[..., None] * east + y[..., None] * north + np.sqrt(1 - x * x - y * y)[..., None] * up
    # Count the columns from the middle of the piece, so that none of them crosses the seam of the map.
    col = ((np.degrees(np.arctan2(b[..., 1], b[..., 0])) - lon + 180) % 360 - 180 + lon) * PER_DEGREE - 0.5
    row = (90 - np.degrees(np.arcsin(b[..., 2]))) * PER_DEGREE - 0.5
    left, top = int(col.min()) - 4, int(row.min()) - 4
    part = globe[top : int(row.max()) + 6][:, np.arange(left, int(col.max()) + 6) % globe.shape[1]].astype(np.float32) / 2
    return cv2.remap(part, (col - left).astype(np.float32), (row - top).astype(np.float32), cv2.INTER_CUBIC)


def pack(heights):
    a = np.pad(np.round(heights).astype(np.int32), ((1, 0), (1, 0)))
    d = a[1:, 1:] - a[1:, :-1] - a[:-1, 1:] + a[:-1, :-1]
    z = (d << 1) ^ (d >> 31)
    assert z.max() < 65536
    return gzip.compress((z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes(), 9, mtime=0)


if __name__ == '__main__':
    globe = np.memmap(sys.argv[1], dtype='<i2', mode='r', shape=(180 * PER_DEGREE, 360 * PER_DEGREE))
    os.makedirs(OUT, exist_ok=True)
    for name, (lat, lon) in PLACES.items():
        heights = cut(globe, lat, lon)
        data = pack(heights)
        with open(os.path.join(OUT, f'{name}.bin'), 'wb') as f:
            f.write(data)
        print(f'{name}: {heights.min():.0f} to {heights.max():.0f} m, {len(data) // 1024} KB')
