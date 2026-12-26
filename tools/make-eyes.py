#!/usr/bin/env python3
"""Makes the nine photos of the page "With your own eyes", and for each of them a map of how bright it is to eyes in the dark that stand right
in front of it, and data/eyes.json with a list of its stars. Run it once; the results are committed.

    pip install numpy opencv-python-headless
    python3 -I tools/make-eyes.py <folder with the photos> <folder with 502nmos.fits and 656nmos.fits>

The photos are those of ESA/Hubble (CC BY 4.0), named as in SIGHTS below. The two files with raw data are of the Pillars of Creation as Hubble saw
them in 1995 (proposal 5773, J. Hester; public domain): laid over the photo, they show how its colors follow the light that came in.

Brightness is that of the night, in cd/m²: 1700 lumens per watt, weighed by how well the rods of an eye see each wavelength. For nebulae that is
their light at 496 and 501 nm (oxygen) and 486 nm (hydrogen), because rods are all but blind to the red light at 656 nm. Dust on the way from there
to here is taken away. Between the points for which somebody has measured the brightness, the map follows the photo.

Most stars on such a photo only happen to be in the same direction, much closer to us or much farther away. So only those are kept that belong
there: the stars in the middle of what has been thrown off, and those of the two young clusters. In front of the Pillars nobody can tell from the
photo alone which ones belong to the cluster, so there, all of them are kept.
"""
import json, os, sys
import cv2
import numpy as np

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site')
LONG, MAP = 1600, 1200  # the longer side of a photo and of its map, at most, in dots
DECADES = 3.4  # a map goes over so many powers of ten from black to white, unless something else is said below
LINE = 1700 * 4.2545e7  # what 1 erg/s/cm² per square arcsecond, weighed by the rods, is in cd/m²
MAG = 12.58  # a square arcsecond of this magnitude is 1 cd/m² (Crumey 2014)
FULL = 4200  # minutes of arc: how wide the longer side of a photo looks to whoever stands right in front of it, 70 degrees
FAINTEST = 9.5  # a star this bright from there is just seen by whoever goes four times closer
PALE = 1.2  # so many magnitudes too faint are the stars of the Pillars in the photo, against Hubble's raw data (78 stars)


def oxygen(line):
    """Oxygen shines at 501 nm, and a third as strongly at 496 nm: what both are to the rods, from the flux of the first."""
    return line * (0.985 + 0.955 / 2.94)


def closer(wide):
    """How many magnitudes brighter a star is that was `wide` minutes of arc wide with everything around it, and is now 70 degrees wide."""
    return 5 * np.log10(FULL / wide)


def stars_of(im, least):
    """What stands out from its surroundings, is small and about as wide as high: [x, y, radius, how much brighter it is]."""
    top, found = im.max(-1), []
    for r in (2, 4, 8, 16, 26):
        over = top.astype(np.int16) - cv2.medianBlur(top, 4 * r + 1)
        n, piece, box, mid = cv2.connectedComponentsWithStats((over > 255 * least * (1 + 0.25 * np.log2(r / 2))).astype(np.uint8), connectivity=8)
        for i in range(1, n):
            x, y, w, h, area = box[i]
            if area < 2 or max(w, h) > min(3.6 * r, 2.1 * min(w, h)) + 1 or area < 0.38 * w * h:
                continue
            peak = over[y:y + h, x:x + w][piece[y:y + h, x:x + w] == i].max() / 255
            if peak < 1.7 * least + 0.1 * (r > 4):
                continue
            wide, (cx, cy) = np.sqrt(area / np.pi), mid[i]
            near = [f for f in found if np.hypot(cx - f[0], cy - f[1]) < max(wide, f[2])]
            if not any(f[2] > wide for f in near):
                found = [f for f in found if not any(f is g for g in near)] + [(cx, cy, wide, peak)]
    return found


def without(im, stars, turn, grow):
    """The photo without its stars and without the crosses that the telescope draws on the brightest. `turn` says at which angle those stand, and `grow` how far their light reaches."""
    cover = np.zeros(im.shape[:2], np.uint8)
    for x, y, r, _ in stars:
        cv2.circle(cover, (round(x), round(y)), int(np.ceil(grow * r + 1.5)), 1, -1)
        for a in (turn, turn + 90) if r > 4 else ():
            to = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))]) * r * 5.5
            ends = [tuple(int(v) for v in np.round((x, y) + s * to)) for s in (-1, 1)]
            cv2.line(cover, *ends, 1, max(3, int(r * 0.55)))
    return cv2.inpaint(im, cover, 5, cv2.INPAINT_TELEA)


