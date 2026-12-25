#!/usr/bin/env python3
"""Builds the parts of the site that do not change from day to day: stars, constellations, nebulae, cities, magnetic latitude,
and the pictures of Earth. Run it once; the results are committed. The planets are in make-worlds.py and the Milky Way is in make-sky.py.

    pip install opencv-python numpy aacgmv2 timezonefinder
    python3 tools/make-static.py <folder with the downloads below>

  d3-celestial/data      https://github.com/ofrohn/d3-celestial (BSD-3)
  places.json            Natural Earth, ne_10m_populated_places (public domain)
  sky/bm4k.jpg           NASA GIBS, BlueMarble_NextGeneration at 4096 x 2048 (public domain)
  sky/night4k.jpg        NASA GIBS, VIIRS_Black_Marble at 4096 x 2048 (public domain)
"""
import datetime, json, logging, os, struct, sys
import aacgmv2, cv2, numpy as np
from timezonefinder import TimezoneFinder

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'site')
source = lambda *path: os.path.join(SRC, *path)
celestial = lambda name: json.load(open(source('d3-celestial/data', name)))


def save(name, value):
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'data', name), 'w').write(text)
    print(name, len(text) // 1024, 'KB')


# --- Stars: right ascension, declination, brightness and color, packed as 16-bit numbers, brightest first -----------------
FAINTEST = 7.5
stars = []
for f in celestial('stars.8.json')['features']:
    p, (ra, dec) = f['properties'], f['geometry']['coordinates']
    if p['mag'] <= FAINTEST:
        stars.append((p['mag'], ra % 360, dec, float(p['bv'] or 0.6), str(f['id'])))
stars.sort()
with open(os.path.join(OUT, 'data', 'stars.bin'), 'wb') as f:
    for mag, ra, dec, bv, _ in stars:
        f.write(struct.pack('<Hhhh', round(ra / 360 * 65535), round(dec / 90 * 32767), round(mag * 1000), round(bv * 1000)))
print('stars.bin', len(stars), 'stars')

names = celestial('starnames.json')
named = lambda star: names.get(star[4], {}).get('name')
save('starnames.json', [[i, named(s), names[s[4]].get('c', '')] for i, s in enumerate(stars) if named(s) and s[0] < 4.6])

# --- Constellations -------------------------------------------------------------------------------------------------------
lines = {f['id']: f['geometry']['coordinates'] for f in celestial('constellations.lines.json')['features']}
constellations = []
for f in celestial('constellations.json')['features']:
    p, (ra, dec) = f['properties'], f['geometry']['coordinates']
    path = [[round(c, 2) for ra1, dec1 in line for c in (ra1 % 360, dec1)] for line in lines.get(f['id'], [])]
    constellations.append(dict(id=f['id'], name=p['name'], en=p['en'], ra=round(ra % 360, 2), dec=round(dec, 2), rank=int(p.get('rank') or 3), lines=path))
save('constellations.json', constellations)

# --- Nebulae, clusters and galaxies people know by name ---------------------------------------------------------------------
KINDS = {
    'g': 'Galaxy', 's': 'Spiral galaxy', 's0': 'Lenticular galaxy', 'sd': 'Dwarf galaxy', 'e': 'Elliptical galaxy', 'i': 'Irregular galaxy',
    'gc': 'Globular cluster', 'oc': 'Open cluster', 'pn': 'Planetary nebula', 'snr': 'Supernova remnant', 'bn': 'Nebula', 'en': 'Emission nebula',
    'rn': 'Reflection nebula', 'dn': 'Dark nebula', 'sfr': 'Star-forming nebula', 'gg': 'Group of galaxies', 'pos': 'Place in the sky',
}
# Every position was compared with SIMBAD, the astronomers' reference database. These were more than their own width away from it.
MOVED = {
    'NGC5216': (203.0288, 62.7007), 'NGC6664': (279.1350, -8.1897), 'NGC6357': (261.1850, -34.2030),
    'NGC4565': (189.0867, 25.9874), 'NGC2146': (94.6571, 78.3570), 'NGC4559': (188.9902, 27.9600),
}
SAME_AS = {'Cr256': 'Mel111', 'C41': 'Mel25'}  # listed twice, under two catalogues


def arcminutes(text):
    try:
        return max(float(x) for x in str(text).replace('\u00d7', 'x').split('x') if x)
    except ValueError:
        return 10


objects, seen = [], set(SAME_AS)
def add(name, code, kind, place, size):
    key = code.replace(' ', '')
    if not name or key in seen:
        return
    seen.add(key)
    ra, dec = MOVED.get(key, place)
    objects.append([name, code, KINDS.get(kind, 'Object'), round(ra % 360, 4), round(dec, 4), arcminutes(size)])


for f in celestial('messier.json')['features']:
    p = f['properties']
    add(p['alt'] or p['name'], p['name'], p['type'], f['geometry']['coordinates'], p['dim'])
    seen.add(p['desig'].replace(' ', ''))
nicknames = celestial('dsonames.json')
for file in ('dsos.bright.json', 'dsos.14.json', 'dsos.20.json', 'lg.json'):
    for f in celestial(file)['features']:
        p, ident = f['properties'], str(f['id'])
        code = p.get('desig', ident)
        name = (nicknames.get(ident) or nicknames.get(code) or {}).get('name')
        add(name, code, p.get('type'), f['geometry']['coordinates'], p.get('dim', 10))
save('objects.json', objects)
print(len(objects), 'objects')

# --- Cities, largest first. Natural Earth has the wrong time zone for one in ten, so work it out from where they are. -------------
zones = TimezoneFinder()
# It also gives four villages the population of a city with the same name, far away, and has a town of Mauritania in Senegal.
MIXED_UP = {('Vila Velha', 'Amapi'), ('Crato', 'Amazonas'), ('Noginsk', 'Evenk'), ('Nakhodka', 'Yamal-Nenets'), ('Kaédi', 'Matam')}
# The biggest of the small towns, villages and stations in places where nothing bigger is as close as this, in km. How many people live there is
# often wrong for those, so that is left out.
REMOTE = 160


def on_ball(lat, lon):
    lat, lon = np.radians(lat), np.radians(lon)
    return np.array([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)])


