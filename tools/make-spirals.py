# Makes site/art/galaxies.webp: eight galaxies as seen from straight above, one for each kind, for those on the map that we come close to.
#
# They are made up. What is known of a galaxy on the map is where it is, how large, how bright, how it leans and which kind it is, and all that is drawn as it
# was measured. Its arms are those of its kind, not its own: its page shows a real photo of it.
#
#   python3 tools/make-spirals.py
#
# Needs numpy, scipy and Pillow. Four pictures next to each other in two rows. A picture reaches from the middle to 1.25 times the radius that catalogs give.
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SIDE, REACH = 512, 1.25
OUT = Path(__file__).resolve().parent.parent / 'site' / 'art' / 'galaxies.webp'
OLD, YOUNG, PINK = np.array([1.0, 0.8, 0.56]), np.array([0.52, 0.72, 1.0]), np.array([1.0, 0.36, 0.5])

# arms: how many. slant: how steeply they wind, in degrees. crisp: how thin and bright they are. ragged: how much they fall apart into pieces. bar: how long,
# in shares of the radius. bulge: how large the bright ball in the middle is. young: how much light comes from young stars. dust: how dark the lanes are
KINDS = [
    dict(arms=0, slant=9, crisp=0.0, ragged=0.1, bar=0, bulge=0.2, young=0.02, dust=0.05),  # smooth: lenticular, or nobody has said what it is
    dict(arms=2, slant=8, crisp=0.6, ragged=0.35, bar=0, bulge=0.2, young=0.28, dust=0.7),  # Sa: tightly wound
    dict(arms=2, slant=15, crisp=1.0, ragged=0.4, bar=0, bulge=0.12, young=0.75, dust=0.9),  # Sb and Sc with two great arms
    dict(arms=4, slant=18, crisp=0.85, ragged=0.65, bar=0, bulge=0.08, young=1.0, dust=0.7),  # Sc with many arms
    dict(arms=2, slant=14, crisp=1.1, ragged=0.35, bar=0.36, bulge=0.1, young=0.7, dust=0.8),  # with a bar
    dict(arms=3, slant=20, crisp=0.8, ragged=0.7, bar=0.24, bulge=0.06, young=1.05, dust=0.55),  # with a small bar, and ragged
    dict(arms=9, slant=21, crisp=0.45, ragged=1.0, bar=0, bulge=0.1, young=0.7, dust=0.75),  # like wool: many short pieces of arms
    dict(arms=1, slant=26, crisp=0.35, ragged=1.5, bar=0.22, bulge=0.0, young=1.1, dust=0.2),  # irregular
]


def clouds(size, slope, seed):
    f = np.fft.rfft2(np.random.default_rng(seed).standard_normal((size, size)))
    k = np.hypot(np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None]) * size
    k[0, 0] = 1
    out = np.fft.irfft2(f * k**-slope * (k > 1.5), (size, size))
    return out / out.std()