def raw(path):
    """A FITS file: blocks of 2880 letters that say what follows, up to one with END, and then the numbers."""
    data, at, says = open(path, 'rb').read(), 0, {}
    while 'END' not in says:
        for k in range(at, at + 2880, 80):
            card = data[k:k + 80].decode('latin1')
            says[card[:8].strip()] = card[10:].split('/')[0].strip()
        at += 2880
    wide, high = int(says['NAXIS1']), int(says['NAXIS2'])
    return np.frombuffer(data, '>f4', wide * high, at).reshape(high, wide)[::-1].astype(np.float32)  # upside down, as FITS files are


def pillars(im, y, folder):
    """How much light of oxygen and hydrogen came in where the photo is so and so blue and green: straight from Hubble's data."""
    ox, hy = raw(os.path.join(folder, '502nmos.fits')), raw(os.path.join(folder, '656nmos.fits'))
    gray = np.clip((np.log10(np.maximum(hy, 1e-3)) - np.log10(40)) / np.log10(400 / 40), 0, 1)
    sift, match = cv2.SIFT_create(6000), cv2.BFMatcher()
    (ka, da), (kb, db) = (sift.detectAndCompute(a, None) for a in ((gray * 255).astype(np.uint8), im[..., 1]))
    good = [p for p, q in match.knnMatch(da, db, k=2) if p.distance < 0.72 * q.distance]
    onto, kept = cv2.estimateAffinePartial2D(np.float32([ka[p.queryIdx].pt for p in good]), np.float32([kb[p.trainIdx].pt for p in good]), ransacReprojThreshold=4)
    print('  laid over the photo by', int(kept.sum()), 'of', len(good), 'points')
    there = [cv2.blur(cv2.warpAffine(np.ascontiguousarray(a), onto, y.shape[1::-1], flags=cv2.INTER_AREA), (9, 9)) for a in (ox, hy)]
    whole = cv2.erode(((there[0] > 0.5) & (there[1] > 10)).astype(np.uint8), np.ones((31, 31))) > 0
    light = []
    for part, channel in zip(there, (2, 1)):
        seen, steps = cv2.blur(y[..., channel], (9, 9)), np.arange(0.1, 0.99, 0.08)
        curve = [np.median(part[whole & (seen >= a) & (seen < a + 0.08)]) if (whole & (seen >= a) & (seen < a + 0.08)).sum() > 60 else None for a in steps]
        points = [(a + 0.04, c) for a, c in zip(steps, curve) if c is not None]
        first, last = points[0], points[-1]
        points = [(0, first[1] * 0.55), *points, (1, last[1] * 1.15)]
        print('  ', ' '.join(f'{a:.2f}:{c:.0f}' if c > 20 else f'{a:.2f}:{c:.1f}' for a, c in points), 'follows with', round(float(np.corrcoef(seen[whole], np.log(np.maximum(part[whole], 0.3)))[0, 1]), 2))
        light.append(np.interp(y[..., channel], *zip(*points)) / part[whole].mean())
    # Drissen et al. 2020 (https://arxiv.org/abs/2002.05313), table 2: within a circle of 3'11", hydrogen at 486 nm 1.4 and oxygen at 501 nm 1.61, in 1e-10 erg/s/cm².
    area = np.pi / 4 * 191 ** 2
    return LINE * (oxygen(1.61e-10 / area) * light[0] + 0.862 * 1.4e-10 / area * light[1])


def rise(v, decades, black=0):
    """From how light the photo is to how much light came in, if it shows so many powers of ten above its black."""
    return (10 ** (decades * np.maximum(0, v - black)) - 1) / (10 ** decades - 1)


def within(v, middle, radius, wide):
    """How much of the light falls within so many seconds of arc from the middle."""
    row, col = np.mgrid[0:v.shape[0], 0:v.shape[1]]
    return v[np.hypot(col - middle[0] * v.shape[1], row - middle[1] * v.shape[0]) * wide * 60 / v.shape[1] < radius].sum() / v.sum()


