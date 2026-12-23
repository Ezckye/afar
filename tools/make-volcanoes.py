#!/usr/bin/env python3
"""Packs the Smithsonian's list of the volcanoes that have erupted in the last 12,000 years. Run it once; the result is committed.

    python3 -I tools/make-volcanoes.py <folder with volcanoes.rda and eruptions.rda>

Both files are from the R package "volcanoes" by Chester Ismay (https://github.com/moderndive/volcanoes), a copy of the database of the
Global Volcanism Program, Smithsonian Institution (https://volcano.si.edu/), which gives it away (CC0). Needs pandas and pyreadr.

volcanoes.json       [number, name, where, latitude, longitude, meters above the sea, kind, last eruption, its largest known eruption on
                     the scale of 0 to 8 (from 3 up), and the year of that one]. Years before Christ are negative. The kinds are explained
                     in site/js/about/volcanoes.js.
volcano-texts.json   { number: the first few sentences of what the Smithsonian says about it }
"""
import json, os, re, sys, unicodedata

import pandas as pd
import pyreadr

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'data')
KINDS = {'stratovolcano': 0, 'shield': 1, 'caldera': 2, 'volcanic field': 3, 'complex': 4, 'compound': 4, 'fissure': 5, 'crater rows': 5, 'pyroclastic': 6,
         'cone': 6, 'lava cone': 6, 'lava dome': 7, 'maar': 8, 'tuff': 8, 'explosion': 8}
# Many volcanoes are far from the country that they belong to, so these parts of the world have a name of their own.
PARTS = {'Hawaiian-Emperor': 'Hawaii', 'Alaska Peninsula': 'Alaska', 'Wrangell': 'Alaska', 'Northern Alaska': 'Alaska', 'Queen Charlotte': 'Alaska',
         'Northeast Pacific Rifts': 'the Pacific, off the coast of North America', 'Reunion': 'Réunion', 'Society Islands': 'French Polynesia',
         'Austral-Cook': 'the South Pacific', 'Amsterdam': 'the southern Indian Ocean', 'Crozet': 'the southern Indian Ocean',
         'Kerguelen': 'the southern Indian Ocean', 'Marion': 'the southern Indian Ocean', 'Pitcairn': 'the South Pacific',
         'South Sandwich': 'the South Sandwich Islands', 'Southern Atlantic': 'the South Atlantic', 'Azores': 'the Azores',
         'Central Mid-Atlantic': 'the Atlantic', 'Madeira': 'Madeira', 'Canary': 'the Canary Islands', 'Galapagos': 'the Galápagos Islands',
         'Northern Galapagos': 'the Galápagos Islands', 'Central Kamchatka': 'Kamchatka, Russia', 'Eastern Kamchatka': 'Kamchatka, Russia',
         'Kuril': 'the Kuril Islands', 'Baikal': 'Siberia', 'Andaman': 'the Andaman Islands', 'Salas y': 'the South Pacific', 'Arctic Ridge': 'the Arctic Ocean',
         'Northern East Pacific': 'the Pacific', 'Southern East Pacific': 'the South Pacific', 'Pacific-Antarctic': 'the South Pacific',
         'Northern Kermadec': 'the sea north of New Zealand', 'Middle Kermadec': 'the sea north of New Zealand', 'Southern Kermadec': 'the sea north of New Zealand'}
SHARED = {('United States', 'Aleutian Ridge'): 'the Aleutian Islands', ('Russia', 'Aleutian Ridge'): 'the Commander Islands',
          ('United States', 'Mariana'): 'the Mariana Islands', ('United States', 'Samoan'): 'American Samoa', ('United States', 'Northern Cordilleran'): 'Alaska',
          ('France', 'Lesser Antilles'): 'the Caribbean', ('France', 'Madagascar'): 'Mayotte'}
COUNTRIES = {'Burma (Myanmar)': 'Myanmar', 'Turkiye': 'Turkey', 'DR Congo': 'the Democratic Republic of the Congo', 'United States': 'the United States',
             'Philippines': 'the Philippines', 'Solomon Islands': 'the Solomon Islands', 'Union of the Comoros': 'the Comoros', 'Cabo Verde': 'Cape Verde',
             'Netherlands': 'the Caribbean', 'United Kingdom': 'Montserrat', 'Japan - administered by Russia': 'the Kuril Islands',
             'France - claimed by Vanuatu': 'the Pacific, near Vanuatu'}
