"""How the light of stars goes that telescopes watched as they exploded: the tables in site/js/burst.js.

    python3 tools/make-bursts.py ~/catalog

The folder holds the files of the Open Supernova Catalog for the four stars below, for example SN1999em.json:
https://github.com/astrocatalogs/supernovae (MIT License, Copyright (c) 2016 James Guillochon). It takes from them everything that was measured through a green filter (V), and a blue
one (B), and draws a straight line through all that lies close to a chosen day, so that no single telescope decides. It prints how many magnitudes the star was below its best by then,
and how red it was (B-V). The tables in burst.js are these numbers, smoothed a little. What the catalog doesn't have was added by hand:

- The red giant, SN 1999em. Its first days are an estimate, because nobody found it before day 4. From day 550 on it goes the way of SN 1987A, which is 0.81 magnitudes further
  down in this table. Until then, the two had faded alike for 200 days. How bright the best of it is, -17.08 from 32.6 light-years, is set so that Betelgeuse from 724 light-years gets
  a ninth of the light of a full Moon, as Jared Goldberg and Evan Bauer worked it out:
  https://www.astronomy.com/science/when-betelgeuse-goes-supernova-what-will-it-look-like-from-earth/
- The blue giant, SN 1987A, from day 900 on: https://arxiv.org/pdf/astro-ph/9707324
- The white dwarf, SN 2011fe, from day 450 on: https://arxiv.org/pdf/1701.07267
- The bare one, SN 2007gr, after day 400: a guess that goes on as before.
"""

import json
import sys
from pathlib import Path

DAYS = [0.12, 0.3, 1, 2, 3, 4.5, 5, 7, 10, 14, 18, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 105, 110, 115, 120, 130, 140, 150, 160, 180, 200, 250, 300, 350, 400, 450, 500, 550, 600, 700, 800, 900]
# Its name in the catalog, when it exploded (as a modified Julian date), and how bright it looked at its best
STARS = {
    'giant': ('SN1999em', 51474.7, 13.96),
    'blue': ('SN1987A', 46849.3, 2.96),
    'bare': ('SN2007gr', 54325.5, 12.92),
    'dwarf': ('SN2011fe', 55796.7, 10.0),
}


def measured(star, band, zero):
    """What was measured through one filter, as (day, magnitude)."""
    out = []
    for p in star.get('photometry', []):
        if p.get('band') != band or p.get('upperlimit') or p.get('model') or 'magnitude' not in p:
            continue
        at = p['time']
        at = float(at[0] if isinstance(at, list) else at)
        out.append(((at - 2400000.5 if at > 2400000 else at) - zero, float(p['magnitude'])))
    return sorted(out)


def around(rows, day):
    """The value of a straight line through what lies within a twentieth of its age. What is far off the others is left out."""
    wide = max(0.6, day * 0.05)
    close = [(t, m) for t, m in rows if abs(t - day) <= wide]
    if not close:
        return None
    middle = sorted(m for _, m in close)[len(close) // 2]
    close = [(t, m) for t, m in close if abs(m - middle) < 0.8]
    if len(close) < 3:
        return middle
    t0, m0 = (sum(x) / len(close) for x in zip(*close))
    spread = sum((t - t0) ** 2 for t, _ in close)
    slope = sum((t - t0) * (m - m0) for t, m in close) / spread if spread > 1e-6 else 0
    return m0 + slope * (day - t0)


for kind, (name, zero, best) in STARS.items():
    star = json.loads((Path(sys.argv[1]) / f'{name}.json').read_text())[name]
    v, b = measured(star, 'V', zero), measured(star, 'B', zero)
    print(f'{kind}: {name}, {len(v)} times in V, {len(b)} in B')
    for day in DAYS:
        green, blue = around(v, day), around(b, day)
        if green is not None:
            print(f'  day {day:g}: {green - best:.2f} down' + (f', B-V {blue - green:.2f}' if blue is not None else ''))
