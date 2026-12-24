#!/usr/bin/env python3
"""Adds what is known about each star and each nebula, cluster and galaxy: how far, how bright, what kind.
Run it after make-static.py. The results are committed.

    python3 tools/make-facts.py <folder with the downloads below>

  d3-celestial/data      https://github.com/ofrohn/d3-celestial (BSD-3)
  hygdata_v41.csv        https://github.com/astronexus/HYG-Database (CC BY-SA 4.0): distances and spectral types of stars
  systems.xml.gz         https://github.com/OpenExoplanetCatalogue/oec_gzip (MIT): planets of other stars
  openngc/*.csv          https://github.com/mattiaverga/OpenNGC (CC BY-SA 4.0): brightness, size and shape of galaxies and clusters
  celestia/*.dsc         https://github.com/CelestiaProject/CelestiaContent, data: distances of galaxies and clusters
                         (galaxies and globulars GPL-2.0-or-later, openclusters CC BY 4.0)
"""
import csv, gzip, json, math, os, re, struct, sys
import xml.etree.ElementTree as ET

SRC, DATA = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'site', 'data')
source = lambda *path: os.path.join(SRC, *path)
load = lambda name: json.load(open(os.path.join(DATA, name)))
LIGHT_YEARS = 3.26156  # in a parsec


