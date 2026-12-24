# Makes site/art/milkyway-young.webp, -old.webp and -dust.webp: the Milky Way as it would look from above, its young stars, its old ones and its dust.
#
# Nobody has seen that. What is known is where its arms run, from radio telescopes that measured how far some 200 young stars are: Reid and others,
# "Trigonometric Parallaxes of High-mass Star-forming Regions: Our View of the Milky Way", 2019, table 2. And how its bar lies, from Wegg, Gerhard and
# Portail, "The Structure of the Milky Way's Bar Outside the Bulge", 2015. On our side of the Galaxy the arms are where they were measured. On the far
# side they are carried on at the same slant, and the clouds, the dust and the clusters in them are made up, the way they look in other galaxies.
#
#   python3 tools/make-milkyway.py [size]
#
# Needs numpy, scipy and Pillow. North of the Galaxy is toward us, the Sun is below the middle and on its way to the left, and all of it turns clockwise.
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SIZE = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
REACH = 17.5  # kiloparsecs from the middle to the edge of the picture
SUN = 8.15  # and from the middle to the Sun
RAD = np.pi / 180
BAR = (30, 5.0)  # how far the near end of the bar is turned from the line to the Sun, in degrees, and how long each half is
OUT = Path(__file__).resolve().parent.parent / 'site' / 'art'
rng = np.random.default_rng(8)

# Each arm as measured: how far around from the Sun its bend is, in degrees, how far out that is, how steeply it winds inward and outward of the bend, and
# from where to where it was measured. Then how far it is carried on, both ways, at which slant, and how strong it is: in old stars, and in young ones.
ARMS = {
    'norma': dict(bend=18, at=4.46, inner=19.5, outer=-1.0, seen=(5, 54), on=(-352, 70), slant=9.7, old=0.2, young=0.5),
    'scutum': dict(bend=23, at=4.91, inner=12.1, outer=14.1, seen=(0, 104), on=(-372, 70), slant=11.2, old=1.0, young=1.0),
    'sagittarius': dict(bend=24, at=6.04, inner=1.0, outer=17.1, seen=(2, 97), on=(-262, 128), slant=11.6, old=0.2, young=0.62),
    'perseus': dict(bend=40, at=8.87, inner=8.7, outer=10.3, seen=(-23, 115), on=(-196, 226), slant=10.4, old=1.0, young=1.0),
    'local': dict(bend=9, at=8.26, inner=11.4, outer=11.4, seen=(-8, 34), on=(-34, 72), slant=11.4, old=0.05, young=0.5),
}


def spine(arm, turn):
    """How far out an arm is, so many degrees around from the Sun."""
    a, b = arm['seen']
    slant = np.where(turn < a, arm['slant'], np.where(turn > b, arm['slant'], np.where(turn < arm['bend'], arm['outer'], arm['inner'])))
    steps = np.concatenate([[0], np.cumsum(-(np.tan(slant[1:] * RAD) + np.tan(slant[:-1] * RAD)) / 2 * np.diff(turn) * RAD)])
    return arm['at'] * np.exp(steps - np.interp(arm['bend'], turn, steps))


def field(size, slope, seed):
    """Clouds: noise with detail of every size, the larger the stronger. It fits together at its edges."""
    f = np.fft.rfft2(np.random.default_rng(seed).standard_normal((size, size)))
    k = np.hypot(np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None]) * size
    k[0, 0] = 1
    f *= k**-slope
    f[0, 0] = 0
    out = np.fft.irfft2(f, (size, size)).astype(np.float32)
    return out / out.std()


