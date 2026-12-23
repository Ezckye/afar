#!/usr/bin/env python3
"""Packs the edges of the plates of the Earth's crust. Run it once; the result is committed.

    python3 -I tools/make-plates.py <folder with PB2002_steps.json and PB2002_plates.json>

Both files are from https://github.com/fraxen/tectonicplates/tree/master/GeoJSON, a copy by Hugo Ahlenius of Nordpil of Peter Bird's model
of 2003 (https://doi.org/10.1029/2001GC000252), under the Open Data Commons Attribution License.

plates.json has
    plates  { code: [name, area in million square km] }
    edges   [the plate on the left, the one on the right, what they do, how fast in mm a year, [longitude, latitude, …] in hundredths]
What they do is 0 if they move apart there, 1 if they slide past each other, and 2 if they push together.
"""
import json, math, os, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', 'plates.json')
KIND = {'OSR': 0, 'CRB': 0, 'OTF': 1, 'CTF': 1, 'SUB': 2, 'OCB': 2, 'CCB': 2}
NAMES = {'NA': 'North American', 'SA': 'South American', 'AN': 'Antarctic', 'AF': 'African', 'EU': 'Eurasian', 'AU': 'Australian', 'SO': 'Somali',
         'IN': 'Indian', 'AR': 'Arabian', 'AT': 'Anatolian', 'BH': 'Bird’s Head', 'NI': 'Niuafo’ou'}  # so that they go with "Plate"
R = 6371
CLOSE = 9 / R  # corners that stand out by less than 9 km are dropped


def load(name):
    with open(os.path.join(sys.argv[1], name), encoding='utf-8') as f:
        return [(x['properties'], x['geometry']) for x in json.load(f)['features']]


def way(lon, lat):
    a, b = math.radians(lon), math.radians(lat)
    return math.cos(b) * math.cos(a), math.cos(b) * math.sin(a), math.sin(b)


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def cross(a, b):
    return a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]


def straighter(points):
    """Leave out the points that lie close to a straight line between the ones we keep."""
    if len(points) < 3:
        return points
    a, b = way(*points[0]), way(*points[-1])
    n = cross(a, b)
    size = math.sqrt(dot(n, n))
    off = [abs(dot(way(*p), n)) / size if size > 1e-9 else math.dist(way(*p), a) for p in points[1:-1]]
    most = max(off)
    if most < CLOSE:
        return [points[0], points[-1]]
    i = off.index(most) + 1
    return straighter(points[:i + 1])[:-1] + straighter(points[i:])


def area(ring):
    """Of a shape on the ground, in million square km. Its corners are close together, so that it hardly matters how they are joined.
    Shapes that cross longitude 180 are cut in two there, and the one around the South Pole runs along the bottom of the map."""
    return abs(sum(math.radians(c - a) * (math.sin(math.radians(b)) + math.sin(math.radians(d))) / 2 for (a, b), (c, d) in zip(ring, ring[1:]))) * R * R / 1e6


plates = {}
for about, shape in load('PB2002_plates.json'):
    parts = [shape['coordinates']] if shape['type'] == 'Polygon' else shape['coordinates']
    name, size = plates.get(about['Code'], (NAMES.get(about['Code'], about['PlateName']), 0))
    plates[about['Code']] = [name, size + sum(area(p[0]) - sum(map(area, p[1:])) for p in parts)]

edges, last = [], None
for s, _ in sorted(load('PB2002_steps.json'), key=lambda x: x[0]['SEQNUM']):
    kind, start, end = KIND[s['STEPCLASS']], (s['STARTLONG'], s['STARTLAT']), (s['FINALLONG'], s['FINALLAT'])
    key = s['PLATEBOUND'], kind
    if last and last['key'] == key and last['points'][-1] == start:
        last['points'].append(end)
    else:
        last = {'key': key, 'points': [start, end], 'long': 0, 'went': 0}
        edges.append(last)
    last['long'] += s['STEPLENGTH']
    last['went'] += s['STEPLENGTH'] * s['VELOCITYLE']

rows = []
for e in edges:
    points = straighter(e['points'])
    rows.append([e['key'][0][:2], e['key'][0][3:], e['key'][1], round(e['went'] / e['long']), [round(v * 100) for p in points for v in p]])
value = {'plates': {c: [n, round(a, 1 if a > 1 else 2)] for c, (n, a) in sorted(plates.items(), key=lambda p: -p[1][1])}, 'edges': rows}
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(value, f, ensure_ascii=False, separators=(',', ':'))
print(len(plates), 'plates,', len(rows), 'runs,', sum(len(r[4]) for r in rows) // 2, 'points,', os.path.getsize(OUT) // 1024, 'KB')
print(value['plates'], 'all of it:', round(sum(a for _, a in plates.values())), 'of 510')
