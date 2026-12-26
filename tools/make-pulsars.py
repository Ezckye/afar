#!/usr/bin/env python3
"""Every pulsar whose beat is known: dead stars that turn, and that we hear once in each turn. For the page that finds the one that beats like your heart.
The result is committed.

    python3 tools/make-pulsars.py <table>

  table    from the ATNF Pulsar Catalogue, https://www.atnf.csiro.au/people/pulsar/psrcat/ (Manchester, Hobbs, Teoh and Hobbs 2005,
           https://arxiv.org/abs/astro-ph/0412641): "Long csv without errors" with at least PSRJ, RAJ, DECJ, P0, P1, W50, DIST, ASSOC, DATE and TYPE.
           The catalogue comes in one package with the program that reads it, which is under the GNU GPL, version 3 or later, like Afar.

Distances are the catalogue's best ones. Most come from how much the electrons between the stars delay the low notes, which is good to about a third. Where that model
ends, at 25 kiloparsecs, the distance is not known, and is left out here.
"""
import csv, json, os, re, sys

DATA = os.path.join(os.path.dirname(__file__), '..', 'site', 'data')
lines = open(sys.argv[1], encoding='utf-8', errors='replace').read().splitlines()
version = next(re.search(r'[\d.]+', line).group() for line in lines if 'Version' in line)
head = next(line for line in lines if 'PSRJ' in line).split(';')
at = {name: i for i, name in enumerate(head)}
at['DATE'], at['TYPE'] = at.get('DATE', at.get('DISC.')), at.get('TYPE', at.get('PSR'))  # the headings of these two are cut short in the table

# Star clusters, clouds and nebulas that some of them are in, by the names that people know.
HOMES = {
    '47Tuc': '47 Tucanae', 'OmegaCen': 'Omega Centauri', 'Terzan5': 'Terzan 5', 'Terzan_6': 'Terzan 6', 'GLIMPSE-C01': 'GLIMPSE-C01',
    'LMC': 'the Large Magellanic Cloud', 'SMC': 'the Small Magellanic Cloud', 'Crab': 'the Crab Nebula', 'Vela': 'the Vela nebula',
}


def home(assoc):
    """What the catalogue says that it belongs to, such as "GC:M28(NGC6626)[lbm+87]"."""
    found = re.search(r'(GC|EXGAL|SNR):([^,\[]+)', assoc)
    if not found or (found[1] == 'SNR' and found[2] not in ('Crab', 'Vela')):
        return ''
    name = re.sub(r'\(.*', '', found[2])
    messier = re.search(r'\bM(\d+)\b', found[2])
    return HOMES.get(name) or (f'Messier {messier[1]}' if messier else re.sub(r'^NGC', 'NGC ', name))


def degrees(text, each):
    """19:21:44.8 or +21:53:02.2 as degrees."""
    sign = -1 if text.startswith('-') else 1
    return sign * each * sum(abs(float(part)) / 60**i for i, part in enumerate(text.split(':')))


number = lambda text: float(text) if re.match(r'[-+.\d]', text) else 0
short = lambda x: int(x) if x == int(x) else x
stars = []
for row in csv.reader(lines, delimiter=';'):
    if len(row) < len(head) - 1 or not row[0].strip().isdigit():
        continue
    get = lambda name: row[at[name]].strip()
    turn = number(get('P0'))
    if not turn:
        continue
    kind = 2 if 'RRAT' in get('TYPE') else 3 if 'AXP' in get('TYPE') else 1 if re.search('NRAD|XINS', get('TYPE')) else 0
    far = number(get('DIST'))
    stars.append((
        turn, get('PSRJ'), round(degrees(get('RAJ'), 15), 3), round(degrees(get('DECJ'), 1), 3),
        max(0, number(get('P1'))) * 1e18, number(get('W50')), 0 if far == 25 else far, int(number(get('DATE'))), kind, home(get('ASSOC')),
    ))
stars.sort()
turns, names, ra, dec, slower, wide, far, year, kinds, homes = zip(*stars)
places = sorted(set(homes) - {''})
out = {
    'version': version,
    'homes': places,
    'name': ' '.join(names),
    'turn': [short(round(x, 6)) for x in turns],  # seconds
    'ra': [short(x) for x in ra],
    'dec': [short(x) for x in dec],
    'slower': [short(float(f'{x:.3g}')) for x in slower],  # by so many attoseconds each turn takes longer than one a second before
    'wide': [short(float(f'{x:.3g}')) for x in wide],  # milliseconds, at half of its height
    'far': [short(float(f'{x:.3g}')) for x in far],  # kiloparsecs, 0 if that is not known
    'year': [y - 1900 if y else 0 for y in year],  # when it was found
    'kind': ''.join(map(str, kinds)),  # 1: only seen in X-rays or gamma rays, 2: only now and then sends a single burst, 3: a magnetar
    'home': {str(i): places.index(h) for i, h in enumerate(homes) if h},
}
with open(os.path.join(DATA, 'pulsars.json'), 'w') as file:
    json.dump(out, file, separators=(',', ':'))
print(len(stars), 'pulsars of version', version, 'and', os.path.getsize(os.path.join(DATA, 'pulsars.json')) // 1000, 'KB')