def main():
    across = (np.arange(SIZE) + 0.5) / SIZE * 2 - 1
    # x points to where the Sun is heading, and y away from the Sun
    x, y = np.meshgrid(-across * REACH, -across * REACH)
    x, y = x.astype(np.float32), y.astype(np.float32)
    r = np.hypot(x, y)
    turn = np.arctan2(x, -y)  # from the Sun, the way the Galaxy turns

    # Everything is drawn out along the arms, because the inside of a galaxy goes around in less time than the outside.
    wind = np.log(np.maximum(r, 0.3)) / np.tan(11 * RAD)
    big, small, fine, rough = (field(1024, s, seed) for s, seed in ((1.55, 1), (1.35, 2), (1.2, 3), (1.6, 4)))

    def drawn(noise, along, over, at=0.0, sway=0.0):
        """Noise that follows the arms: `along` times around the Galaxy, `over` times from one winding to the next."""
        u = (turn + wind + sway) / (2 * np.pi) * over
        v = (turn - np.tan(11 * RAD) * np.log(np.maximum(r, 0.3))) / (2 * np.pi) * along
        return map_coordinates(noise, [(u + at) * 1024 % 1024, (v + at) * 1024 % 1024], order=1, mode='grid-wrap')

    flat = lambda noise, scale, at=0.0: map_coordinates(noise, [(y / scale + at) * 1024 % 1024, (x / scale + at) * 1024 % 1024], order=1, mode='grid-wrap')
    sway = 0.16 * flat(rough, 21)  # no arm is as smooth as its formula
    wide = 0.13 * flat(big, 33, 0.3)

    # How far each point is from each arm, across it, in kiloparsecs. Less than 0 is on the inside.
    ways = np.linspace(-420, 260, 6801)
    cos = np.cos(11 * RAD)
    old, young, lane = (np.zeros_like(r) for _ in range(3))
    patches = np.clip(0.95 + 0.42 * drawn(rough, 1.0, 5, 0.25) + 0.22 * drawn(big, 3, 5, 0.6), 0.12, 1.7)  # an arm is brighter here and fainter there
    swell = np.clip(r / 8, 0.45, 1.5)
    tracks = []
    for arm in ARMS.values():
        track = spine(arm, ways)
        tracks.append((arm, track))
        lo, hi = arm['on']
        for lap in (-1, 0, 1):
            deg = turn / RAD + 360 * lap
            off = (r - np.interp(deg, ways, track, left=1e3, right=1e3)) * cos + (sway + wide) * swell
            ends = np.clip((deg - lo) / 70, 0, 1) * np.clip((hi - deg) / 24, 0, 1)
            width = 0.17 + 0.03 * r
            old += arm['old'] * ends * np.exp(-((off / (width * 2.4)) ** 2))
            young = np.maximum(young, arm['young'] * ends * np.exp(-(np.abs((off - 0.05) / width) ** 1.8)) * patches)
            lane = np.maximum(lane, arm['young'] ** 0.6 * ends * np.exp(-(((off + width * 0.95 + 0.05 * grainy(flat, small)) / (0.1 + 0.009 * r)) ** 2)))

    # Spurs: short arms that branch off outward from the long ones, at a steeper slant
    for _ in range(150):
        arm, track = tracks[rng.choice(len(tracks), p=[0.2, 0.28, 0.2, 0.28, 0.04])]
        start = rng.uniform(arm['on'][0] + 40, arm['on'][1] - 10)
        out = np.interp(start, ways, track)
        if not 3.8 < out < 13.5:
            continue
        slant, long_, strong = rng.uniform(20, 42) * RAD, rng.uniform(1.0, 3.6) * np.clip(out / 8, 0.6, 1.4), rng.uniform(0.25, 0.75) * arm['young'] ** 0.5
        a0 = start * RAD
        away = (turn - a0 + np.pi) % (2 * np.pi) - np.pi
        along = -away * out / np.cos(slant)  # trailing, like the arms
        off = (r - out * np.exp(np.clip(-away, -1.2, 1.2) * np.tan(slant))) * np.cos(slant) + 0.7 * (sway + wide) * swell
        there = np.clip(along / 0.4, 0, 1) * np.clip(1 - along / long_, 0, 1) ** 0.7
        width = 0.11 + 0.012 * out
        young = np.maximum(young, strong * there * np.exp(-((off / width) ** 2)) * patches)
        lane = np.maximum(lane, 0.75 * strong * there * np.exp(-(((off + width * 1.2) / (0.06 + 0.005 * out)) ** 2)))

    # The bar, seen from above
    b = BAR[0] * RAD
    p, q = x * np.sin(b) - y * np.cos(b), x * np.cos(b) + y * np.sin(b)
    long = np.exp(-((np.abs(p) / 2.7) ** 2 + (np.abs(q) / (0.62 + 0.05 * np.abs(p))) ** 2) ** 0.62) * np.clip((BAR[1] + 0.8 - np.abs(p)) / 1.6, 0, 1)
    ends = np.exp(-(((np.abs(p) - 4.7) / 0.7) ** 2) - ((q / 0.55) ** 2))
    ring = np.exp(-(((np.hypot(p / 4.6, q / 3.4) - 1) / 0.075) ** 2)) * patches  # the arms that hug the bar, some 3 kiloparsecs out
    young = np.maximum(young * np.clip((r - 3.0) / 1.3, 0, 1), np.maximum(0.42 * ring, 0.7 * ends))
    lane = np.maximum(lane * np.clip((r - 2.8) / 1.5, 0, 1), 0.5 * ring)
    bar_lane = np.exp(-(((q * np.sign(p) - 0.42 * (1 - np.exp(-np.abs(p) / 0.7)) + 0.03 * p * np.sign(p)) / (0.07 + 0.02 * np.abs(p))) ** 2)) * np.clip((4.6 - np.abs(p)) / 1.5, 0, 1) * np.clip(np.abs(p) / 0.4, 0, 1)

    # Clumps
    lumps = 0.5 * drawn(big, 3, 4) + 0.55 * drawn(small, 9, 9, 0.4) + 0.5 * drawn(fine, 20, 15, 0.7)
    grain = 0.7 * flat(fine, 7) + 0.6 * flat(small, 12, 0.6)
    clump = np.exp(0.62 * lumps + 0.62 * grain - 0.35)
    edge = 1 / (1 + np.exp((r - 13.4) / 0.8))

    hole = 1 - 0.62 * np.exp(-((r / 3.3) ** 2.4))  # beside the bar there is little
    disk = np.exp(-r / 2.75) * np.exp(-((r / 15) ** 8)) * hole
    stars_old = disk * (1 + 1.15 * old) * np.exp(0.1 * lumps + 0.08 * grain) * 4.4 + 1.5 * long + 0.2 * ends
    floc = np.exp(0.95 * lumps + 0.8 * grain - 0.7) * np.clip((r - 3.2) / 2, 0, 1)
    young = young**1.3
    stars_young = np.exp(-r / 6.2) * edge * (young * clump * 1.9 + 0.13 * floc)

    # Dust lies on the inside of the arms, in threads, and reaches out between them
    thread = lambda n, sharp: np.exp(-np.abs(n) * sharp)
    web = np.maximum(thread(0.8 * drawn(small, 5, 8, 0.2) + 0.5 * flat(fine, 6, 0.3), 3.0), 0.8 * thread(0.7 * flat(small, 11, 0.55) + 0.5 * flat(fine, 5, 0.1), 3.4))
    feather = thread(0.75 * flat(small, 6.5, 0.8) + 0.45 * drawn(fine, 14, 9, 0.45), 2.6)
    dust = np.exp(-r / 7.5) * np.clip((r - 2.6) / 1.6, 0.1, 1) / (1 + np.exp((r - 12.4) / 0.9))
    dust = dust * (5.2 * lane * (0.45 + 0.9 * web + 0.35 * clump) + 2.6 * np.clip(young * 1.4, 0, 1) * feather + 0.95 * web * np.exp(0.5 * lumps) + 0.3) + 1.5 * bar_lane * (0.4 + web)

    # Clusters of young stars, and the pink clouds of gas that they light up. There are the more of them, the more young stars there are.
    many = young * clump**1.5 * np.exp(-r / 7.5) * edge
    chance = np.cumsum(many.ravel().astype(np.float64))
    found = np.searchsorted(chance, rng.uniform(0, chance[-1], 26000))
    iy, ix = np.unravel_index(found, many.shape)
    power = np.minimum((1 - rng.uniform(size=len(ix))) ** (-1 / 1.15), 60)  # a few are very bright
    pinks = rng.uniform(size=len(ix)) < 0.16
    dot = SIZE / 2048
    blue, pink = np.zeros((SIZE, SIZE)), np.zeros((SIZE, SIZE))
    for layer, which, gain in ((blue, ~pinks, 0.055), (pink, pinks, 0.42)):
        size = np.clip(0.5 * power**0.3, 0.5, 2.1) * dot * (1 if layer is blue else 1.7)
        step = np.round(np.log2(size) * 2)
        for w in np.unique(step[which]):
            chosen, s, part = which & (step == w), 2 ** (w / 2), np.zeros((SIZE, SIZE))
            np.add.at(part, (iy[chosen], ix[chosen]), power[chosen] ** 0.85 * gain * 7 * dot**2)
            layer += gaussian_filter(part, max(s, 0.45)) / 1.0

    light = stars_young[..., None] * np.array([0.47, 0.69, 1.0]) + blue[..., None] * np.array([0.64, 0.82, 1.0]) + pink[..., None] * np.array([1.0, 0.24, 0.42])
    save(light, stars_old * 0.42, dust, r)


def grainy(flat, noise):
    return flat(noise, 8, 0.12)


def save(young, old, dust, r):
    """
    Pictures have only 256 steps, and most of a galaxy is dark. So how all of it fades outward is left out here, and gl/milkyway.js puts it back. What
    remains is kept as its square root, for the same reason.
    """
    thin = np.exp(-r / 4.5) / (1 + np.exp((r - 13.8) / 0.8))
    root = lambda light, most: (np.sqrt(np.clip(light / most, 0, 1)) * 255 + 0.5).astype(np.uint8)
    print('most', *(round(float(np.percentile(x, 99.95)), 2) for x in (young / thin[..., None], old / thin, dust / thin)))
    Image.fromarray(root(young / thin[..., None], 14)).save(OUT / 'milkyway-young.webp', quality=80, method=6)
    Image.fromarray(root(old / thin, 6)).resize((SIZE // 2, SIZE // 2), Image.LANCZOS).save(OUT / 'milkyway-old.webp', quality=90, method=6)
    Image.fromarray(root(dust / thin, 20)).save(OUT / 'milkyway-dust.webp', quality=62, method=6)


if __name__ == '__main__':
    main()