def save(name, value):
    text = json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(DATA, name), 'w').write(text)
    print(name, len(value), 'entries,', len(text) // 1024, 'KB')


# --- Stars, in the order of stars.bin -------------------------------------------------------------------------------------
FAINTEST = 7.5
celestial = lambda name: json.load(open(source('d3-celestial/data', name)))
stars = []
for f in celestial('stars.8.json')['features']:
    p, (ra, dec) = f['properties'], f['geometry']['coordinates']
    if p['mag'] <= FAINTEST:
        stars.append((p['mag'], ra % 360, dec, float(p['bv'] or 0.6), str(f['id'])))
stars.sort()
assert len(stars) * 8 == os.path.getsize(os.path.join(DATA, 'stars.bin'))

hyg = {}
for r in csv.DictReader(open(source('hygdata_v41.csv'))):
    if r['hip'] and (r['hip'] not in hyg or float(r['mag']) < float(hyg[r['hip']]['mag'])):
        hyg[r['hip']] = r

CLASSES = 'OBAFGKMCSWD'  # hot to cool, then carbon stars, their cousins, Wolf-Rayet stars and white dwarfs
SIZES = {'Ia': 1, 'Ib': 1, 'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5}  # supergiant, bright giant, giant, subgiant, dwarf
PULSES = 6  # a giant that swells and shrinks over months. The e in its type stands for the glow of the shock waves.
# How bright an ordinary star of each class is, seen from 33 light-years: at the start of the class, one line per class.
ORDINARY = dict(zip('OBAFGKM', (-5.7, -4.0, 0.6, 2.7, 4.4, 5.9, 8.8))) | {'end': 16}


def spectral(text, absolute):
    """'K1.5III' to a class and tenth in one number, and a size. What the type leaves out is judged from the true brightness."""
    m = re.match(r'(?:sd|d|g|c|k|h)?([OBAFGKMCSWDNR])[NCRA]?(\d)?', text)
    if not m:
        return 255, 0
    letter = {'N': 'C', 'R': 'C'}.get(m[1], m[1])
    tenth = int(m[2] or 5)
    size = next((SIZES[s] for s in re.findall(r'I[ab]|I{1,3}(?!V)|IV|V', text[m.end():])), 0)
    if letter in 'MSC' and re.match(r'[^+/]*\de', text):
        return CLASSES.index(letter) * 10 + tenth, PULSES
    if not size and absolute is not None and letter in ORDINARY:
        order = 'OBAFGKM'
        after = order[order.index(letter) + 1] if letter != 'M' else 'end'
        usual = ORDINARY[letter] + (ORDINARY[after] - ORDINARY[letter]) * tenth / 10
        size = 1 if absolute < -4.8 else 3 if absolute < usual - 1.8 else 5
    return CLASSES.index(letter) * 10 + tenth, size


# The colors (B-V) at the start of each class.
SHADE = dict(zip('OBAFGKM', (-0.33, -0.3, 0.0, 0.3, 0.58, 0.9, 1.5))) | {'end': 1.75}
# Pairs whose type in the catalogue is the fainter star's, or a mixture of both.
PAIRS = {
    'Capella': 'G8III', 'Almach': 'K3II', 'Izar': 'K0II', 'Dabih': 'K0II', 'Mebsuta': 'G8Ib', 'Sadalbari': 'G8III', 'Dubhe': 'K0III',
}


def by_color(kind, color, parsecs):
    """The class a star's color speaks for, where its type in the catalogue can't be right. Mostly those are pairs, seen as one.
    Dust only makes stars redder, and only over a long way, so a star that is far bluer than its type, or close and far redder, is one of them."""
    letter = CLASSES[kind // 10] if kind < 255 else ''
    if letter not in [*'AFGKM'] or color is None:
        return kind
    order = [*'OBAFGKM', 'end']
    shade = lambda n: SHADE[order[n // 10]] + (SHADE[order[n // 10 + 1]] - SHADE[order[n // 10]]) * (n % 10) / 10
    bluer = color < (1.15 if letter == 'M' else shade(kind) - 0.45)
    redder = letter in 'AFG' and parsecs < 150 and color > shade(kind) + 0.45
    return min(range(70), key=lambda n: abs(shade(n) - color)) if bluer or redder else kind


planets = {}
for system in ET.parse(gzip.open(source('systems.xml.gz'))).getroot():
    for star in system.iter('star'):
        known = [p for p in star.findall('planet') if p.findtext('list') == 'Confirmed planets']
        for name in star.findall('name'):
            m = re.match(r'HIP (\d+)$', name.text or '')
            if m and known:
                planets[m[1]] = len(known)

# Names that the catalogues hand to a neighbor as well. Here they stay with the star the International Astronomical Union gave them to.
NOT_HERE = {
    ('ζ', 'Cen'), ('ζ', 'Per'), ('κ', 'Cyg'), ('η', 'Aql'), ('c', 'Per'), ('ν', 'Cep'), ('κ1', 'Pup'), ('τ1', 'Hya'), ('c', 'Sgr'), ('b1', 'Sgr'),
    ('υ4', 'Eri'), ('υ1', 'Eri'), ('τ4', 'Eri'), ('ι', 'Gem'), ('1', 'Gem'), ('ζ2', 'Sco'),
}
LETTERS = {'undefined3': 'υ3'}  # a slip in d3-celestial
names, designations, facts, hosts = load('starnames.json'), [], bytearray(), []
catalog = celestial('starnames.json')
named = {row[0] for row in names if row[2] is not None and len(row) == 3 and stars[row[0]][0] < 4.6}
names = [[i, name.replace("'", '’'), con] for i, name, con in names if i in named]
far, recolored, dropped = 0, [], []
for i, (mag, ra, dec, bv, hip) in enumerate(stars):
    r, c = hyg.get(hip), catalog.get(hip, {})
    parsecs = float(r['dist']) if r and float(r['dist'] or 0) > 0 else 1e9
    known = parsecs < 1e5
    absolute = mag - 5 * math.log10(parsecs / 10) if known else None
    kind, size = spectral(PAIRS.get(r['proper'], r['spect']), absolute) if r else (255, 0)
    sure = not r or r['proper'] in PAIRS or size == PULSES
    judged = by_color(kind, None if sure or not r['ci'] else float(r['ci']), parsecs)
    if judged != kind:
        recolored.append(f"{r['proper'] or hip} {r['spect']}→{CLASSES[judged // 10]}{judged % 10}")
        kind = judged
    # The distance on a scale of powers of two, so that near and far are equally exact. 0 means nobody knows.
    facts += struct.pack('<HBB', round(4000 * math.log2(parsecs * LIGHT_YEARS)) if known else 0, kind, size) + int(hip).to_bytes(4, 'little')
    far += known
    letter = c.get('bayer') or c.get('flam')
    letter = LETTERS.get(letter, letter)
    if (letter, c.get('c')) in NOT_HERE:
        dropped += [row for row in names if row[0] == i]
        names = [row for row in names if row[0] != i]
        named.add(i)
    if letter:
        designations.append([i, letter, c['c']])
    if hip in planets:
        hosts.append([i, planets[hip]])
    if i not in named and r and r['proper'] and mag >= 4.6:
        names.append([i, r['proper'].replace("'", '’'), r['con']])
open(os.path.join(DATA, 'starfacts.bin'), 'wb').write(facts)
print('Names dropped:', dropped)
print('Judged by color:', len(recolored), recolored[:60])
print('starfacts.bin', len(facts) // 1024, 'KB,', far, 'of', len(stars), 'with a distance')
save('starnames.json', sorted(names))
save('stardetails.json', dict(names=designations, planets=hosts))
print(len(designations), 'designations,', len(hosts), 'stars with planets,', len(names), 'names')

# --- Constellations: what their stars are called after, and plain English for their names ------------------------------------
ENGLISH = {
    'UMa': 'Great Bear', 'UMi': 'Little Bear', 'Aqr': 'Water Bearer', 'Cap': 'Sea Goat', 'Oph': 'Serpent Bearer', 'Eri': 'River',
    'Hyi': 'Water Snake', 'Nor': 'Carpenter’s Square', 'Men': 'Table Mountain', 'Cir': 'Drawing Compass', 'Pyx': 'Ship’s Compass',
    'Pic': 'Painter’s Easel', 'Cae': 'Chisel', 'Pup': 'Ship’s Stern', 'Car': 'Ship’s Keel', 'Vel': 'Ship’s Sails', 'Dor': 'Dolphinfish',
    'Ret': 'Crosshairs', 'Scl': 'Sculptor’s Studio', 'Com': 'Berenice’s Hair', 'Aql': 'Eagle', 'Lac': 'Lizard', 'Cet': 'Sea Monster',
    'Cru': 'Southern Cross', 'Equ': 'Little Horse', 'Lib': 'Scales', 'Hya': 'Water Serpent', 'Cha': 'Chameleon',
}
LATIN = {'CrA': 'Corona Australis'}
OF = {'Cru': 'Crucis', 'CrA': 'Coronae Australis'}
genitive = {f['id']: f['properties']['gen'] for f in celestial('constellations.json')['features']}
constellations = load('constellations.json')
for c in constellations:
    c['en'] = ENGLISH.get(c['id'], c['en']).replace('\u2005', ' ')
    c['name'] = LATIN.get(c['id'], c['name'])
    c['of'] = OF.get(c['id'], genitive[c['id']])
save('constellations.json', constellations)

# --- Nebulae, clusters and galaxies ------------------------------------------------------------------------------------------
# Listed twice under two numbers.
TWICE = {
    'Cr 39', 'h Per', 'χ Per', '47 Tuc', 'ω Cen', 'NGC 292', 'NGC 651', 'NGC 2238', 'NGC 2246', 'η Car',
    # These two only have a name because of a slip: the Cocoon Galaxy is NGC 4490 (https://cdsannotations.u-strasbg.fr/annotations/6684), and the Spindle NGC 3115.
    'NGC 4990', 'NGC 2686',
}
RENAMED = {
    'M31': 'Andromeda Galaxy', 'M44': 'Beehive Cluster', 'M7': 'Ptolemy’s Cluster', 'M24': 'Sagittarius Star Cloud', 'M40': 'Winnecke 4', 'M73': 'M73', 'M81': 'Bode’s Galaxy',
    'NGC 104': '47 Tucanae', 'NGC 5139': 'Omega Centauri', 'NGC 869': 'Double Cluster (h Persei)', 'NGC 884': 'Double Cluster (χ Persei)',
    'NGC 2194': 'NGC 2194', 'NGC 2244': 'Rosette Cluster', 'NGC 3132': 'Southern Ring Nebula', 'NGC 6563': 'NGC 6563', 'NGC 3372': 'Carina Nebula',
    'Cr 233': 'Carina Cluster', 'NGC 3324': 'Cosmic Cliffs', 'NGC 6530': 'Lagoon Cluster', 'NGC 6960': 'Western Veil Nebula',
    'NGC 6992': 'Eastern Veil Nebula', 'NGC 6979': 'Pickering’s Triangle', 'NGC 6537': 'Red Spider Nebula', 'NGC 5195': 'Whirlpool’s Companion',
    'NGC 4666': 'Superwind Galaxy', 'NGC 1528': 'M&M Double Cluster', 'NGC 1545': 'M&M Double Cluster', 'NGC 1664': '4-H Cluster',
    'NGC 4325': 'NGC 4325 group', 'NGC 4898': 'NGC 4898', 'NGC 2362': 'Tau Canis Majoris Cluster', 'NGC 6231': 'False Comet Cluster',
    'IC 63': 'Ghost of Cassiopeia', 'IC 3568': 'Lemon Slice Nebula', 'IC 348': 'Omicron Persei Cloud', 'IC 1318': 'Gamma Cygni Nebula',
    'IC 4604': 'Rho Ophiuchi Nebula', 'UGC 5439': 'Palomar 3', 'UGC 9792': 'Palomar 5', 'Sh2 101': 'Tulip Nebula', 'Sh2 296': 'Seagull Nebula',
    'Sh2 264': 'Lambda Orionis Ring', 'Ced 211': 'R Aquarii Nebula', 'PGC 63287': 'Sagittarius Dwarf Irregular', 'B 144': 'Fish on the Platter',
    'B 59': 'Pipe Nebula (stem)', 'B 65': 'Pipe Nebula (stem)', 'B 66': 'Pipe Nebula (stem)', 'B 67': 'Pipe Nebula (stem)', 'B 78': 'Pipe Nebula (bowl)',
    'Mel 20': 'Alpha Persei Cluster', 'Mel 111': 'Coma Star Cluster', 'Cr 70': 'Orion’s Belt Cluster', 'Cr 69': 'Lambda Orionis Cluster',
    'NGC 5117': 'NGC 5117', 'NGC 2409': 'NGC 2409', 'ESO 600-11': 'Palomar 12', 'NGC 247': 'Needle’s Eye Galaxy', 'NGC 3189': 'NGC 3190',
    'IC 342': 'Hidden Galaxy', 'ACO 780': 'Hydra A Cluster',
}
KINDS = {
    'M40': 'Double star', 'M73': 'Four stars', 'M24': 'Star cloud', 'NGC 6334': 'Star-forming nebula', 'NGC 3324': 'Star-forming nebula',
    'NGC 2080': 'Star-forming nebula', 'LBN 953': 'Star-forming nebula', 'NGC 3372': 'Star-forming nebula', 'NGC 281': 'Star-forming nebula',
    'NGC 6357': 'Star-forming nebula', 'NGC 3576': 'Star-forming nebula', 'NGC 7000': 'Star-forming nebula', 'IC 5070': 'Star-forming nebula',
    'IC 5067': 'Star-forming nebula', 'IC 2944': 'Star-forming nebula', 'NGC 2467': 'Star-forming nebula', 'Sh2 275': 'Star-forming nebula',
    'IC 4604': 'Star-forming nebula', 'NGC 2736': 'Supernova remnant', 'PK 315+09.1': 'Planetary nebula', 'NGC 1432': 'Reflection nebula',
    'NGC 1977': 'Reflection nebula', 'NGC 1990': 'Reflection nebula', 'NGC 6729': 'Reflection nebula', 'NGC 1555': 'Reflection nebula',
    'NGC 1499': 'Emission nebula', 'NGC 7635': 'Emission nebula', 'NGC 2359': 'Emission nebula', 'IC 1318': 'Emission nebula', 'Sh2 276': 'Emission nebula',
    'NGC 6822': 'Dwarf galaxy', 'SMC': 'Dwarf galaxy', 'WLM': 'Dwarf galaxy', 'PGC 63287': 'Dwarf galaxy', 'PGC 6830': 'Dwarf galaxy',
    'IC 10': 'Dwarf galaxy', 'M85': 'Lenticular galaxy', 'M102': 'Lenticular galaxy', 'ESO 600-11': 'Globular cluster',
    'NGC 6281': 'Open cluster', 'NGC 3293': 'Open cluster',
}
# Light-years, where the catalogues above have none or an old one. From the NASA, ESA and ESO pages about each.
DISTANCES = {
    'M1': 6500, 'M8': 4100, 'M16': 5700, 'M17': 5500, 'M20': 4100, 'M24': 10000, 'M42': 1350, 'M43': 1350, 'M78': 1350, 'M27': 1250, 'M40': 510,
    'M57': 2570, 'M76': 2500, 'M97': 2600, 'NGC 7293': 650, 'NGC 2392': 6500, 'NGC 3132': 2500, 'NGC 6543': 3300, 'NGC 6302': 3400, 'NGC 7027': 3000,
    'NGC 7000': 2600, 'IC 5070': 2600, 'IC 5067': 2600, 'LDN 935': 2600, 'NGC 281': 9200, 'NGC 1499': 1000, 'NGC 2024': 1350, 'B 33': 1350,
    'Sh2 275': 5200, 'NGC 2264': 2400, 'LDN 1613': 2400, 'NGC 3372': 7500, 'NGC 3324': 7500, 'NGC 7635': 7100, 'NGC 6888': 5000, 'NGC 6960': 2400,
    'NGC 6992': 2400, 'NGC 6979': 2400, 'Sh2 103': 2400, 'NGC 6334': 5500, 'NGC 6357': 5800, 'IC 443': 5000, 'NGC 2736': 900, 'IC 405': 1500,
    'IC 1805': 7500, 'IC 1396': 3000, 'IC 5146': 2600, 'NGC 7023': 1300, 'NGC 1333': 1000, 'NGC 1435': 440, 'NGC 1432': 440, 'NGC 1977': 1350,
    'NGC 1999': 1350, 'IC 2944': 6500, 'IC 4604': 390, 'NGC 2359': 12000, 'NGC 3576': 9000, 'NGC 1555': 460, 'NGC 1554': 460, 'NGC 2261': 2500,
    'C 99': 600, 'B 68': 400, 'B 59': 500, 'B 65': 500, 'B 66': 500, 'B 67': 500, 'B 78': 500, 'B 22': 430, 'PGC 3074547': 5000, 'UGC 11668': 3000,
    'PK 010+18.2': 2100, 'Sh2 264': 1300, 'NGC 2440': 4000, 'NGC 5189': 3000, 'IC 63': 600, 'IC 59': 600, 'IC 4628': 6000, 'LBN 953': 1350,
    'NGC 2070': 160000, 'NGC 2080': 160000, 'NGC 2060': 160000, 'NGC 1910': 160000, 'NGC 1922': 160000, 'LMC': 160000, 'SMC': 200000,
    'M31': 2.5e6, 'M32': 2.5e6, 'M110': 2.7e6, 'M33': 2.7e6, 'M51': 28e6, 'NGC 5195': 28e6, 'M63': 29e6, 'M64': 17e6, 'M74': 32e6, 'M77': 35e6,
    'M81': 11.8e6, 'M82': 12e6, 'M83': 15e6, 'M87': 54e6, 'M94': 16e6, 'M101': 21e6, 'M104': 30e6, 'M106': 24e6, 'NGC 5128': 12e6, 'NGC 253': 11.4e6,
    'NGC 4038': 70e6, 'NGC 4039': 70e6, 'NGC 4676': 300e6, 'PGC 2248': 500e6, 'NGC 7317': 290e6, 'NGC 7318': 290e6, 'NGC 7319': 290e6, 'NGC 7320': 40e6,
    'NGC 1275': 230e6, 'ACO 426': 240e6, 'ACO 1656': 320e6, 'ACO 2151': 500e6, 'ACO 1367': 300e6, 'ACO 1060': 160e6, 'ACO 194': 250e6, 'ACO 520': 2.4e9,
    'ACO 2065': 1e9, 'PGC 63932': 760e6, 'PGC 69457': 400e6, 'NGC 6240': 400e6, 'NGC 2936': 326e6, 'NGC 2937': 326e6, 'PGC 120': 200e6, 'PGC 129': 200e6,
    'NGC 6027': 190e6, 'NGC 6872': 212e6, 'ACO 1377': 700e6, 'ACO 780': 840e6, 'PGC 26269': 840e6, 'PGC 86622': 640e6, 'PGC 33423': 450e6,
    'M49': 56e6, 'M58': 62e6, 'M60': 56e6, 'M61': 52e6, 'M65': 35e6, 'M66': 31e6, 'M85': 60e6, 'M95': 33e6, 'M96': 31e6, 'M98': 44e6, 'M99': 45e6,
    'M102': 50e6, 'M105': 32e6, 'M108': 46e6, 'M109': 83e6, 'NGC 3628': 35e6, 'NGC 4567': 60e6, 'NGC 4568': 60e6, 'PGC 10074': 460000,
    'PGC 50779': 13e6, 'Cr 70': 1250, 'Cr 302': 460, 'NGC 40': 3500, 'NGC 246': 1600, 'NGC 1514': 1500, 'IC 410': 12000, 'IC 417': 10000,
    'IC 1795': 6500, 'IC 4592': 400, 'IC 4606': 550, 'B 72': 650, 'B 86': 6000, 'B 142': 2000, 'B 143': 2000, 'B 228': 500, 'Sh2 132': 10000,
    'Sh2 216': 420, 'Sh2 240': 3000, 'Sh2 296': 3800, 'Sh2 276': 1350, 'LDN 1235': 650, 'NGC 2170': 2700, 'NGC 6729': 420, 'NGC 7009': 5000,
}
# How bright, where the catalogues have a part of it, a star in front of it, or nothing.
BRIGHTNESS = {
    'NGC 5139': 3.9, 'NGC 2451': 2.8, 'NGC 253': 7.2, 'NGC 4945': 8.8, 'NGC 4565': 9.6, 'NGC 5189': 8.5, 'LMC': 0.9, 'SMC': 2.7, 'Mel 20': 1.2,
    'Mel 25': 0.5, 'Mel 111': 1.8, 'IC 2602': 1.9, 'Cr 399': 3.6, 'NGC 4755': 4.2, 'NGC 2244': 4.8, 'NGC 4833': 6.9, 'NGC 6541': 6.3,
    'NGC 6522': 8.3, 'NGC 6723': 7.0, 'NGC 6441': 7.2, 'Cr 70': 0.6, 'Cr 69': 2.8, 'Cr 135': 2.1,
}
# Arcminutes, where the list has the size of something else nearby.
WIDTHS = {'NGC 1980': 14, 'NGC 3576': 38, 'Sh2 216': 100, 'NGC 2024': 30, 'NGC 1432': 26, 'NGC 6992': 60, 'NGC 6960': 70}
OUTLINES = 'galaxies globulars openclusters'.split()

squeeze = lambda code: re.sub(r'\s+', '', code).upper()
celestia = {}
for name in OUTLINES:
    text = open(source('celestia', name + '.dsc'), encoding='utf-8').read()
    for m in re.finditer(r'(?:Galaxy|Globular|OpenCluster)\s+"([^"]+)"\s*\{(.*?)\n\}', text, re.S):
        value = lambda key: (re.search(r'\b' + key + r'\s+"?([^"\s]+)"?', m[2]) or [0, None])[1]
        if float(value('Distance') or 0) > 0:
            entry = (float(value('RA')) * 15, float(value('Dec')), float(value('Distance')))
            for each in m[1].split(':'):
                celestia.setdefault(squeeze(each), entry)
openngc, by_place = {}, []
for name in ('NGC', 'addendum'):
    for r in csv.DictReader(open(source('openngc', name + '.csv')), delimiter=';'):
        openngc[re.sub(r'^(NGC|IC)0*', r'\1', r['Name'])] = r
messier = {f['properties']['name']: f['properties'] for f in celestial('messier.json')['features']}
print('Celestia', len(celestia), 'names; OpenNGC', len(openngc))
print('one entry:', celestia['NGC224'])


def aliases(code):
    c = squeeze(code)
    yield c
    if code in messier:
        yield squeeze(messier[code]['desig'])
    for short, long in (('CR', 'COLLINDER'), ('MEL', 'MELOTTE'), ('C', 'C')):
        m = re.match(short + r'(\d+)$', c)
        if m:
            yield long + m[1]
    m = re.match(r'PGC(\d+)$', c)
    if m:
        yield 'PGC' + m[1].zfill(6)


number = lambda text: float(text) if text else None
objects, told = [], dict(distance=0, brightness=0, resized=[], sizeless=0)
for row in load('objects.json'):
    name, code, kind, ra, dec, size = row[:6]
    if code in TWICE:
        continue
    name = RENAMED.get(code, name).replace("'", '’').replace('´', '’')
    kind = KINDS.get(code, 'Star cloud' if kind == 'Place in the sky' else kind)
    entry = next((celestia[a] for a in aliases(code) if a in celestia), None)
    known = next((openngc[a] for a in aliases(code) if a in openngc), None)
    if not entry and re.search('galaxy|cluster', kind, re.I):  # the same thing under another number
        close = lambda e: math.hypot((e[0] - ra + 540) % 360 - 180, 0) * math.cos(math.radians(dec)) < 0.03 and abs(e[1] - dec) < 0.03
        entry = next((e for e in celestia.values() if close(e)), None)
    away = DISTANCES.get(code) or (entry and entry[2])
    mag = known and (number(known['V-Mag']) or (number(known['B-Mag']) or 99.8) - 0.8)
    if code in messier:
        mag = float(messier[code]['mag'])
    mag = BRIGHTNESS.get(code, mag)
    mag = mag if mag and mag < 90 else None
    wide = known and number(known['MajAx'])
    if wide and re.search('galaxy', kind, re.I) and not 0.55 < size / wide < 1.8:
        told['resized'].append(f'{code} {size:g}→{wide:g}')
        size = wide
    size = WIDTHS.get(code, size)
    if size == 10 and re.match(r'(PGC|ACO|ESO|UGC|VV|PK|Sh2|Ced)\b', code):  # stands for "not known"
        size = 0
    shape = (known and re.search('galaxy', kind, re.I) and known['Hubble']) or None
    told['sizeless'] += not size
    told['distance'] += bool(away)
    told['brightness'] += bool(mag)
    objects.append([name, code, kind, ra, dec, size, mag and round(mag, 1), away and float(f'{away:.3g}'), shape])
print(told)
save('objects.json', objects)
