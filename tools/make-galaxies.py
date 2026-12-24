# Makes the map of the galaxies around us: site/data/galaxies.bin and galaxy-names.json (those near us, one by one), sloan-1.bin to sloan-3.bin
# (the great map of the Sloan Digital Sky Survey, in three parts that each show all of it) and quasars.bin.
#
#   python3 tools/make-galaxies.py near   2mrs_1175_done.fits Galaxy_properties_test.txt lvdb/data OpenNGC/database_files/NGC.csv quasars.json
#   python3 tools/make-galaxies.py sloan  SDSSspecgalsDR8_1.fit.gz SDSSspecgalsDR8_2.fit.gz
#   python3 tools/make-galaxies.py quasars quasars.json
#
# In this order, because the Sloan map leaves out what is among the near ones already. Needs numpy and scipy, and takes about two minutes.
#
# Where they come from, and what may be done with them, is in site/THIRD-PARTY.txt:
#   2MRS, the 2MASS Redshift Survey (Huchra and others, 2012): all galaxies that are bright enough in the near infrared, over nearly the whole sky.
#   Their distances, by the NANOGrav collaboration (Arzoumanian and others, 2021), from Cosmicflows-3 where somebody has measured them.
#   The Local Volume Database (Pace, 2025): dwarf galaxies near us, and the globular clusters of the Milky Way.
#   OpenNGC: names, shapes and how they are turned, and further galaxies with NGC and IC numbers.
#   SDSS spectroscopic galaxies of data release 8, as packed by astroML. And quasars as Stellarium keeps them.
#
# How far away they are. Space between us and the galaxies grows, and that stretches their light. How much says how far they are, but only roughly, because
# they also move about by themselves: near us, up to a few million light-years are wrong. In a cluster they fall around each other so fast that it is drawn
# out into a long finger that points at us. So the members of groups and clusters are found first, by who is close to whom, and then moved back
# together: as deep as they are wide. Distances are those of today ("comoving"), for a universe with a Hubble constant of 70 and 30 percent matter.
import csv
import gzip
import json
import re
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

DATA = Path(__file__).resolve().parent.parent / 'site' / 'data'
LIGHT, H0, MATTER = 299792.458, 70.0, 0.3
MLY = 3.2615638  # million light-years in a megaparsec
RAD = np.pi / 180
# The movement of the Sun, as the oldest light shows it: km/s, and toward where. Planck collaboration, 2018.
SUN = (369.82, 264.021, 48.253)
GALACTIC = np.array([[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132], [0.4941094278755837, -0.4448296299600112, 0.7469822444972189], [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]])
# The light of the Milky Way, as an absolute magnitude: in the near infrared (Drimmel and Spergel, 2001), in visible light and in red (Licquia and others, 2015).
OURS = {'K': -24.02, 'V': -21.4, 'r': -21.77}
KINDS = ['unknown', 'elliptical', 'lenticular', 'Sa', 'Sb', 'Sc', 'Sd', 'irregular', 'peculiar', 'spheroidal', 'dwarf irregular', 'globular']

_z = np.linspace(0, 12, 60001)
_d = np.concatenate([[0], np.cumsum(LIGHT / H0 / np.sqrt(MATTER * (1 + (_z[1:] + _z[:-1]) / 2) ** 3 + 1 - MATTER) * np.diff(_z))])


def far(z):
    """The distance today, in megaparsecs, of something with this redshift."""
    return np.interp(z, _z, _d)


def redshift(d):
    return np.interp(d, _d, _z)


def ray(ra, dec):
    a, b = np.asarray(ra, float) * RAD, np.asarray(dec, float) * RAD
    return np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1)


def galactic(l, b):
    return ray(l, b) @ GALACTIC


def at_rest(z, u):
    """The redshift for somebody who doesn't move, instead of for us."""
    return (1 + z) * (1 + u @ galactic(*SUN[1:]) * SUN[0] / LIGHT) - 1


# --- Groups and clusters --------------------------------------------------------------------------------------------------


def link(u, d, across, along, most=np.inf):
    """Friends of friends: which of them hang together. The functions say how close two have to be at a distance, across the line of sight and along it."""
    n, pairs, lo = len(d), [], max(d.min(), 0.1)
    while lo < min(d.max(), most):
        hi, mid = lo * 1.12, lo * 1.06
        p, s = across(mid), along(mid)
        q = np.where((d > lo - s) & (d < hi + s))[0]
        if len(q) > 1:
            pairs.append(q[cKDTree(np.c_[u[q] * mid, d[q] * (p / s)]).query_pairs(p, output_type='ndarray')])
        lo = hi
    i, j = np.concatenate(pairs).T
    return connected_components(coo_matrix((np.ones(len(i), np.int8), (i, j)), shape=(n, n)), directed=False)[1]


