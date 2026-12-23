#!/usr/bin/env python3
"""Works out how the moons of Mars, Jupiter, Saturn, Uranus and Neptune move. Run it once; the result is committed.

    python3 -I tools/make-moons.py <stellarium/src/core/planetsephems>

Triton's path is written out below. It is from "Analytical theory of motion and new ephemeris of Triton from observations" by Emelyanov
and Samorodov (Monthly Notices of the Royal Astronomical Society 454, 2205, 2015), by way of Celestia.

Astronomers describe each orbit as an ellipse whose size, shape and tilt keep changing as the moons pull on each other, and write those
changes as sums of hundreds of waves. Stellarium (https://github.com/Stellarium/stellarium) keeps the waves in C files:

    marssat.c  Mars: Valery Lainey, fitted to observations from 1877 to 2005
    l12.c      Jupiter: L1.2, by Valery Lainey, Luc Duriez and Alain Vienne
    tass17.c   Saturn: TASS 1.7, by Alain Vienne and Luc Duriez
    gust86.c   Uranus: GUST86, by Jacques Laskar and Robert Jacobson

This reads the numbers and keeps the waves that move a moon by more than a few kilometers. moonwaves.js has the result: for each moon
its distance from the planet in km, where along its orbit it was at noon on 1 January 2000, how many radians it moves a day, the
middle of its orbit's stretch (two numbers) and tilt (two numbers), and the waves. Each wave is [what it changes, how much, where it was
in 2000, radians a day]. It changes 0 the size, 1 the place along the orbit, 2 the stretch or 3 the tilt. Saturn's waves also depend on
the slow swings of the other moons, so they end with how many times to add each: [which moon, times, ...].
"""
import json, math, os, re, sys

AU = 149597870.7
KEEP = 0.00004, 6  # drop waves smaller than this part of the distance, or than this many km, whichever is larger
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'js', 'moonwaves.js')
NUMBER = r'[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?'


def read(name):
    text = open(os.path.join(sys.argv[1], name), encoding='utf-8').read()
    return re.sub(r'//[^\n]*|/\*.*?\*/', '', text, flags=re.S)


def numbers(text):
    return [float(n) for n in re.findall(NUMBER, text)]