def galaxy(seed, arms, slant, crisp, ragged, bar, bulge, young, dust):
    rng = np.random.default_rng(seed + 40)
    at = (np.arange(SIDE) + 0.5) / SIDE * 2 * REACH - REACH
    x, y = np.meshgrid(at, at)
    odd = 0.13 if arms == 1 else 0  # an irregular one has its middle next to its middle
    x0, y0 = x - odd, y + odd * 0.6
    r, a = np.hypot(x, y), np.arctan2(y, x)
    t = np.tan(np.radians(slant))
    wind = np.log(np.maximum(r, 0.02)) / t
    big, small, fine = (clouds(512, s, seed * 7 + n) for n, s in enumerate((1.7, 1.35, 1.1)))
    pick = lambda n, u, v: map_coordinates(n, [(u * 512) % 512, (v * 512) % 512], order=1, mode='grid-wrap')
    drawn = lambda n, along, over, off=0: pick(n, (a - wind) / (2 * np.pi) * over + off, (a + wind * t * t) / (2 * np.pi) * along + off)  # drawn out along the arms
    flat = lambda n, scale, off=0: pick(n, y / scale + off, x / scale + off)
    disk = np.exp(-r / 0.3) / (1 + np.exp((r - 0.98) / 0.05))
    light_old, light_young, lane = disk * 1.1, np.zeros_like(r), np.zeros_like(r)
    clump = np.exp(0.55 * drawn(small, 7, 6, 0.3) + 0.6 * flat(fine, 0.9) - 0.32)
    if arms:
        phase = a - wind + ragged * (0.55 * flat(big, 2.6) + 0.35 * drawn(big, 2, 3, 0.7))
        wave = np.cos((phase % (2 * np.pi)) * arms / 1.0)
        inner = np.clip((r - max(bar * 0.92, 0.1)) / 0.08, 0, 1)
        arm = np.exp((wave - 1) * (2.2 + 3.2 * crisp)) * inner
        # between the great arms, and broken where it is ragged
        arm = arm * np.clip(0.8 + 0.5 * ragged * drawn(big, 3, 5, 0.1), 0.05, 1.8)
        late = np.cos(((phase + 0.42 / arms * (1 + 0.3 * crisp)) % (2 * np.pi)) * arms)
        lane = np.exp((late - 1) * 11) * inner * np.clip(1.15 - r, 0, 1) * (0.6 + 0.5 * np.exp(-np.abs(drawn(fine, 9, 8, 0.2)) * 2))
        light_old = light_old * (1 + 0.8 * crisp * arm)
        glow = np.exp(-r / 0.5) / (1 + np.exp((r - 0.95) / 0.06))
        light_young = glow * (arm * clump * (0.35 + 0.75 * crisp) + 0.16 * clump * inner)
    if arms == 1:
        blob = np.exp(-((np.hypot(x0 * 0.85, y0 * 1.3) / 0.42) ** 1.9))
        light_young = 0.27 * blob * np.exp(0.9 * flat(big, 1.6, 0.4) + 0.7 * flat(small, 1.2) - 0.6)
        light_old = 0.55 * np.exp(-np.hypot(x0, y0 * 1.25) / 0.3) / (1 + np.exp((r - 0.95) / 0.08))
    if bar:
        p, q = x0 * np.cos(0.5) + y0 * np.sin(0.5), -x0 * np.sin(0.5) + y0 * np.cos(0.5)
        # the arms begin at the ends of the bar
        long = np.exp(-(((np.abs(p) / bar) ** 3.2 + (np.abs(q) / (bar * 0.2)) ** 2) ** 0.75))
        light_old += 0.62 * long
        lane = np.maximum(lane, 0.5 * np.exp(-(((q * np.sign(p) - bar * 0.1) / (bar * 0.06)) ** 2)) * np.clip((bar * 0.9 - np.abs(p)) / (bar * 0.3), 0, 1) * np.clip(np.abs(p) / 0.05, 0, 1)) if arms > 1 else lane
    if bulge:
        light_old += 2.3 * np.exp(-3.4 * np.sqrt(r / bulge)) + 0.7 * np.exp(-((r / bulge) ** 1.5))
    lost = dust * lane * 1.7 + 0.35 * dust * np.exp(-np.abs(drawn(small, 6, 7, 0.55)) * 3) * np.clip((r - 0.12) / 0.2, 0, 1) * np.clip(1.1 - r, 0, 1)
    # clusters of young stars, and the pink clouds around them
    dots, pinks = np.zeros((SIDE, SIDE)), np.zeros((SIDE, SIDE))
    if young > 0.1:
        many = light_young * clump
        spots = np.searchsorted(np.cumsum(many.ravel()), rng.uniform(0, many.sum(), int(2600 * young)))
        power = np.minimum((1 - rng.uniform(size=len(spots))) ** (-1 / 1.2), 30)
        pink = rng.uniform(size=len(spots)) < 0.24
        np.add.at(dots.ravel(), spots[~pink], power[~pink])
        np.add.at(pinks.ravel(), spots[pink], power[pink])
        dots, pinks = gaussian_filter(dots, 0.8) * 0.055, gaussian_filter(pinks, 1.1) * 0.12
    shade = lambda much: np.exp(-lost * much)
    out = [light_old * OLD[c] * shade((0.75, 1, 1.3)[c]) + young * (light_young * 1.7 + dots) * YOUNG[c] * shade((0.75, 1, 1.3)[c]) + young * pinks * PINK[c] for c in range(3)]
    return np.stack(out, -1) * (1 - np.clip((r - 1.1) / 0.13, 0, 1))[..., None]


def main():
    tiles = [galaxy(i, **k) for i, k in enumerate(KINDS)]
    # as their square roots, so that the faint parts keep their steps. The brightest middle may burn out a little, as in a photo
    look = [(np.sqrt(np.clip(t / 1.6, 0, 1)) * 255 + 0.5).astype(np.uint8) for t in tiles]
    Image.fromarray(np.vstack([np.hstack(look[:4]), np.hstack(look[4:])])).save(OUT, quality=84, method=6)
    print(OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