def squeeze(u, d, lab, wide, least=3):
    """Put the members of each group as close together along the line of sight as they are across it. They keep their order."""
    n = np.bincount(lab)
    m = np.stack([np.bincount(lab, u[:, k]) for k in range(3)], 1)
    m /= np.linalg.norm(m, axis=1)[:, None]
    mean = np.bincount(lab, d) / n
    across = np.sqrt(np.bincount(lab, ((u - m[lab]) ** 2).sum(1)) / n / 2) * mean
    along = np.sqrt(np.bincount(lab, (d - mean[lab]) ** 2) / n)
    o = np.lexsort((d, lab))
    first = np.searchsorted(lab[o], np.arange(len(n)))
    mid = (d[o][first + (n - 1) // 2] + d[o][first + n // 2]) / 2
    f = np.where((n >= least) & (across < wide), np.clip(1.1 * across / np.maximum(along, 1e-3), 0.03, 1), 1)
    return np.where(n[lab] >= least, mid[lab] + (d - mid[lab]) * f[lab], d)


def crowding(u, d, sky):
    """
    How close together the galaxies are around each of them, from 0 for the lonely ones to 1 for those in the thick of a cluster: how far it is to its
    sixth neighbor, next to what is usual at that distance from us. `sky` is how much of the sky they fill, in square degrees.
    """
    edges = np.concatenate([[0], np.quantile(d, np.linspace(0.02, 1, 50))])
    room = 4 * np.pi * sky / 41253 / 3 * np.diff(edges**3)
    usual = np.interp(d, (edges[1:] + edges[:-1]) / 2, (room / np.maximum(np.histogram(d, edges)[0], 1)) ** (1 / 3))
    six = cKDTree(u * d[:, None]).query(u * d[:, None], k=7, workers=-1)[0][:, 6]
    x = np.log(usual / np.maximum(six, 1e-3))
    lo, hi = np.percentile(x, [4, 97])
    return np.clip((x - lo) / (hi - lo), 0, 1)


# --- Reading ------------------------------------------------------------------------------------------------------------------


def fits(path, table=1):
    """The columns of a table in a FITS file."""
    f = gzip.open(path, 'rb') if str(path).endswith('gz') else open(path, 'rb')

    def cards():
        found = {}
        while True:
            block = f.read(2880).decode('ascii', 'replace')
            for i in range(0, 2880, 80):
                if block[i : i + 80].startswith('END '):
                    return found
                m = re.match(r"([A-Z0-9_-]+)\s*=\s*('(?:[^']*)'|[^/]*)", block[i : i + 80])
                if m:
                    found[m[1]] = m[2].strip().strip("'").strip()

    cards()
    h = cards()
    code = {'D': '>f8', 'E': '>f4', 'J': '>i4', 'I': '>i2', 'K': '>i8', 'B': 'u1'}
    kind = lambda form: f'S{int(form[:-1] or 1)}' if form.endswith('A') else code[form.lstrip('1')]
    dt = np.dtype([(h[f'TTYPE{i}'], kind(h[f'TFORM{i}'])) for i in range(1, int(h['TFIELDS']) + 1)])
    n = int(h['NAXIS2'])
    return np.frombuffer(f.read(n * dt.itemsize), dt)


def number(text, other=np.nan):
    try:
        return float(text)
    except (TypeError, ValueError):
        return other


def sexagesimal(text):
    a, b, c = (abs(float(x)) for x in text.split(':'))
    return (a + b / 60 + c / 3600) * (-1 if text.startswith('-') else 1)


PLAIN = {'MRK': 'Markarian', 'ARK': 'Arakelian', 'ARP': 'Arp', 'FAIRALL': 'Fairall', 'MESSIER': 'M', 'Holmberg': 'Holmberg'}
KEEP = {'NGC', 'IC', 'UGC', 'UGCA', 'CGCG', 'MCG', 'WKK', 'KUG', 'VV', 'IRAS', 'PKS', 'KK', 'GIN', 'AM', 'SBS', 'FGC', 'PGC', 'LCRS', 'ESO', *PLAIN}


def called(text):
    """NGC_0253 is NGC 253, and ESO_311-_G_012 is ESO 311-12. Empty if it has no name but its place."""
    parts = re.split('_+', re.sub(r'_NED\d+|:.*', '', text.strip()))
    if len(parts) > 2 and parts[1] == 'Zw':
        return f'{parts[0]} Zw {int(parts[2])}' if parts[2].isdigit() else ''
    if parts[0] not in KEEP or len(parts) < 2:
        return ''
    if parts[0] == 'ESO':
        m = re.match(r'(\d+)-_?I?G_?(\d+)', '_'.join(parts[1:]))
        return f'ESO {int(m[1])}-{int(m[2])}' if m else ''
    n = re.sub(r'^0+(?=\d)', '', parts[1]) if re.fullmatch(r'\d+[a-zA-Z]?', parts[1]) else parts[1]
    return f'{PLAIN.get(parts[0], parts[0])} {n}'.replace('M 51a', 'M 51')


def kind_of(number):
    """From the numbers that astronomers give to the types of galaxies to ours."""
    t = number
    if t is None or t > 11 and t != 15:
        return 0
    return 8 if t == 15 else 1 if t <= -4 else 2 if t <= 0 else 3 if t <= 2 else 4 if t <= 4 else 5 if t <= 6 else 6 if t <= 9 else 7


HUBBLE = [(r'^(E$|E\?|cE|E\d)', 1), (r'^(E-S0|S0|SB0|S\?$)', 2), (r'^S(B|AB)?ab?$|^S0-a', 3), (r'^S(B|AB)?bc?$', 4), (r'^S(B|AB)?cd?$', 5), (r'^S(B|AB)?(d|m|dm)$', 6), (r'^(I|Irr|IB|IAB|IBm)', 7), (r'^dE', 9)]


# --- The near ones ----------------------------------------------------------------------------------------------------------


def agreed(long, short, infrared, flat, barred):
    """How long a galaxy is, in minutes of arc, and how flat it looks: `long` by `short` in OpenNGC, unless the infrared survey says something quite different."""
    if not long > 0:
        return infrared, flat
    ratio = short / long if short > 0 else flat
    small = long < 0.55 * infrared  # for one in thirty, OpenNGC has only the bright middle. The others are 0.87 times as long as the infrared survey makes them.
    # A bar makes the infrared light look flatter than the disk is, and rounder it only looks in small ones, faint ones, and those that we see from the side.
    wrong = flat < 0.68 * ratio and not barred or flat > max(1.75 * ratio, 0.6) and max(long, infrared) > 1 and long < 2 * infrared
    return 0.87 * infrared if small else long, flat if wrong or small and not barred else ratio


def near(table, distances, volume, ngc, quasars):
    t = fits(table)
    # Quasars are kept in a list of their own. In some of them you can see the galaxy around it, and those that are not far away stay here.
    bright = [r for r in read_quasars(quasars) if r[3] > 0.1]
    t = t[cKDTree(ray([r[1] for r in bright], [r[2] for r in bright])).query(ray(t['RA'], t['DEC']))[0] > 5 * RAD / 3600]
    ids = [x.decode().strip() for x in t['TMID']]
    known = {r[0]: (float(r[1]), int(r[4])) for r in (line.split() for line in open(distances)) if r}
    said, how = np.array([known[i] for i in ids]).T
    how = how.astype(int)  # 1: somebody has measured it, 2: that of its group, 3: from its redshift
    kinds = [x.decode() for x in t['TYPE']]
    G = dict(
        ra=t['RA'].astype(float), dec=t['DEC'].astype(float), v=t['V'].astype(float), mag=t['MKTC'].astype(float), arc=2 * 1.6 * 10.0 ** t['RISO'].astype(float) / 60,
        ratio=t['BA'].astype(float), angle=np.full(len(t), np.nan), kind=np.array([kind_of(int(k[:2])) if k[:2].strip().lstrip('-').isdigit() else 0 for k in kinds]),
        bar=np.array([{'A': 1, 'X': 2, 'B': 3}.get(k[2:3], 0) for k in kinds]), said=np.where(said > 0, far(np.maximum(said, 0.01) * H0 / LIGHT), 0.5), how=how,
        light=np.full(len(t), np.nan), wide=np.full(len(t), np.nan),
    )
    names = [[called(x.decode())] for x in t['CATID']]
    hosts = [''] * len(t)

    def add(**new):
        n = len(new['ra'])
        for key, all_ in G.items():
            G[key] = np.concatenate([all_, new.get(key, np.full(n, 0 if all_.dtype.kind == 'i' else np.nan))])

    # OpenNGC: names, how they are turned, and those that were too faint for the survey
    rows = [r for r in csv.DictReader(open(ngc), delimiter=';') if r['Type'] in ('G', 'GPair', 'GTrpl') and r['RA']]
    u = ray([sexagesimal(r['RA']) * 15 for r in rows], [sexagesimal(r['Dec']) for r in rows])
    gap, which = cKDTree(ray(G['ra'], G['dec'])).query(u)
    taken, extra = {}, []
    for k, r in enumerate(rows):
        m = re.match(r'(NGC|IC)(\d+)(.*)', r['Name'])
        name, i = f'{m[1]} {int(m[2])}{m[3].replace(" NED0", " part ")}', int(which[k])
        if gap[k] < 45 * RAD / 3600 and taken.get(i, (9, 0))[0] > gap[k]:
            taken[i] = (gap[k], k, name)
        elif gap[k] >= 45 * RAD / 3600 and (r['RadVel'] or r['Redshift']):
            extra.append((k, name))
    hubble = lambda r: next((n for p, n in HUBBLE if re.search(p, r['Hubble'])), 0)
    first = lambda name: name.split(' part ')[0]
    parts = Counter(first(name) for name in [name for _, _, name in taken.values()] + [name for _, name in extra])
    # "NGC 4922 part 1" is said only where there is a second part on the map
    whole = lambda name: name if parts[first(name)] > 1 else first(name)
    for i, (_, k, name) in taken.items():
        r = rows[k]
        name = whole(name)
        names[i] = [*([f'M {int(r["M"])}'] if r['M'] else []), name, *(n for n in names[i] if n and n != name and not n.startswith('M '))]
        G['angle'][i] = number(r['PosAng'])
        G['arc'][i], G['ratio'][i] = agreed(number(r['MajAx']), number(r['MinAx']), G['arc'][i], G['ratio'][i], G['bar'][i] > 1)
        G['ratio'][i] = LEAN.get(name) or G['ratio'][i]
        G['kind'][i] = G['kind'][i] or hubble(r)
        if G['arc'][i] > 15:  # the infrared survey lost part of the light of those that fill a large piece of the sky
            G['mag'][i] = min(G['mag'][i], number(r['V-Mag'], 99) - 0.1 - (OURS['V'] - OURS['K']))
    # One of them has the redshift of another galaxy far behind it.
    extra = [(k, name) for k, name in extra if name != 'IC 3418']
    r = [rows[k] for k, _ in extra]
    z = np.array([number(x['RadVel'], number(x['Redshift']) * LIGHT) for x in r])
    place = np.degrees(np.arctan2(u[[k for k, _ in extra], 1], u[[k for k, _ in extra], 0])) % 360, np.degrees(np.arcsin(u[[k for k, _ in extra], 2]))
    faint = lambda x: number(x['K-Mag'], number(x['B-Mag'], number(x['V-Mag'], 13.5) + 0.8) - 3.6)
    add(ra=place[0], dec=place[1], v=z, mag=np.array([faint(x) for x in r]), arc=np.array([number(x['MajAx'], 0.8) for x in r]),
        ratio=np.array([number(x['MinAx']) / number(x['MajAx']) if x['MinAx'] and x['MajAx'] else 0.7 for x in r]), angle=np.array([number(x['PosAng']) for x in r]),
        kind=np.array([hubble(x) for x in r]), bar=np.array([3 if x['Hubble'].startswith('SB') else 0 for x in r]), said=np.full(len(r), np.nan), how=np.full(len(r), 4))
    names += [[*([f'M {int(x["M"])}'] if x['M'] else []), whole(n)] for x, (_, n) in zip(r, extra)]
    hosts += [''] * len(r)

    # How far. Near us, somebody has measured it in most cases. Farther out that is off by a fifth, and the redshift is the better guide.
    u = ray(G['ra'], G['dec'])
    l, b = np.arctan2(u @ GALACTIC[1], u @ GALACTIC[0]), np.arcsin(u @ GALACTIC[2])
    group_speed = G['v'] - 79 * np.cos(l) * np.cos(b) + 296 * np.sin(l) * np.cos(b) - 36 * np.sin(b)  # as seen from the middle of our own group of galaxies
    # Faint ones that move along with others in the same place belong to them
    late, sure = np.where((G['how'] == 4) & (group_speed < 3200))[0], np.where(G['how'] < 3)[0]
    for i, close in zip(late, cKDTree(u[sure]).query_ball_point(u[late], 1.6 * RAD)):
        same = [k for k in sure[close] if abs(G['v'][k] - G['v'][i]) < 500]
        if len(same) > 2:
            G['said'][i], G['how'][i] = np.median(G['said'][same]), 2
    plain = far(np.maximum(at_rest(G['v'] / LIGHT, u), 1e-4))
    s = G['how'] == 3
    off = (G['said'] - plain)[s]
    flow = np.where(s, G['said'], np.maximum(plain + np.median(off[cKDTree(u[s] * plain[s][:, None]).query(u * plain[:, None], k=9)[1]], axis=1), 0.5))
    # Close by, the flow of all of them says little, and how fast one leaves our own group says more.
    alone = np.clip((1100 - group_speed) / 400, 0, 1) * (G['how'] > 2)
    flow = flow * (1 - alone) + np.maximum(group_speed / H0, 0.8) * alone
    seen = (G['how'] < 3) & (G['said'] > 0)
    wrong = lambda x: (group_speed > 560) & (group_speed < 3000) & (group_speed / H0 > 2.6 * x)  # by far too near for how fast it goes
    seen &= ~wrong(G['said'])
    trust = np.where(seen, np.maximum(np.clip((30 - G['said']) / 14, 0, 1), 16 / (16 + (0.18 * G['said']) ** 2)), 0)
    d = np.where(seen, G['said'] * trust + flow * (1 - trust), flow)
    grow = lambda x: np.clip((x / 60) ** 0.6, 0.5, 2.4)
    group = None
    for across, along, wide in ((0.45, 9.0, 1.6), (0.8, 5.0, 2.4)):
        group = link(u, d, lambda x: across * grow(x), lambda x: along * np.clip(x / 30, 0.3, 1.2))
        before = d
        d = squeeze(u, d, group, wide)
    d = np.where(seen & (G['said'] < 9), before, d)  # those next door stay where they were measured
    # The Virgo Cluster is the one large cluster near enough for its distance to be known well: 16.5 megaparsecs (https://arxiv.org/abs/0901.1138)
    virgo = group == group[next(i for i, a in enumerate(names) if 'M 87' in a)]
    d[virgo] *= 16.5 / np.median(d[virgo])
    # Those that have a page of their own here are as far away as it says there
    for i, _, ly, id_ in listed(names, u):
        if ly and ly < 4e7 and not id_.startswith('PGC'):
            d[i], G['how'][i] = ly / 1e6 / MLY, 1
    # The dwarfs around us, and the globular clusters of the Milky Way
    volume = Path(volume)
    new, near_by, by_name = [], cKDTree(u), {x: i for i, a in enumerate(names) for x in a}
    balls = {f'NGC {int(r["NGC"] or r["Name"][3:7])}': f'M {int(r["M"])}' for r in csv.DictReader(open(ngc), delimiter=';') if r['Type'] == 'GCl' and r['M'] and r['Name'].startswith('NGC')}
    for file, ball in (('dwarf_all.csv', 0), ('gc_harris.csv', 1), ('gc_mw_new.csv', 1)):
        for r in csv.DictReader(open(volume / file)):
            km, mv = number(r['distance']), number(r['M_V'])
            if not km > 0 or not ball and r.get('confirmed_galaxy') == '0' or ball and r.get('confirmed_star_cluster') == '0':
                continue
            p = ray(number(r['ra']), number(r['dec']))
            gap, i = near_by.query(p)
            name = re.sub(r'^(NGC|IC|UGC|ESO)(?=\d)', r'\1 ', r['name'].strip())
            called_so = by_name.get({'SMC': 'NGC 292'}.get(name, name), -1) if gap < 12 * RAD / 60 or name == 'SMC' else -1
            i = called_so if called_so >= 0 else (i if gap < 2.5 * RAD / 60 and abs(np.log(d[i] / (km / 1000))) < 1.6 else -1)
            if not ball and i >= 0:
                hosts[i] = r['host']
                if wrong(np.full(len(u), km / 1000))[i]:
                    continue
                d[i], G['how'][i] = km / 1000, 1
                if name == 'SMC':  # the other list has it as a spiral
                    G['kind'][i], G['bar'][i] = 10, 0
                if not names[i][0] or not re.search(r'\d', name):
                    names[i] = [LONG.get(name, name), *(n for n in names[i] if n)]
                else:
                    names[i].append(name)
                continue
            gas = number(r.get('mass_HI')) > 5
            new.append((number(r['ra']), number(r['dec']), km / 1000, number(r.get('vlos_systemic'), 0), mv, 2 * 1.7 * number(r.get('rhalf'), 0.4 if not ball else 2), 1 - number(r['ellipticity'], 0.3 if not ball else 0),
                        number(r['position_angle']), 11 if ball else 10 if gas or name in ('LMC', 'SMC') else 9, name, 'mw' if ball else r['host']))
    ra, dec, dn, v, mv, arc, ratio, angle, kind, called_, host = zip(*new)
    n = len(new)
    add(ra=np.array(ra), dec=np.array(dec), v=np.array(v), arc=np.array(arc), ratio=np.array(ratio), angle=np.array(angle), kind=np.array(kind), bar=np.zeros(n, int), how=np.ones(n, int),
        light=10 ** (-0.4 * (np.where(np.isfinite(mv), mv, -7) - OURS['V'])))
    d = np.concatenate([d, dn])
    group = np.concatenate([group, np.arange(n) + group.max() + 1])
    names += [[balls.get(x, ''), LONG.get(x, x)] if k == 11 else [LONG.get(x, x)] for x, k in zip(called_, kind)]
    hosts += list(host)
    name_them(names, ray(G['ra'], G['dec']), quasars)

    z = redshift(d)
    light = np.where(np.isfinite(G['light']), G['light'], 10 ** (-0.4 * (G['mag'] - 25 - 5 * np.log10(np.maximum(d * (1 + z), 1e-3)) - OURS['K'])))
    wide = np.where(np.isfinite(G['arc']), G['arc'], 0.8) * RAD / 60 * d / (1 + z) * MLY * 1e6  # light-years
    n = np.bincount(group)
    big = np.where(n >= 3)[0]
    group = np.where(n[group] >= 3, np.searchsorted(big, group) + 1, 0)
    # Those with a name come first, the bright ones of them before the others
    names = [[x for x in dict.fromkeys(a) if x] for a in names]
    has = np.array([bool(a) for a in names])
    o = np.lexsort((-light, ~has))
    tell_apart(names, o)
    turned = np.where(np.isfinite(G['angle']), G['angle'], (G['ra'] * 7919 + G['dec'] * 104729) % 180)
    sure = np.isfinite(G['angle'])
    pack_near(o, G['ra'], G['dec'], d * MLY * 1e6, light, wide, G['ratio'], turned, sure, G['kind'], G['bar'], np.where(G['how'] > 3, 3, G['how']), G['v'], group, crowding(ray(G['ra'], G['dec']), d, 38000))
    # Whose companions the small ones are: the number of the large one, or -1 for our own Galaxy
    where = {x: k for k, i in enumerate(o) for x in names[i]}
    owner = lambda key: -1 if key == 'mw' else where.get({'lmc': 'Large Magellanic Cloud', 'smc': 'Small Magellanic Cloud'}.get(key) or re.sub(r'^([a-z]+)_0*(\d+)$', lambda m: f'{m[1].upper()} {m[2]}', key))
    owners = {k: owner(hosts[i]) for k, i in enumerate(o) if hosts[i] and owner(hosts[i]) is not None}
    json.dump({'names': ['|'.join(names[i]) for i in o if has[i]], 'hosts': owners}, open(DATA / 'galaxy-names.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(o), 'near ones,', int(has.sum()), 'with a name,', len(big), 'groups with', int((group > 0).sum()), 'members')
    return o, names, d, group


def tell_apart(names, order):
    """No two of them go by the same name. One that several share, such as "The Eyes", comes after their own numbers. Those that share a number are its parts."""
    used = lambda: Counter(a[0] for a in names if a)
    shared = used()
    for a in names:
        if len(a) > 1 and shared[a[0]] > 1:
            a[:2] = a[1::-1]
    shared, told = used(), Counter()
    for i in order:
        a = names[i]
        if a and shared[a[0]] > 1:
            told[a[0]] += 1
            a[0] = f'{a[0]} part {told[a[0]]}'


def listed(names, u):
    """Which of them are in our own list of deep sky objects: their number here, and their name, distance and catalog number there."""
    for name, id_, what, ra, dec, size, _, ly, *_ in json.load(open(DATA / 'objects.json')):
        if not re.search('[Gg]alaxy|Globular', what):
            continue
        shared = re.search('group$|Group$|Quintet|Quartet|Sextet|Septet|Triplet|Chain', name)  # by all that belong to it
        i = int(np.argmax(u @ ray(ra, dec)))
        within = lambda minutes: u[i] @ ray(ra, dec) > np.cos(minutes * RAD / 60)
        same = re.sub(r'\D', '', id_) in re.sub(r'[^\d|]', '', '|'.join(names[i])).split('|')
        if same and within(4) or id_.startswith('PGC') and within(max(1.2, size / 8)):  # nothing here knows those numbers, so go by the place
            yield i, None if shared or name in (id_, id_.replace(' ', '')) else name, ly, id_


# Names that say more than the one in our own list, and come before it.
BETTER = {'Southern Ellipse': ['Lindsay-Shapley Ring', 'AM 0644-741']}


def name_them(names, u, quasars):
    """Give them the names that they have in our own list of deep sky objects, and those of the best known quasars."""
    for i, name, _, id_ in [*listed(names, u)]:
        if name:
            names[i].insert(name == 'Virgo A', name)  # everybody calls that one M 87
            names[i][:0] = BETTER.get(name, [])
        if id_.startswith('PGC'):
            names[i].append(id_)
    for name, ra, dec, *_ in read_quasars(quasars):
        i = int(np.argmax(u @ ray(ra, dec)))
        if u[i] @ ray(ra, dec) > np.cos(5 * RAD / 3600) and (not any(names[i]) or name.startswith('3C')):
            names[i].insert(0, name)


def read_quasars(path):
    """[name, ra, dec, redshift, how bright]"""

    def angle(text):
        m = re.match(r'([+-]?)(\d+)[hd](\d+)m([\d.]+)s', text)
        return (int(m[2]) + int(m[3]) / 60 + float(m[4]) / 3600) * (-1 if m[1] == '-' else 1)

    tidy = lambda name: 'TON 618' if name == 'B2 1225+31' else re.sub(r'^3C ?(\d+)(\.0)?', r'3C \1', name.strip())
    return [(tidy(name), angle(q['RA']) * 15, angle(q['DE']), q['z'], q.get('Vmag')) for name, q in json.load(open(path))['quasars'].items()]


# How much longer than wide those look whose great round halo hides how much their disk leans: 77 and 84 degrees.
LEAN = {'NGC 224': 0.275, 'NGC 4594': 0.2}
LONG = {
    'LMC': 'Large Magellanic Cloud', 'SMC': 'Small Magellanic Cloud',
    'Pegasus dIrr': 'Pegasus Dwarf Irregular', 'Sagittarius dIrr': 'Sagittarius Dwarf Irregular', 'Cassiopea dIrr 1': 'Cassiopeia Dwarf Irregular 1',
}


def step(x, least, most, steps):
    """On a scale of equal ratios from `least` to `most`: which step it is on."""
    return np.clip(np.round(np.log(np.maximum(x, 1e-30) / least) / np.log(most / least) * (steps - 1)), 0, steps - 1).astype(np.int64)


def three(x):
    x = np.asarray(x, np.int64)
    return np.stack([x & 255, x >> 8 & 255, x >> 16 & 255], 1).astype(np.uint8).tobytes()


def pack_near(o, ra, dec, ly, light, wide, ratio, angle, sure, kind, bar, how, v, group, crowd):
    """One list after another. js/galaxies.js reads them the same way."""
    out = [np.uint32(len(o)).tobytes()]
    out.append(three(np.round((ra[o] % 360) / 360 * 2**24).astype(np.int64) % 2**24))
    out.append(three(np.round((dec[o] + 90) / 180 * (2**24 - 1))))
    out.append(step(ly[o], 1e4, 1e10, 65536).astype('<u2').tobytes())
    out.append(step(light[o], 1e-8, 1e2, 256).astype(np.uint8).tobytes())
    out.append(step(wide[o], 10, 2e6, 256).astype(np.uint8).tobytes())
    out.append(np.round(np.clip(np.nan_to_num(ratio[o], nan=0.7), 0, 1) * 255).astype(np.uint8).tobytes())
    out.append(((np.round(angle[o] % 180 / 180 * 127).astype(int) % 128) | (sure[o].astype(int) << 7)).astype(np.uint8).tobytes())
    out.append((kind[o] | bar[o] << 4 | (how[o] % 4) << 6).astype(np.uint8).tobytes())
    out.append(np.clip(np.round(v[o]) + 1000, 0, 65535).astype('<u2').tobytes())
    out.append(group[o].astype('<u2').tobytes())
    out.append(np.round(crowd[o] * 255).astype(np.uint8).tobytes())
    (DATA / 'galaxies.bin').write_bytes(b''.join(out))


# --- The great map -----------------------------------------------------------------------------------------------------------


def sloan(*files):
    t = [fits(f) for f in files]
    get = lambda name: np.concatenate([x[name] for x in t]).astype(float)
    ra, dec, z = get('ra'), get('dec'), get('z')
    u = ray(ra, dec)
    d = far(at_rest(z, u))
    # A few were measured twice, and the brightest are among the near ones already
    pairs = cKDTree(u).query_pairs(3 * RAD / 3600, output_type='ndarray')
    keep = np.ones(len(d), bool)
    keep[pairs[np.abs(z[pairs[:, 0]] - z[pairs[:, 1]]) < 0.001].max(axis=1)] = False
    near_u, near_d = read_near()
    gap, i = cKDTree(near_u).query(u)
    same = (gap < 10 * RAD / 3600) & (np.abs(np.log(near_d[i] / d)) < 0.3)
    # All the galaxies in a place move along with each other, and for the near ones that has been worked out. So both maps fit together.
    off = np.where(same, near_d[i] - d, 0)
    d = d + np.median(off[same][cKDTree(u[same] * d[same][:, None]).query(u * d[:, None], k=40)[1]], axis=1) * np.clip((270 - d) / 60, 0, 1)
    print('also among the near ones', int(same.sum()), 'and how much farther they are there, by distance', [(lo, round(float(np.median((near_d[i] - d)[same & (d > lo) & (d < lo + 30)])), 1)) for lo in range(60, 300, 30)])

    # How far apart they are on average, which grows with the distance, because only the bright ones can be seen from far away
    r = np.linspace(80, 1600, 77)
    room = 4 * np.pi * 8032 / 41253 / 3 * (r[1:] ** 3 - r[:-1] ** 3)
    apart = (room / np.maximum(np.histogram(d, r)[0], 1)) ** (1 / 3)
    mean = lambda x: np.interp(x, (r[1:] + r[:-1]) / 2, apart)
    for b, along, wide in ((0.085, 11.0, 1.5), (0.13, 5.5, 2.2)):
        group = link(u, d, lambda x: np.clip(b * mean(x), 0.25, 1.7), lambda x: along * np.clip(mean(x) / 6, 0.8, 1.35), most=1500)
        d = squeeze(u, d, group, wide)
    n = np.bincount(group)
    # A cluster that is on both maps is in one place, with the members of both.
    shift = np.zeros(len(n))
    k = np.where(same & (n[group] >= 3))[0]
    k = k[np.argsort(group[k], kind='stable')]
    for run in np.split(k, np.where(np.diff(group[k]))[0] + 1):
        shift[group[run[0]]] = np.median(near_d[i[run]] - d[run])
    d = d + np.clip(shift, -12, 12)[group]

    # Their color, next to that of old galaxies at the same distance, and their light, next to that of the Milky Way
    gr = get('modelMag_g') - get('modelMag_r') - 0.379 * get('extinction_r')
    old = (get('d4000') > 1.75) & (gr > 0.3) & (gr < 2)
    zs = np.linspace(0.02, 0.4, 39)
    red = [np.median(gr[old & (z > a) & (z <= b)]) for a, b in zip(zs[:-1], zs[1:])]
    color = gr - np.interp(z, (zs[1:] + zs[:-1]) / 2, red)
    light = 10 ** (-0.4 * (get('petroMag_r') - get('extinction_r') - 5 * np.log10(far(z) * (1 + z) * 1e5) - 0.95 * z - OURS['r']))
    keep &= ~same & np.isfinite(color) & np.isfinite(light)

    o = np.random.default_rng(4).permutation(np.where(keep)[0])  # so that each part shows all of the map
    level = lambda x, least, most, steps: np.clip(np.round((x - least) / (most - least) * (steps - 1)), 0, steps - 1).astype(np.uint32)
    a = level(ra[o] % 360, 0, 360, 2**19)
    b = level(dec[o], -12, 72, 2**19)
    c = level(d[o] * MLY, 0, 8500, 2**15)
    look = level(color[o], -0.6, 0.2, 16) << 7 | level(np.log(np.maximum(light[o], 1e-4)), np.log(0.01), np.log(16), 16) << 3 | level(crowding(u[o], d[o], 8032), 0, 1, 8)
    words = np.stack([a << 13 | c >> 2, b << 13 | (c & 3) << 11 | look], 1).astype('<u4')
    for k, part in enumerate(np.array_split(words, 3)):
        (DATA / f'sloan-{k + 1}.bin').write_bytes(part.tobytes())
    print(len(o), 'in the great map,', int((n >= 3).sum()), 'groups with', int(n[n >= 3].sum()), 'members')


def read_near():
    """Where the near ones are: directions, and distances in megaparsecs."""
    b = (DATA / 'galaxies.bin').read_bytes()
    n = int(np.frombuffer(b, '<u4', 1)[0])
    whole = lambda at: (lambda x: x[0::3].astype(int) | x[1::3].astype(int) << 8 | x[2::3].astype(int) << 16)(np.frombuffer(b, np.uint8, 3 * n, at))
    return ray(whole(4) / 2**24 * 360, whole(4 + 3 * n) / (2**24 - 1) * 180 - 90), 1e4 * 1e6 ** (np.frombuffer(b, '<u2', n, 4 + 6 * n) / 65535) / 1e6 / MLY


def quasars(path):
    rows = [[name, round(ra, 4), round(dec, 4), z, mag] for name, ra, dec, z, mag in read_quasars(path)]
    near_u, near_d = read_near()
    gap, i = cKDTree(near_u).query(ray([r[1] for r in rows], [r[2] for r in rows]))
    rows = [r for r, g in zip(rows, gap) if g > 5 * RAD / 3600]
    json.dump(rows, open(DATA / 'quasars.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(rows), 'quasars')


if __name__ == '__main__':
    what, *files = sys.argv[1:]
    {'near': near, 'sloan': sloan, 'quasars': quasars}[what](*files)