NAMED = {'Pelee': 'Martinique', 'Soufriere Guadeloupe': 'Guadeloupe', 'Ascension': 'Ascension Island', 'Tristan da Cunha': 'Tristan da Cunha',
         'Jan Mayen': 'Jan Mayen', 'Bouvet': 'Bouvet Island', 'Easter Island': 'Easter Island'}
ENOUGH = 430  # letters


def where(v):
    if v.volcano_name in NAMED:
        return NAMED[v.volcano_name]
    # Some of their regions reach farther than the islands they are named after.
    if v.country == 'Japan':
        return 'Japan'
    if v.country == 'Russia' and v.subregion.startswith('Kuril') and v.latitude > 51:
        return 'Kamchatka, Russia'
    if v.country == 'United States' and v.subregion.startswith('Aleutian') and -163.2 < v.longitude < 0:
        return 'Alaska'
    for (country, part), name in SHARED.items():
        if v.country == country and v.subregion.startswith(part):
            return name
    for part, name in PARTS.items():
        if v.subregion.startswith(part):
            return name
    if v.country in COUNTRIES:
        return COUNTRIES[v.country]
    countries = [COUNTRIES.get(c, c) for c in v.country.split('-')]
    return ', '.join(countries[:-1]) + ' and ' + countries[-1] if len(countries) > 1 else countries[0]


def plain(word):
    return unicodedata.normalize('NFKD', word).encode('ascii', 'ignore').decode()


def named(name, text, russian=False):
    """The list puts what a name is known by first: “Fournaise, Piton de la”, and leaves out the accents, but the text beside it has them."""
    accents = {plain(w): w for w in re.findall(r'\w{4,}', text) if w != plain(w) and w[0].isupper()}
    accents.pop('Ascension', None)  # the text gives its Portuguese name
    known, _, start = name.partition(', ')
    out = start + ('' if start.endswith(("'", '-')) else ' ') + known if start else known
    out = re.sub(r'\w+', lambda m: accents.get(m[0], m[0]), out)
    first, second = re.fullmatch(r'(.*?)(?: [\[(](.*)[\])])?', out).groups()  # a few have two names, as on the Kuril Islands
    out = second if second and russian else first
    return re.sub('^(North|South)ern EPR', 'East Pacific Rise', out).replace("'", '’')


def beginning(text):
    """As many whole sentences as fit, and at least one."""
    text, out = re.sub(r'\s+', ' ', text).strip(), ''
    for a, b in ((r'"([^"]*)"', r'“\1”'), ("'", '’'), (r'\bkm2\b', 'km²'), (r'\bkm3\b', 'km³'), (r' ?\+/- ?', ' ± ')):
        text = re.sub(a, b, text)
    for sentence in re.split(r'(?<=[a-z0-9)’”][a-z0-9)’”][.])\s+(?=[A-Z])', text):
        if out and len(out) + len(sentence) > ENOUGH:
            break
        out = f'{out} {sentence}'.strip()
    return out


def main():
    volcanoes, eruptions = (next(iter(pyreadr.read_r(os.path.join(sys.argv[1], name + '.rda')).values())) for name in ('volcanoes', 'eruptions'))
    whole = lambda x: None if pd.isna(x) else int(x)
    largest = {int(n): (int(e.vei), whole(e.start_year)) for n, e in eruptions[eruptions.vei.notna()].sort_values(['vei', 'start_year']).groupby('volcano_number').tail(1).set_index('volcano_number').iterrows()}
    rows, texts = [], {}
    for v in volcanoes.sort_values('volcano_number').itertuples():
        number, kind = int(v.volcano_number), str(v.primary_volcano_type).lower()
        size, year = largest.get(number, (0, None))
        rows.append([number, named(v.volcano_name, v.geological_summary, 'Russia' in v.country), where(v), round(v.latitude, 3), round(v.longitude, 3), whole(v.elevation),
                     next((k for name, k in KINDS.items() if kind.startswith(name)), 9), whole(v.last_eruption_year), *([size, year] if size >= 3 else [])])
        texts[number] = beginning(v.geological_summary)
    for name, data in (('volcanoes', {'volcanoes': rows}), ('volcano-texts', texts)):
        path = os.path.join(OUT, name + '.json')
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{name}: {len(texts)} volcanoes, {os.path.getsize(path) / 1024:.0f} KB')


main()
