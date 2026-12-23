#!/usr/bin/env python3
"""Makes the pictures of the Milky Way: the whole sky, and a strip along the galaxy at twice the detail. Run it once; the results are
committed.

    pip install opencv-python numpy
    python3 -I tools/make-sky.py <milkyway_2020_8k.jpg>

The picture is NASA SVS 4851, Deep Star Maps 2020 (https://svs.gsfc.nasa.gov/4851, public domain), 8192 x 4096. It adds up the light
of 1.7 billion stars that the Gaia telescope measured. It is a map of the sky from inside, with east on the left.
"""
import os, sys
import cv2, numpy as np

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
WIDE, REACH = 8192, 22.5  # the strip's width, and how far it goes on either side of the galaxy's middle line, in degrees
# Turns a direction in the sky into one measured from the middle of the galaxy
GALAXY = np.float32([[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]])


def save(name, image, quality):
    path = os.path.join(OUT, name + '.webp')
    cv2.imwrite(path, np.clip(image * 255 + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(f'{name:14s} {image.shape[1]} x {image.shape[0]}  {os.path.getsize(path) // 1024} KB')


def shrink(image, width):
    return cv2.resize(image, (width, image.shape[0] * width // image.shape[1]), interpolation=cv2.INTER_AREA)


picture = cv2.imread(sys.argv[1])
around = cv2.medianBlur(picture, 5).astype(np.float32)
light = picture.astype(np.float32)
light = np.where(light > around * 1.5 + 30, around, light) / 255  # the page draws bright stars itself

h, w = light.shape[:2]
stretch = 1 / np.maximum(np.cos(np.radians(90 - (np.arange(h) + 0.5) * 180 / h)), 1e-3)  # a map is stretched sideways toward the poles


def blur(image, wide, tall=0):
    """Blurs each row by its own number of pixels, and all columns by the same."""
    waves = np.fft.rfftfreq(w)[None, :, None]
    image = np.fft.irfft(np.fft.rfft(image, axis=1) * np.exp(-2 * (np.pi * wide[:, None, None] * waves) ** 2), n=w, axis=1).astype(np.float32)
    return cv2.GaussianBlur(image, (1, 0), sigmaX=1, sigmaY=tall).reshape(image.shape) if tall else image


light = blur(light, 0.5 * np.sqrt(stretch**2 - 1))  # or the grain of faint stars would show as streaks near the poles
# Away from the galaxy the grain is so faint that WebP turns it into worms, so smooth it there.
grain = np.clip((blur(light.mean(-1, keepdims=True), 9 * stretch, 9) - 0.035) / 0.06, 0, 1)
light = blur(light, 3 * stretch, 3) * (1 - grain) + light * grain

# Let the empty sky be black, and let the brightest clouds of stars level off instead of turning white.
level = light.mean(-1, keepdims=True)
light = 1 - np.exp(-3.5 * np.maximum(level + (light - level) * 1.2 - 0.021, 0))

whole = shrink(light, 4096)
save('sky', whole, 78)
save('sky-2k', shrink(whole, 2048), 78)

rows = int(WIDE * 2 * REACH / 360)
l = np.radians((0.5 - (np.arange(WIDE, dtype=np.float32) + 0.5) / WIDE) * 360)[None]
b = np.radians((0.5 - (np.arange(rows, dtype=np.float32) + 0.5) / rows) * 2 * REACH)[:, None]
x, y, z = (GALAXY[0][i] * np.cos(b) * np.cos(l) + GALAXY[1][i] * np.cos(b) * np.sin(l) + GALAXY[2][i] * np.sin(b) for i in range(3))
across = ((0.5 - np.arctan2(y, x) / (2 * np.pi)) % 1) * w - 0.5
down = (0.5 - np.arcsin(np.clip(z, -1, 1)) / np.pi) * h - 0.5
strip = cv2.remap(light, across.astype(np.float32), down.astype(np.float32), cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_WRAP)
save('galaxy', strip, 74)
save('galaxy-4k', shrink(strip, 4096), 74)
