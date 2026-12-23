#!/usr/bin/env python3
"""Packs the paths of a few great hurricanes of the Atlantic. Run it once; the result is committed.

    python3 -I tools/make-cyclones.py storms.rda

storms.rda is from https://github.com/tidyverse/dplyr/tree/main/data: the hurricane database of the US National Hurricane Center
(https://www.nhc.noaa.gov/data/#hurdat), which is in the public domain. Needs pandas and pyreadr. The rest of the great storms in
site/js/about/cyclones.js come from other oceans, or are too new for this table: tools/sources/cyclones.mjs asks for those.

cyclones.json has { paths: { name-year: [[time in ms, latitude, longitude, wind in knots], …] } }, oldest first.
"""
import calendar, json, os, sys

import pyreadr

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data', 'cyclones.json')
WANTED = [('Katrina', 2005), ('Irma', 2017), ('Dorian', 2019), ('Milton', 2024)]

storms = next(iter(pyreadr.read_r(sys.argv[1]).values()))
paths = {}
for name, year in WANTED:
    rows = storms[(storms.name == name) & (storms.year == year)]
    paths[f'{name.lower()}-{year}'] = [[calendar.timegm((year, int(r.month), int(r.day), int(r.hour), 0, 0)) * 1000, round(r.lat, 1), round(r.long, 1), int(r.wind)]
                                       for r in rows.itertuples() if r.hour % 6 == 0]
with open(OUT, 'w') as f:
    json.dump({'from': 'NOAA', 'at': '2026-07-01T00:00:00.000Z', 'paths': paths}, f, separators=(',', ':'))
print({k: len(v) for k, v in paths.items()}, os.path.getsize(OUT) // 1024, 'KB')
