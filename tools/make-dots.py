#!/usr/bin/env python3
"""Makes site/art/worlds-small.webp from the maps that make-worlds.py made: the planets and the Moon, one under the other, each only 256
dots around. From far away a planet is a dozen pixels wide, and needs no map of half a megabyte. site/js/scene/studio.js cuts it up again.

    pip install pillow
    python3 -I tools/make-dots.py
"""
import os
from PIL import Image

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'art')
WORLDS = ['mercury', 'venus', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto']  # the same as SMALLER in studio.js
WIDE, HIGH = 256, 128

sheet = Image.new('RGB', (WIDE, HIGH * len(WORLDS)))
for i, name in enumerate(WORLDS):
    with Image.open(os.path.join(ART, f'{name}.webp')) as map_:
        sheet.paste(map_.convert('RGB').resize((WIDE, HIGH), Image.Resampling.BOX), (0, i * HIGH))
path = os.path.join(ART, 'worlds-small.webp')
sheet.save(path, quality=84, method=6)
print(f'{sheet.width} x {sheet.height}, {os.path.getsize(path) / 1000:.0f} KB')
