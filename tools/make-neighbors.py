#!/usr/bin/env python3
"""The faint stars around the Sun, for flying among the stars. Three out of four of our neighbors are too dim to see from Earth, so they are
not in stars.bin. Also how every star moves. Run it after make-facts.py. The results are committed.

    python3 tools/make-neighbors.py <folder with the downloads below>

  hygdata_v41.csv        https://github.com/astronexus/HYG-Database (CC BY-SA 4.0): places, distances, brightness, types and movements
  systems.xml.gz         https://github.com/OpenExoplanetCatalogue/oec_gzip (MIT): newer distances, and stars found since
  d3-celestial/data      https://github.com/ofrohn/d3-celestial (BSD-3): which star is which in stars.bin

It also reads site/data/exoplanets.json, from NASA's Exoplanet Archive. See tools/sources/exoplanets.mjs.
"""
import csv, gzip, json, math, os, re, struct, sys
import xml.etree.ElementTree as ET

SRC, DATA = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'site', 'data')
source = lambda *path: os.path.join(SRC, *path)
LY, FAR = 3.26156, 20  # light-years in a parsec, and how many parsecs from home we look
rows = list(csv.DictReader(open(source('hygdata_v41.csv'))))

# The same stars in the same order as in stars.bin.
listed = []
for f in json.load(open(source('d3-celestial/data/stars.8.json')))['features']:
    p, (ra, dec) = f['properties'], f['geometry']['coordinates']
    if p['mag'] <= 7.5:
        listed.append((p['mag'], ra % 360, dec, float(p['bv'] or 0.6), str(f['id'])))
listed.sort()
assert len(listed) * 8 == os.path.getsize(os.path.join(DATA, 'stars.bin'))
bright = {hip for *_, hip in listed}

# --- What each is called ---------------------------------------------------------------------------------------------------
NAMES = {
    'Gl 244B': 'Sirius B', 'Gl 280B': 'Procyon B', 'Gl 166B': 'Keid B', 'Gl 166C': 'Keid C', 'Gl 65A': 'Luyten 726-8 A', 'Gl 65B': 'UV Ceti', 'Gl 866A': 'EZ Aquarii',
    'GJ 1111': 'DX Cancri', 'Gl 54.1': 'YZ Ceti', 'Gl 15A': 'Groombridge 34', 'Gl 15B': 'Groombridge 34 B', 'Gl 860A': 'Kruger 60', 'Gl 860B': 'Kruger 60 B', 'Gl 234B': 'Ross 614 B',
    'Gl 388': 'AD Leonis', 'Gl 873': 'EV Lacertae', 'Gl 473A': 'Wolf 424', 'Gl 473B': 'Wolf 424 B', 'Gl 83.1': 'TZ Arietis', 'Gl 752B': 'VB 10', 'Gl 644C': 'VB 8',
    'Gl 803': 'AU Microscopii', 'Gl 412B': 'WX Ursae Majoris', 'Gl 820B': '61 Cygni B', 'Gl 285': 'YZ Canis Minoris', 'GJ 3618': 'LHS 288', 'GJ 3622': 'LHS 292', 'GJ 3053': 'LHS 1140',
    'GJ 3323': 'LHS 1723', 'GJ 1214': 'Orkaria', 'Gl 279': None,
}
PLAIN = str.maketrans({"'": '’'})


def name_of(r):
    if NAMES.get(r['gl']):
        return NAMES[r['gl']]
    if r['proper']:
        return r['proper'].translate(PLAIN)
    book, number = r['gl'].split(' ', 1)
    return {'Gl': 'Gliese ', 'GJ': 'GJ '}[book] + re.sub(r'(?<=[\d.])([A-D])\b', r' \1', number.strip())


# --- What kind each is -----------------------------------------------------------------------------------------------------
CLASSES = 'OBAFGKMCSWDLTY'  # as in make-facts.py, and then the brown dwarfs
# How bright small stars are from 33 light-years, and their color (B-V), from Pecaut and Mamajek: [class, brightness, color]
SMALL = [(50, 5.9, 0.82), (55, 7.3, 1.13), (57, 8.15, 1.34), (60, 8.8, 1.42), (61, 9.6, 1.47), (62, 10.2, 1.49), (63, 11.2, 1.53), (64, 12.7, 1.64), (65, 14.6, 1.83), (66, 16.5, 2.0), (67, 17.9, 2.1), (68, 18.8, 2.2), (69, 19.5, 2.2)]


def by_light(absolute):
    """The class and color of an ordinary small star, by how much light it gives."""
    if absolute <= SMALL[0][1]:
        return SMALL[0][0], SMALL[0][2]
    for (k0, m0, c0), (k1, m1, c1) in zip(SMALL, SMALL[1:]):
        if absolute <= m1:
            t = (absolute - m0) / (m1 - m0)
            return round(k0 + (k1 - k0) * t), c0 + (c1 - c0) * t
    return SMALL[-1][0], SMALL[-1][2]


