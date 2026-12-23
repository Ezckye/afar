#!/usr/bin/env python3
"""Collects the names of craters, mountains, seas and valleys on other worlds. Run it once; the results are committed.

    python3 -I tools/make-names.py <CelestiaContent/data>

They come from Celestia's *_locs.ssc files (https://github.com/CelestiaProject/CelestiaContent, GPL-2.0-or-later), which follow the
official list of the International Astronomical Union (https://planetarynames.wr.usgs.gov).

names.json has a list for each world, biggest first: [name, kind, latitude, longitude, width in km]. The kinds are the union's
codes, such as AA for a crater, and about/landmarks.js explains them. letters.json has the Moon's lesser craters, such as Tycho A.
"""
import json, os, re, sys

FILES = ['moon', 'mars', 'marsmoons', 'merc', 'dwarfplanets', 'jupitermoons', 'saturnmoons', 'uranusmoons', 'neptunemoons']
WORLDS = ('Moon Mars Phobos Deimos Mercury Pluto Charon Io Europa Ganymede Callisto Mimas Enceladus Tethys Dione Rhea Titan Iapetus '
          'Miranda Ariel Umbriel Titania Oberon Triton').split()
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
# Celestia counts from the other pole on moons that turn backwards. By agreement north is the pole on Earth's side of the solar system.
FLIPPED = 'uranusmoons', 'neptunemoons'
PLACE = re.compile(r'^\s*(?:Replace\s+|Modify\s+)?Location\s+"([^"]+)"\s+"([^"]+)"\s*\{(.*?)\}', re.S | re.M)


def number(what, text, default=None):
    found = re.search(what + r'\s*[\[<]?\s*([-\d.]+)(?:\s+([-\d.]+))?', text)
    return (float(found[1]), found[2] and float(found[2])) if found else (default, None)


names, letters = {w: [] for w in WORLDS}, []
for file in FILES:
    text = open(os.path.join(sys.argv[1], file + '_locs.ssc'), encoding='utf-8').read()
    for name, path, about in PLACE.findall(text):
        world, kind = path.split('/')[-1], re.search(r'Type\s+"(\w+)"', about)[1]
        lon, lat = number('LongLat', about)
        if file in FLIPPED:
            lon, lat = -lon, -lat
        wide = number('Size', about, 0)[0]
        if world not in names or abs(lat) > 90:
            continue
        if name.isupper() and len(name) > 3:
            name = name.title()  # Celestia writes the names of the biggest places in capitals
        name = name.replace("'", '’')
        row = [name, kind, round(lat, 2), round(((lon + 180) % 360) - 180, 2), round(wide, 1 if wide < 10 else None)]
        if kind == 'SF':
            if wide >= 5:
                letters.append([row[0], *row[2:]])
        elif kind != 'LF' and (kind != 'AL' or name == 'Reiner Gamma' or world not in ('Mars', 'Mercury')):  # rocks around Apollo, and marks seen from Earth
            names[world].append(row)

for rows in [*names.values(), letters]:
    rows.sort(key=lambda r: (-r[-1], r[0]))
for file, value in (('names', {w.lower(): rows for w, rows in names.items()}), ('letters', letters)):
    path = os.path.join(OUT, file + '.json')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']'))
    print(file, os.path.getsize(path) // 1024, 'KB', {w: len(r) for w, r in names.items()} if file == 'names' else len(letters))