def cats_eye(y, dot, _):
    """The photo shows more powers of ten the fainter its halo really is: as many as it takes until 97 percent of the light is within 15 seconds of arc."""
    decades = next(d for d in np.arange(1, 6, 0.05) if within(rise(y[..., 2], d, 0.03), (0.503, 0.506), 15, 1.1724) > 0.97)
    print('  the photo of the Cat\'s Eye shows', round(float(decades), 2), 'powers of ten')
    return share(rise(y[..., 2], decades, 0.03), 0.862 * 310.9e-12 + 0.985 * 2209e-12 + 0.955 * 740.4e-12, dot)


def share(v, total, area):
    """`total` erg/s/cm², weighed by the rods, spread over the picture as `v` is. `area` is that of a dot in square arcseconds."""
    return LINE * total * v / v.sum() / area


def magnitudes(v, curve, rods):
    """From how light the photo is to magnitudes per square arcsecond, and to the light that the rods see of it: `rods` times as much as cones do."""
    return rods * 10 ** ((MAG - np.interp(v, *zip(*curve))) / 2.5)


ORION_STARS = [(0.4434, 0.4503, 5.13), (0.4375, 0.4484, 6.71), (0.4508, 0.4461, 6.73), (0.4472, 0.4425, 7.96), (0.3906, 0.5039, 5.02), (0.3613, 0.5055, 6.38), (0.3203, 0.2064, 6.75)]
ORION = [(0, -3), (0.06, -2.7), (0.135, -2.44), (0.2, -2.2), (0.3, -1.87), (0.4, -1.55), (0.5, -1.27), (0.6, -1), (0.7, -0.73), (0.8, -0.44), (0.95, 0), (1, 0.12)]
WHIRLPOOL = [(0, 24.4), (0.05, 23.7), (0.11, 23.1), (0.2, 22.3), (0.28, 21.6), (0.35, 21.1), (0.4, 20.7), (0.45, 20.4), (0.58, 19.8), (0.8, 18.6), (0.85, 17.8), (0.92, 17), (1, 16.5)]
SOMBRERO = [(0, 24.2), (0.14, 23.2), (0.27, 22.2), (0.38, 21.4), (0.52, 20.5), (0.65, 19.6), (0.76, 18.8), (0.87, 17.7), (0.93, 16.7), (0.96, 15.8), (0.99, 14.7), (1, 14)]