def kind_of(r, absolute):
    text, color = r['spect'].strip(), float(r['ci']) if r['ci'] else None
    m = re.match(r'(?:sd|d)?([OBAFGKMD])[ABCOQZ]?(\d)?', text)
    # Too faint for its color: a burned-out star.
    if (m and m[1] == 'D') or (absolute > 10 and color is not None and color < 0.9) or (m and m[1] in 'OBAF' and absolute > 8):
        return 100 + int((m and m[1] == 'D' and m[2]) or 5), 0, color if color is not None else 0.3
    usual, shade = by_light(absolute)
    kind = CLASSES.index(m[1]) * 10 + int(m[2]) if m and m[2] and m[1] in 'KM' else usual
    if abs(kind - usual) > 4:
        kind = usual  # a type from an old catalogue that can't be right
    return kind, 5, shade if color is None or abs(color - shade) > 0.4 else color


# --- Newer distances, and stars the old catalogues miss --------------------------------------------------------------------
def degrees(text, hours):
    a, b, c = (float(x) for x in text.replace('+', '').split())
    return (-1 if text.strip().startswith('-') else 1) * (abs(a) + b / 60 + c / 3600) * (15 if hours else 1)


def apart(a, b, c, d):
    a, b, c, d = (math.radians(x) for x in (a, b, c, d))
    return math.degrees(math.acos(max(-1, min(1, math.sin(b) * math.sin(d) + math.cos(b) * math.cos(d) * math.cos(a - c)))))


near = [r for r in rows if 0 < float(r['dist'] or 0) <= FAR * 1.25 and r['gl'] and r['hip'] not in bright and float(r['mag']) > 6]
better = {}
for s in ET.parse(gzip.open(source('systems.xml.gz'))).getroot():
    if not (s.findtext('distance') and s.findtext('rightascension')) or float(s.findtext('distance')) > FAR * 1.25:
        continue
    ra, dec = degrees(s.findtext('rightascension'), True), degrees(s.findtext('declination'), False)
    for r in near:
        if abs(float(r['dec']) - dec) < 0.1 and apart(ra, dec, float(r['ra']) * 15, float(r['dec'])) < 0.05:
            now, then = float(s.findtext('distance')), float(r['dist'])
            if not r['hip'] or abs(now / then - 1) > 0.06:  # Hipparcos measured the others well enough
                better[r['id']] = now
# The catalogue's distance to our two nearest neighbors comes from before the Gaia telescope measured them.
better.update({r['id']: {'70890': 1.30197, '87937': 1.8282}[r['hip']] for r in near if r['hip'] in ('70890', '87937')})
near = [r for r in near if better.get(r['id'], float(r['dist'])) <= FAR]
# For stars with planets, NASA's archive has what the Gaia telescope measured. Of these three it has the distance plainly wrong.
WRONG = ('GJ 411', 'GJ 273', 'Gl 725 B')
for code, ra, dec, ly, *_, bright_, _, _, _ in json.load(open(os.path.join(DATA, 'exoplanets.json')))['stars']:
    if code in WRONG or not ly or ly > FAR * 1.25 * LY or not bright_:
        continue
    there = [r for r in near if abs(float(r['dec']) - dec) < 0.1 and apart(ra, dec, float(r['ra']) * 15, float(r['dec'])) < 0.06 and abs(float(r['mag']) - bright_) < 1.3]
    for r in sorted(there, key=lambda r: abs(float(r['mag']) - bright_))[:1]:
        # Two that belong together have to stay together.
        alone = not any(o is not r and abs(float(o['dec']) - dec) < 0.1 and apart(ra, dec, float(o['ra']) * 15, float(o['dec'])) < 0.1 and abs(float(o['dist'] or 0) / float(r['dist']) - 1) < 0.1 for o in rows)
        if alone and abs(ly / LY / better.get(r['id'], float(r['dist'])) - 1) > 0.02:
            better[r['id']] = ly / LY
# Found since the catalogue was made, or missing from it. Name, right ascension, declination, parsecs, brightness, type, and how it moves:
# across the sky in thousandths of an arcsecond a year, and away from us in km a second. From the measurements that Wikipedia's page about
# each of them cites, mostly Gaia's. Nobody has ever seen WISE 0855-0714 in visible light: 25 is its brightness in the infrared.
SINCE = [
    ('Luhman 16', 162.328, -53.319, 1.996, 16.2, 'L7', -2769, 358, 23.1),
    ('WISE 0855-0714', 133.795, -7.245, 2.272, 25, 'Y4', -8126, 673, -46.8),
    ('Teegarden’s Star', 43.254, 16.881, 3.832, 15.13, 'M7', 3429, -3806, 68.3),
    ('SCR 1845-6357', 281.272, -63.963, 4.005, 17.4, 'M8', 2583, 589, 0),
    ('DENIS 1048-3956', 162.061, -39.935, 4.045, 17.53, 'M8', -1179, -988, -11),
    ('L 98-59', 124.532, -68.313, 10.608, 11.69, 'M3', 95, -340, -6.1),
    ('TRAPPIST-1', 346.622, -5.041, 12.47, 18.8, 'M8', 931, -479, -53),
    ('LHS 3844', 340.492, -69.169, 14.878, 15.26, 'M5', 334, -727, -9.9),
    ('Scholz’s Star', 110.014, -8.781, 6.8, 18.3, 'M9', -40, -115, 82.4),
]


