#!/usr/bin/env python3
"""Builds the parts of the site that do not change from day to day: stars, constellations, nebulae, cities, magnetic latitude,
and the pictures the planets wear. Run it once; the results are committed.

    pip install opencv-python numpy OpenEXR aacgmv2
    python3 tools/make-static.py <folder with the downloads below>

  d3-celestial/data      https://github.com/ofrohn/d3-celestial (BSD-3)
  places.json            Natural Earth, ne_10m_populated_places (public domain)
  sky/mw4k.exr           NASA SVS 4851, milkyway_2020_4k.exr (public domain, made from ESA Gaia data)
  sky/bm4k.jpg           NASA GIBS, BlueMarble_NextGeneration at 4096 x 2048 (public domain)
  sky/night4k.jpg        NASA GIBS, VIIRS_Black_Marble at 4096 x 2048 (public domain)
  sky/tex/Pluto.jpg      NASA 3D Resources (public domain)
  sss/*                  https://www.solarsystemscope.com/textures (CC BY 4.0), 2k maps and saturn_ring_alpha as ring.png
"""
import datetime, json, logging, os, struct, sys
import aacgmv2, cv2, numpy as np, OpenEXR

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

# --- Cities, largest first ------------------------------------------------------------------------------------------------
places = []
for f in json.load(open(source('places.json')))['features']:
    p = f['properties']
    if p['POP_MAX'] >= 50000 or p['ADM0CAP']:
        places.append([p['NAME'], p['ADM1NAME'] or '', p['ADM0NAME'], round(p['LATITUDE'], 3), round(p['LONGITUDE'], 3), p['TIMEZONE'] or '', p['POP_MAX']])
places.sort(key=lambda p: -p[6])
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


# The Milky Way, from measurements that span a range of a thousand to one. Squeeze that into what a screen can show.
channels = OpenEXR.File(source('sky/mw4k.exr')).channels()
light = (channels['RGB'].pixels if 'RGB' in channels else np.stack([channels[c].pixels for c in 'RGB'], -1)).astype(np.float32)[..., ::-1]
light = cv2.medianBlur(np.ascontiguousarray(light), 3)  # single stars are drawn separately
crisp, calm = (cv2.GaussianBlur(light, (0, 0), sigma) for sigma in (1.1, 3.2))
detail = np.clip((calm.mean(-1, keepdims=True) - 0.006) / 0.022, 0, 1)  # the faintest parts are mostly noise
light = calm + (crisp - calm) * detail
sky = np.arcsinh(np.maximum(light - 0.0048, 0) * 22) * 0.355
gray = sky.mean(-1, keepdims=True)
sky = (gray + (sky - gray) * 1.3) * 255
write('sky', sky, 82)
write('sky-2k', half(sky), 82)

earth, night = (cv2.imread(source('sky', f)) for f in ('bm4k.jpg', 'night4k.jpg'))
write('earth', earth)
write('earth-2k', half(earth))
write('night', night)
write('night-2k', half(night))
for name in ('mercury', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon'):
    write(name, cv2.imread(source('sss', f'2k_{name}.jpg')))
write('venus', cv2.imread(source('sss/2k_venus_atmosphere.jpg')))
write('pluto', cv2.resize(cv2.imread(source('sky/tex/Pluto.jpg')), (1024, 512), interpolation=cv2.INTER_AREA))
write('ring', cv2.resize(cv2.imread(source('sss/ring.png'), cv2.IMREAD_UNCHANGED), (1024, 4), interpolation=cv2.INTER_AREA), 92)