# `own`: the stars that belong there, as [across, down, magnitude from here], or True for all those in the photo.
# The magnitudes: https://en.wikipedia.org/wiki/Cat%27s_Eye_Nebula, …/Ring_Nebula, …/Crab_Pulsar and …/Theta2_Orionis, for the four of the Trapezium
# https://astropix.com/html/observing/trapezium.html, and for NU Orionis the star catalog of this site.
# `wide`: minutes of arc from the left to the right. `clear`: how many times brighter it is without the dust on the way. `least`: what counts as a star.
# `light(y, dot, …)` gives the brightness from here, with y the photo without stars (red, green, blue from 0 to 1) and dot the area of a dot.
SIGHTS = {
    # The dust is measured by how red hydrogen shines: 6.5 instead of 2.9 times as strongly at 656 as at 486 nm (McLeod et al. 2015, https://arxiv.org/abs/1504.03323). That would be 12
    # times; some of it is around the Pillars themselves, so 8.
    'pillars': dict(file='heic1501a', wide=4.529, clear=8, own=True, stars=[(143, 372, 19), (700, 1316, 8)], light=pillars),
    # Weilbacher et al. 2015 (https://arxiv.org/abs/1507.00006) and Baldwin et al. 1991: 1.6 to 2.2e-13 erg/s/cm² per square arcsecond at 486 nm close to its brightest stars, and 2.8 times
    # that at 501 nm. How it falls off with the distance from them: O'Dell and Goss 2009 (https://arxiv.org/abs/0909.0538), table 1.
    'orion': dict(file='heic0601a', wide=30.027, clear=4.5, own=True, known=ORION_STARS, light=lambda y, dot, _: LINE * 2.5e-13 * (0.862 + oxygen(2.5)) * 10 ** np.interp(0.75 * y[..., 1] + 0.25 * y[..., 2], *zip(*ORION))),
    # Wesson and Liu 2004 (https://arxiv.org/abs/astro-ph/0302434): 310.9, 2209 and 740.4e-12 erg/s/cm² at 486, 501 and 496 nm in all, 97 percent of it within 15" of its middle.
    'cats-eye': dict(file='heic0414a', wide=1.1724, clear=1.26, own=[(0.5031, 0.5067, 11.4)], decades=5, grow=2.5, light=cats_eye),
    # Lame and Pogge 1994 (https://ui.adsabs.harvard.edu/abs/1994AJ....108.1860L): hydrogen at 486 nm about 9e-11 erg/s/cm² in all, oxygen at 501 nm 10.3 times that.
    'ring': dict(file='heic1310a', wide=2.1, clear=1.35, grow=3.2, own=[(0.5084, 0.4928, 15.75)], stars=[(59, 806, 18), (1387, 105, 9), (1179, 56, 14), (1008, 20, 8), (1240, 1223, 5), (1310, 596, 5)], light=lambda y, dot, _: share(rise((y[..., 1] + y[..., 2]) / 2, 0.6, 0.05), 9e-11 * (0.862 + oxygen(10.3)), dot)),
    # Groves et al. 2002 (https://arxiv.org/abs/astro-ph/0208094): 10 ** -10.55 erg/s/cm² at 486 nm in all, 11.6 times that at 501 nm. Dust on the way: Matsuura et al. 2005.
    'butterfly': dict(file='heic0910h', wide=2.3506, clear=3.4, grow=2.4, stars=[(151, 888, 9)], light=lambda y, dot, _: share(rise(0.3 * y[..., 1] + 0.7 * y[..., 2], 1.5, 0.06), 10 ** -10.55 * (0.862 + oxygen(11.6)), dot)),
    # Davidson 1987 (https://ui.adsabs.harvard.edu/abs/1987AJ.....94..964D): 2.1e-10 erg/s/cm² from oxygen at 496 and 501 nm, in this photo the red, and 0.75e-12 per 0.1 nm from fast
    # electrons, which shine in all colors.
    'crab': dict(file='heic0515a', wide=6.4076, clear=4.6, grow=2, own=[(0.5215, 0.5072, 16.65)], light=lambda y, dot, _: share(rise(cv2.GaussianBlur(y[..., 2], (0, 0), 3), 1.3, 0.04), 0.75e-12 * 980, dot) + share(rise(y[..., 0], 1.3, 0.04), 0.98 * 2.1e-10, dot)),
    # Raymond et al. 2020 (https://arxiv.org/abs/2010.12911), table 3, on one of its threads, without dust: 1.25e-14 erg/s/cm² per square arcsecond at 501 nm, 2.6e-15 at 656 nm.
    'veil': dict(file='heic1520a', wide=7.1138, clear=1, light=lambda y, dot, _: LINE * (oxygen(1.25e-14) + 0.862 * 0.9e-15) * rise(0.85 * y[..., 2] + 0.15 * y[..., 0], 1.2, 0.05) / rise(0.75, 1.2)),
    # Both galaxies together have magnitude 8.1 (Clark, https://clarkvision.com/visastro/appendix-e.html, and the RC3); its arms reach magnitude 20 per square arcsecond (Lee et al. 2011,
    # https://arxiv.org/abs/1107.4827).
    'whirlpool': dict(file='heic0506a', wide=9.5616, clear=1.1, whole=8.1, light=lambda y, dot, _: magnitudes(y[..., 1], WHIRLPOOL, 2)),
    # Magnitude 8.1 in all (the same two), and its halo as measured by Jardel et al. 2011 (https://arxiv.org/abs/1107.1238).
    'sombrero': dict(file='opo0328a', wide=9.572, clear=1.16, whole=8.1, turn=0, grow=2.4, stars=[(1184, 648, 16)], light=lambda y, dot, _: magnitudes(y[..., 1], SOMBRERO, 1.6)),
}