LY_A_YEAR = 4.74047  # km a second, for one thousandth of an arcsecond a year from a thousand parsecs away


def motion(ra, dec, parsecs, across, up, away):
    """km a second along the three axes that the site uses: toward right ascension 0, 90 degrees, and north."""
    a, d = math.radians(ra), math.radians(dec)
    e, n = (x / 1000 * parsecs * LY_A_YEAR for x in (across, up))
    out = (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))
    east, north = (-math.sin(a), math.cos(a), 0), (-math.sin(d) * math.cos(a), -math.sin(d) * math.sin(a), math.cos(d))
    return [away * out[i] + e * east[i] + n * north[i] for i in range(3)]


found, moves = [], {}
for r in near:
    parsecs = better.get(r['id'], float(r['dist']))
    absolute = float(r['mag']) - 5 * math.log10(parsecs / 10)
    kind, size, color = kind_of(r, absolute)
    name, ra, dec = name_of(r), float(r['ra']) * 15, float(r['dec'])
    found.append([name, round(ra, 3), round(dec, 3), round(parsecs * LY, 3), round(float(r['mag']), 2), round(color, 2), kind, size])
    moves[name] = motion(ra, dec, parsecs, float(r['pmra'] or 0), float(r['pmdec'] or 0), 0 if r['gl'] == 'GJ 2005' else float(r['rv'] or 0))  # an old, wild guess
for name, ra, dec, parsecs, mag, kind, *way in SINCE:
    found.append([name, ra, dec, round(parsecs * LY, 3), mag, 2.2, CLASSES.index(kind[0]) * 10 + int(kind[1]), 5])
    moves[name] = motion(ra, dec, parsecs, *way)
found.sort(key=lambda s: s[4])
assert len({s[0] for s in found}) == len(found), 'two of the same name'
text = json.dumps(found, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(DATA, 'neighbors.json'), 'w').write(text)
print(len(found), 'faint neighbors,', len(text) // 1024, 'KB,', len(better), 'with a newer distance')
print('nearest', [(s[0], s[3]) for s in sorted(found, key=lambda s: s[3])[:44]])

# --- How they move: three numbers a star, in fiftieths of a km a second, for stars.bin and then for these ------------------
hyg = {}
for r in rows:
    if r['hip'] and (r['hip'] not in hyg or float(r['mag']) < float(hyg[r['hip']]['mag'])):
        hyg[r['hip']] = r
every = []  # where it is, how far, how bright, how it moves
for _, ra, dec, mag, hip in listed:
    r = hyg.get(hip)
    far = float(r['dist'] or 0) if r else 0
    way = motion(ra, dec, far, float(r['pmra'] or 0), float(r['pmdec'] or 0), float(r['rv'] or 0)) if 0 < far < 1e5 else [0, 0, 0]
    every.append([ra, dec, far, mag, way])
every += [[ra, dec, ly / LY, mag, moves[name]] for name, ra, dec, ly, mag, *_ in found]
# The nearest three belong together, and all go the way that Kervella and others (2017) measured for the two large ones as a pair.
together = motion(219.9, -60.835, 1 / 0.74717, -3619.9, 693.8, -22.332)
for s in [every[i] for i, l in enumerate(listed) if l[4] in ('71683', '71681')] + [every[len(listed) + i] for i, f in enumerate(found) if f[0] == 'Proxima Centauri']:
    s[4] = together
# Stars that circle each other look as if they were going different ways. Over thousands of years the whole system goes one way: that of
# all of them together, where the heavier count for more. The brighter ones are the heavier ones.
order, group = sorted((i for i, s in enumerate(every) if 0 < s[2] < 31), key=lambda i: every[i][1]), {}
for at, i in enumerate(order):
    for j in order[at + 1:]:
        a, b = every[i], every[j]
        if b[1] - a[1] > 0.2:
            break
        if abs(a[2] / b[2] - 1) < 0.05 and apart(a[0], a[1], b[0], b[1]) < 0.2 and math.dist(a[4], b[4]) < 40:
            both = group.setdefault(i, {i}) | group.setdefault(j, {j})
            for k in both:
                group[k] = both
for members in {tuple(sorted(g)) for g in group.values()}:
    moving = [i for i in members if any(every[i][4])]
    weight = [10 ** (-0.1 * every[i][3]) for i in moving]
    if moving:
        one = [sum(w * every[i][4][k] for i, w in zip(moving, weight)) / sum(weight) for k in range(3)]
        for i in members:
            every[i][4] = one
short = lambda x: max(-32767, min(32767, round(x * 50)))
out = b''.join(struct.pack('<3h', *map(short, s[4])) for s in every)
open(os.path.join(DATA, 'starmoves.bin'), 'wb').write(out)
print('starmoves.bin', len(out) // 1024, 'KB,', sum(not any(s[4]) for s in every), 'without a movement,', len(group), 'in pairs or more')