places, small = [], []
for f in json.load(open(source('places.json')))['features']:
    p = {k.upper(): v for k, v in f['properties'].items()}
    names = [(p[k] or '').replace("'", '’').replace('`', '’') for k in ('NAME', 'ADM1NAME', 'ADM0NAME')]
    if (names[0], names[1]) in MIXED_UP:
        continue
    if names[0] == 'Kherson':
        names[1] = 'Kherson'  # not in Crimea
    if names[1] == 'Crimea':
        names[2] = 'Crimea'  # two countries claim it, and this map takes no side
    if names[2].startswith('Svalbard'):
        names[1:] = ['Svalbard', 'Norway']
    names[1] = '' if 'aggregation' in names[1] else names[1].replace('Moyotte', 'Mayotte')
    lat, lon = round(p['LATITUDE'], 3), round(p['LONGITUDE'], 3)
    row = [*names, max(lat, -89.99), lon, None, p['POP_MAX']]  # at the pole itself, every way is north
    (places if p['POP_MAX'] >= 50000 or p['ADM0CAP'] else small).append(row)
places.sort(key=lambda p: -p[6])
spots = [on_ball(p[3], p[4]) for p in places]
for row in sorted(small, key=lambda p: -p[6]):
    at = on_ball(row[3], row[4])
    if row[6] >= 100 and np.max(np.array(spots) @ at) < np.cos(REMOTE / 6371):
        spots.append(at)
        places.append([*row[:6], 0])
for p in places:
    p[5] = zones.timezone_at(lng=p[4], lat=p[3])
save('places.json', places)

# --- Magnetic latitude, every 5 by 10 degrees. Auroras follow it. ------------------------------------------------------------
logging.getLogger('aacgmv2_logger').setLevel(logging.CRITICAL)  # it has no answer near the magnetic equator, which is fine
WHEN = datetime.datetime(2027, 1, 1)
def magnetic(lat, lon):
    value = aacgmv2.get_aacgm_coord(max(-89.9, min(89.9, lat)), lon, 110, WHEN)[0]
    return round(float(value), 1) if value == value else 0
save('magnetic.json', [[magnetic(lat, lon) for lon in range(-180, 181, 10)] for lat in range(-90, 91, 5)])

# --- Pictures -------------------------------------------------------------------------------------------------------------
def write(name, image, quality=84):
    path = os.path.join(OUT, 'art', name + '.webp')
    cv2.imwrite(path, np.clip(image, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, quality])
    print(name, image.shape[1], 'x', image.shape[0], os.path.getsize(path) // 1024, 'KB')


def half(image):
    return cv2.resize(image, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)


earth, night = (cv2.imread(source('sky', f)) for f in ('bm4k.jpg', 'night4k.jpg'))
write('earth', earth)
write('earth-2k', half(earth))
write('night', night)
write('night-2k', half(night))