def main(photos, data):
    out, about = os.path.join(SITE, 'art', 'eyes'), {}
    os.makedirs(out, exist_ok=True)
    for key, it in SIGHTS.items():
        path = next(os.path.join(photos, f) for f in sorted(os.listdir(photos)) if f.startswith(it['file']))
        im = cv2.imread(path)
        k = LONG / max(im.shape[:2])
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else im
        high, wide = im.shape[:2]
        # The stars were looked for in photos 1400 dots long, so that is what the list above and the sizes are in.
        small = 1400 / max(high, wide)
        look = cv2.resize(im, None, fx=small, fy=small, interpolation=cv2.INTER_AREA) if small < 1 else im
        stars = stars_of(look, it.get('least', 0.16))
        stars += [(*s, 1) for s in it.get('stars', []) if not any(np.hypot(s[0] - t[0], s[1] - t[1]) < s[2] for t in stars)]
        gas = without(look, stars, it.get('turn', 45), it.get('grow', 1.6))
        y, starry = (a[..., ::-1].astype(np.float32) / 255 for a in (gas, look))
        dot = (it['wide'] * 60 / look.shape[1]) ** 2
        light, lit = (it['light'](look, a, data) if it['light'] is pillars else it['light'](a, dot, data) for a in (y, starry))
        if 'whole' in it:
            rods = 2 if key == 'whirlpool' else 1.6
            found = MAG - 2.5 * np.log10((light / rods).sum() * dot)
            print('  magnitude in all', round(float(found), 2), 'made', it['whole'])
            light *= 10 ** ((found - it['whole']) / 2.5)
        light = np.maximum(light * it['clear'], 1e-7)
        lit *= np.median(light[light > 1e-6] / np.maximum(lit[light > 1e-6], 1e-9))  # the photo with its stars, on the same scale
        most, decades = float(np.percentile(light, 99.98)), it.get('decades', DECADES)
        gray = np.clip(1 + (np.log10(light) - np.log10(most)) / decades, 0, 1)
        k = MAP / max(gray.shape)
        gray = cv2.resize(gray.astype(np.float32), None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else gray
        cv2.imwrite(os.path.join(out, f'{key}.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, 84])
        cv2.imwrite(os.path.join(out, f'{key}-light.webp'), (gray * 255 + 0.5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
        # How much light a star sends: that of its dots, and more for those that are too bright for the photo and have only become wider.
        kept, extra, nearer = [], np.maximum(0, lit - light), closer(it['wide'] * max(1, high / wide))
        for x, y0, r, _ in stars if it.get('own') is True else ():
            row, col = (slice(max(0, int(c - 2 * r - 1)), int(c + 2 * r + 2)) for c in (y0, x))
            kept.append((x / look.shape[1], y0 / look.shape[0], MAG - 2.5 * np.log10(max(1e-12, extra[row, col].sum() * dot)) - PALE - nearer))
        for x, y0, home in it.get('known', []) + (it.get('own') if isinstance(it.get('own'), list) else []):
            kept = [k for k in kept if np.hypot(k[0] - x, k[1] - y0) > 0.004] + [(x, y0, home - 2.5 * np.log10(it['clear']) - nearer)]
        kept = sorted((k for k in kept if k[2] < FAINTEST), key=lambda k: k[2])[:400]
        shown = im[..., ::-1].astype(np.float32) / 255
        shown = np.where(shown < 0.04045, shown / 12.92, ((shown + 0.055) / 1.055) ** 2.4).sum(-1).mean()  # how bright the photo is, in dots of red, green and blue
        sizes = [os.path.getsize(os.path.join(out, f'{key}{part}.webp')) // 1024 for part in ('', '-light')]
        print(key, wide, 'x', high, sizes, 'KB', len(kept), 'stars, brightness: middle', '%.1e' % np.median(light), 'mean', '%.1e' % light.mean(), 'most', '%.1e' % most)
        patch = cv2.blur(light, (60, 60)).max()  # its brightest spot three degrees wide
        about[key] = dict(w=wide, h=high, most=float('%.3g' % most), decades=decades, mean=float('%.3g' % light.mean()), patch=float('%.3g' % patch), shown=round(float(shown), 4),
                          stars=[round(float(v)) for x, y0, m in kept for v in (x * 1e4, y0 * 1e4, m * 10)])
    return about


if __name__ == '__main__':
    about = main(*sys.argv[1:3])
    with open(os.path.join(SITE, 'data', 'eyes.json'), 'w') as f:
        json.dump(about, f, separators=(',', ':'))
        f.write('\n')