def times(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def square(name, text):
    n = numbers(re.search(name + r'\[9\]\s*=\s*\{(.*?)\}', text, re.S)[1])
    return [n[0:3], n[3:6], n[6:9]]


# The theories use the plane of Earth's orbit in 2000; we use the plane of its equator.
psi, eps = math.radians(-0.0000275), math.radians(23.4392803055556)
EQUATOR = times([[math.cos(psi), -math.sin(psi), 0], [math.sin(psi), math.cos(psi), 0], [0, 0, 1]],
                [[1, 0, 0], [0, math.cos(eps), -math.sin(eps)], [0, math.sin(eps), math.cos(eps)]])
frames, moons = {}, {}


def moon(name, planet, size, start, speed, stretch, tilt, waves):
    """Note a moon down. `waves` are [what, how much, phase, speed, others], with the size in parts of the distance."""
    least = max(KEEP[0], KEEP[1] / size)
    kept = []
    for what, much, phase, rate, *others in waves:
        if abs(much) < least / (2 if what == 3 else 1):  # tilts are stored as half of their sine
            continue
        if much < 0:
            much, phase = -much, phase + math.pi
        kept.append([what, float('%.4g' % much), round(phase % math.tau, 4), float('%.9g' % rate)] + others)
    kept.sort(key=lambda w: (w[0], -w[1]))
    moons[name] = dict(planet=planet, size=round(size, 1), start=round(start % math.tau, 6), speed=float('%.11g' % speed),
                       stretch=[round(v, 6) for v in stretch], tilt=[round(v, 6) for v in tilt], waves=kept)


# Mars. Its files count days from 2000 less 6491.5.
text, back = read('marssat.c'), 6491.5
for name in ('phobos', 'deimos'):
    lists = [[numbers(row) for row in re.findall(r'\{([^{}]+)\}', re.search(r'mars_sat_%s_%d\[\d+\] = \{(.*?)\n\};' % (name, k), text, re.S)[1])]
             for k in range(4)]
    head = re.search(r'"%s",(.*?)\{(.*?)\}' % name, text, re.S)
    (mu, rate, faster), middle = numbers(head[1]), numbers(head[2])
    size, waves = middle[0], []
    for k, rows in enumerate(lists):
        for phase, speed, much in rows:
            if k == 1:
                phase += math.pi / 2  # these are cosines, and we want sines
            waves.append([k, much / size if k == 0 else much, phase + speed * back, speed])
    moon(name, 'mars', size * AU, middle[1] + rate * back + faster * back ** 2, rate + 2 * faster * back, middle[2:4], middle[4:6], waves)
    moons[name]['faster'] = float('%.4g' % faster)
node, lean = math.radians(47.68143 - 0.1061 * .25), math.radians(37.1135 + 0.0609 * .25)  # Mars's equator in 2025
frames['mars'] = [[math.cos(node), -math.cos(lean) * math.sin(node), math.sin(lean) * math.sin(node)],
                  [math.sin(node), math.cos(lean) * math.cos(node), -math.sin(lean) * math.cos(node)],
                  [0, math.sin(lean), math.cos(lean)]]

# Jupiter. Days count from 1950.
text, back = read('l12.c'), 2451545.0 - 2433282.5
frames['jupiter'] = times(EQUATOR, square('L1toVsop87', text))
for name, body in zip(('io', 'europa', 'ganymede', 'callisto'), re.split(r'\.mu\s*=', text)[1:]):
    along = numbers(re.search(r'\.al\s*=\s*\{(.*?)\}', body)[1])
    lists = [[numbers(row) for row in re.findall(r'\{([^{}]+)\}', re.search(r'\.%s\s*=\s*\{(.*?)\n\s*\}(?=[,\s]*[.}])' % key, body, re.S)[1])]
             for key in ('a', 'l', 'z', 'zeta')]
    size = lists[0].pop(0)[0]
    waves = [[k, much / size if k == 0 else much, phase + speed * back, speed] for k, rows in enumerate(lists) for much, phase, speed in rows]
    moon(name, 'jupiter', size * AU, along[0] + along[1] * back, along[1], [0, 0], [0, 0], waves)

# Saturn. Days count from 1 January 1980. The first list of waves along each orbit is also what the other moons react to.
text, back = read('tass17.c'), 2451545.0 - 2444240.0
frames['saturn'] = times(EQUATOR, square('TASS17toVSOP87', text))
lists = {name: [numbers(row) for row in re.findall(r'\{\{([^{}]+)\}\}', rows)]
         for name, rows in re.findall(r'struct Tass17Term (\w+)\[\d+\] = \{(.*?)\n\};', text, re.S)}
groups = {name: [([int(n) for n in numbers(which)][:7], lists[rows]) for which, rows in re.findall(r'\{\{([^{}]+)\},\s*\d+,(\w+)\}', body)]
          for name, body in re.findall(r'struct Tass17MultiTerm (\w+)\[\d+\] = \{(.*?)\n\};', text, re.S)}
names = ['mimas', 'enceladus', 'tethys', 'dione', 'rhea', 'titan', 'iapetus']
for name in names:
    body = re.search(r'\{\s*"%s",\s*(%s),\s*(%s),\s*\{(.*?)\}' % (name.upper(), NUMBER, NUMBER), text, re.S)
    mu, rate, middle = float(body[1]), float(body[2]), numbers(body[3])
    # The files change the speed, and the size follows from it: size^3 x speed^2 stays the same.
    size, waves = (mu / (rate * (1 + middle[0])) ** 2) ** (1 / 3), []
    for k in range(4):
        for which, rows in groups[name.upper() + '_%d' % k]:
            others = [n for m, often in enumerate(which) if often for n in (m, often)]
            waves += [[k, much * -2 / 3 if k == 0 else much, phase + speed * back, speed, *others] for much, phase, speed in rows]
    moon(name, 'saturn', size * AU, middle[1] + rate * back, rate, middle[2:4], middle[4:6], waves)

# Uranus. Days count from 1980 as well. Here the waves are written out as sums of three sets of angles that grow evenly.
text, back = read('gust86.c'), 2451545.0 - 2444239.5
frames['uranus'] = times(EQUATOR, square('GUST86toVsop87', text))
angles = {}
for kind, letter in (('n', 'n'), ('e', 'e'), ('i', 'i')):
    speeds = re.search(r'fq%s\[5\]\s*=\s*\{(.*?)\}' % letter, text, re.S)[1].replace('/(180*365.25)', '')
    unit = math.radians(1) / 365.25 if '*M_PI' in speeds else 1
    speeds = [n * unit for n in numbers(speeds)]
    for i, (phase, speed) in enumerate(zip(numbers(re.search(r'ph%s\[5\]\s*=\s*\{(.*?)\}' % letter, text, re.S)[1]), speeds)):
        angles[kind + str(i)] = phase, speed
for i, name in enumerate(('miranda', 'ariel', 'umbriel', 'titania', 'oberon')):
    mu = numbers(re.search(r'gust86_rmu\[5\]\s*=\s*\{(.*?)\}', text, re.S)[1])[i]
    sums = [re.search(r'elem\[%d\*6\+%d\]\s*=(.*?);' % (i, k), text, re.S)[1] for k in (0, 1, 2, 4)]
    waves = []
    for k, whole in enumerate(sums):
        for sign, inside, much in re.findall(r'([+-]?)\s*(?:cos|sin)\(([^()]*)\)\s*\*\s*(%s)' % NUMBER, whole):
            phase = speed = 0
            for minus, which, number, often in re.findall(r'([+-]?)\s*a([nei])\[(\d)\](?:\s*\*\s*(%s))?' % NUMBER, inside):
                often = float(often or 1) * (-1 if minus == '-' else 1)
                phase, speed = phase + often * angles[which + number][0], speed + often * angles[which + number][1]
            waves.append([k, float(much) * (-1 if sign == '-' else 1), phase + speed * back, speed])
        sums[k] = numbers(re.sub(r'([+-]?)\s*(?:cos|sin)\(([^()]*)\)\s*\*\s*(%s)' % NUMBER, '', whole).replace('+ t *', '').replace('- ', '-'))
    (rate,), (along, start) = sums[0], sums[1]
    for wave in waves:
        if wave[0] == 0:
            wave[1] *= -2 / 3 / rate
    moon(name, 'uranus', (mu / rate ** 2) ** (1 / 3) * AU, start + along * back, along, [0, 0], [0, 0], waves)

# Neptune. Triton goes around backwards in an almost perfect circle, whose tilt swings around once in 680 years.
back = 2451545.0 - 2378520.5
across, up = math.radians(299.090), math.radians(43.019)  # the pole that it swings around
frames['neptune'] = [[-math.sin(across), -math.cos(across) * math.sin(up), math.cos(across) * math.cos(up)],
                     [math.cos(across), -math.sin(across) * math.sin(up), math.sin(across) * math.cos(up)],
                     [0, math.cos(up), math.sin(up)]]
# JPL has Triton almost a degree farther along, always by the same amount, on a slightly different tilt. This turn makes up for it: what is
# left between 2026 and 2036 is less than 150 km. See tools/check-moons.mjs.
frames['neptune'] = times([[0.999869966, 0.011154547, 0.011645924], [-0.011212901, 0.999924845, 0.004957425],
                           [-0.011589751, -0.005087365, 0.999919895]], frames['neptune'])
lean, node, turn = math.radians(157.268439), math.radians(73.395781 + 0.001452458 * back), math.radians(0.001452458)
along, speed = math.radians(31.791760 + 61.25871809 * back), math.radians(61.25871809)
pull = math.radians(-0.04335625 + math.cos(lean) * -0.0156011)  # the Sun's
moon('triton', 'neptune', 354696.76, node + along, turn + speed, [0, 0], [0, 0], [
    [1, pull, math.radians(200.788181) - node, -turn], [3, math.sin(lean / 2), node, turn]])

text = '// Made by tools/make-moons.py, which says where the numbers come from and what they mean.\n'
text += 'export const FRAMES = {\n' + ''.join('  %s: %s,\n' % (k, json.dumps([[round(v, 9) for v in row] for row in m])) for k, m in frames.items()) + '};\n'
text += 'export const WAVES = {\n'
for name, m in moons.items():
    text += "  %s: {\n" % name + ''.join('    %s: %s,\n' % (k, json.dumps(v)) for k, v in m.items() if k not in ('waves', 'planet'))
    text += '    waves: [\n' + ''.join('      %s,\n' % json.dumps(w) for w in m['waves']) + '    ],\n  },\n'
text += '};\n'
open(OUT, 'w').write(text)
print(os.path.getsize(OUT) // 1024, 'KB', {name: len(m['waves']) for name, m in moons.items()})
