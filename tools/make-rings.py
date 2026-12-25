"""How thick Saturn's rings are from the inside out, read from the map that Afar draws them with (site/art/ring.webp). Prints the list THICK for
site/js/rings.js, which the light of rings around the Earth is worked out from. Only needed again if that map changes.

    python3 tools/make-rings.py

The map has no scale. Its edges give it one: four of them are known to a few km, and all four fit one straight line to within 7 km."""

from pathlib import Path

import numpy as np
from PIL import Image

SATURN = 60268  # km, where the rings are counted from
EDGES = [(1010, 87476), (2746, 117570), (3670, 133585), (3853, 136770)]  # dots of the map, km: Maxwell Gap, B ring, Encke Gap, A ring
STEP, FROM, TO = 0.005, 1.235, 2.275  # in radii of the planet

alpha = np.asarray(Image.open(Path(__file__).parent.parent / 'site/art/ring.webp').convert('RGBA'))[1, :, 3] / 255
grow, start = np.polyfit([x for x, _ in EDGES], [km / SATURN for _, km in EDGES], 1)
print(f'// the map goes from {start:.4f} to {start + grow * len(alpha):.4f} radii, off by {max(abs((start + grow * x) * SATURN - km) for x, km in EDGES):.0f} km at most')
far = start + grow * (np.arange(len(alpha)) + 0.5)
out = []
for r in np.arange(FROM, TO - STEP / 2, STEP):
    hidden = alpha[(far >= r) & (far < r + STEP)].mean()  # how much of what is behind it that piece hides, going by the map
    out.append(round(-np.log(1 - min(hidden, 0.992)) * 100))
print(' '.join(map(str, out)), len(out))
