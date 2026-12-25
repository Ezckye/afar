#!/usr/bin/env python3
"""Works out where the light of the great auroras of the past stood overhead, for STORMS in site/js/lights.js. Prints them; copy them by hand.

People wrote down how high it stood over the place where they were. How far north or south that is, counts by the Earth's magnetic field, and the field drifts:
in 1872 Jacobabad lay two degrees closer to the magnetic equator than it does now. Studies of these storms take the field to be that of a bar magnet. Here the lines of
the real one are followed to their tops, with the model gufm1 (Jackson, Jonkers and Walker 2000) before 1900 and IGRF-14 from then on. Both come with pmagpy.

    python3 -m venv v && v/bin/pip install pmagpy && v/bin/python tools/make-lights.py
"""
import math

import numpy as np
from pmagpy import gufm, pmag

R, DEGREES, TOPS = 6371.2, 10, 400  # km, how fine the field is taken, and up to where the red light reaches
rad, deg = math.radians, math.degrees


def field(year):
    """The field at a point, in nanoteslas, both along the axes of the Earth."""
    if year < 1900:
        flat = gufm.coeffs(year)
    else:  # There is a row for every fifth year, and pmagpy gives the one before
        first = int(year // 5 * 5)
        before, after = (np.array(pmag.doigrf(0, 0, 0, y, coeffs=1)[: DEGREES * (DEGREES + 2)]) for y in (first, first + 5))
        flat = before + (after - before) * (year - first) / 5
    g, h, at = np.zeros((DEGREES + 1,) * 2), np.zeros((DEGREES + 1,) * 2), 0
    for n in range(1, DEGREES + 1):
        for m in range(n + 1):
            g[n, m], at = flat[at], at + 1
            if m:
                h[n, m], at = flat[at], at + 1
    ms = np.arange(DEGREES + 1)

    def at_point(p):
        r = np.linalg.norm(p)
        c, s, lon = p[2] / r, max(1e-6, math.hypot(p[0], p[1]) / r), math.atan2(p[1], p[0])
        P, D = np.zeros_like(g), np.zeros_like(g)  # Schmidt's functions, and how they change toward the south
        P[0, 0] = 1
        for n in range(1, DEGREES + 1):
            for m in range(n):
                a = math.sqrt(n * n - m * m)
                one, two = (2 * n - 1) / a, math.sqrt((n - 1) ** 2 - m * m) / a if m < n - 1 else 0
                P[n, m] = one * c * P[n - 1, m] - (two * P[n - 2, m] if two else 0)
                D[n, m] = one * (c * D[n - 1, m] - s * P[n - 1, m]) - (two * D[n - 2, m] if two else 0)
            k = 1 if n == 1 else math.sqrt(1 - 1 / (2 * n))
            P[n, n], D[n, n] = k * s * P[n - 1, n - 1], k * (s * D[n - 1, n - 1] + c * P[n - 1, n - 1])
        cos, sin = np.cos(ms * lon), np.sin(ms * lon)
        up = south = east = 0.0
        for n in range(1, DEGREES + 1):
            q, a, b = (R / r) ** (n + 2), g[n] * cos + h[n] * sin, ms * (h[n] * cos - g[n] * sin)
            up, south, east = up + (n + 1) * q * a @ P[n], south - q * a @ D[n], east - q * b @ P[n] / s
        cl, sl = math.cos(lon), math.sin(lon)
        return np.array([(up * s + south * c) * cl - east * sl, (up * s + south * c) * sl + east * cl, up * c - south * s])

    return at_point


def lies(year, lat, lon, high=110):
    """The latitude that counts for auroras there: that of a line which gets as high, if the Earth were a plain bar magnet. With how steep and how far east the field points."""
    b = field(year)
    out = np.array([math.cos(rad(lat)) * math.cos(rad(lon)), math.cos(rad(lat)) * math.sin(rad(lon)), math.sin(rad(lat))])  # Straight up
    flat = 1 - (1 - 1 / 298.257223563) ** 2  # The Earth is a little flat, so that isn't quite the way from its middle
    wide = 6378.137 / math.sqrt(1 - flat * out[2] ** 2)
    ground = np.array([wide * out[0], wide * out[1], wide * (1 - flat) * out[2]])
    east = np.array([-math.sin(rad(lon)), math.cos(rad(lon)), 0])
    here = b(ground)
    down, along = -here @ out, here @ east
    dip, turned = deg(math.atan2(down, math.hypot(along, here @ np.cross(out, east)))), deg(math.atan2(along, here @ np.cross(out, east)))
    p = ground + out * high
    low, way = np.linalg.norm(p), 1 if b(p) @ p > 0 else -1
    unit = lambda v: way * v / np.linalg.norm(v)
    top = low
    while True:
        k1 = unit(b(p))
        k2 = unit(b(p + 25 * k1))
        k3 = unit(b(p + 25 * k2))
        k4 = unit(b(p + 50 * k3))
        p = p + 50 / 6 * (k1 + 2 * k2 + 2 * k3 + k4)
        if np.linalg.norm(p) <= top:
            break
        top = np.linalg.norm(p)
    return math.copysign(deg(math.acos(math.sqrt(low / top))), dip), dip, turned


def away(el):
    """How many degrees farther toward the pole something is that high up in the sky, if it is as high above the ground as the red light."""
    return deg(math.acos(R / (R + TOPS) * math.cos(rad(el)))) - el


# Where, when, and how high it stood: from the horizon toward the pole over the zenith (90). The sources are in site/js/about/lights.js.
REPORTS = [
    ('Kyoto', 1770.7, 35.01, 135.77, 90),
    ('Santiago, by Huidobro', 1859.7, -33.47, -70.67, 60),
    ('Santiago, by Díaz', 1859.7, -33.47, -70.67, 90),
    ('Honolulu', 1859.7, 21.31, -157.86, 35),
    ('Shanghai', 1872.1, 31.22, 121.44, 90),
    ('Jacobabad', 1872.1, 28.28, 68.44, 90),
    ('Matsuyama', 1909.7, 33.84, 132.77, 30),
    ('Tucson', 1921.4, 32.22, -110.97, 90),
    ('Apia', 1921.4, -13.83, -171.77, 22),
    ('New Orleans', 1989.2, 29.95, -90.07, None),
    ('Chirimoyos', 2024.4, 23.43, -105.8, 60),
    ('Tivoli', 2024.4, -23.47, 18.02, 45),
]
if __name__ == '__main__':
    for name, year, lat, lon, el in REPORTS:
        real, dip, turned = lies(year, lat, lon)
        over = '' if el is None else f'   {el:2d} degrees high, so overhead at {abs(real) + away(el):5.1f}'
        print(f'{name:24s}{year:7.1f}   latitude {real:6.1f}   dip {dip:6.1f}   {turned:6.1f} degrees east{over}')
