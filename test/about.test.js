// There is something to say about everything that can be opened, and it reads like a sentence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as satellites from '../site/js/about/satellites.js';
import * as stars from '../site/js/about/stars.js';
import * as objects from '../site/js/about/objects.js';
import * as constellations from '../site/js/about/constellations.js';
import * as craft from '../site/js/about/craft.js';
import * as directory from '../site/js/about/directory.js';
import * as landmarks from '../site/js/about/landmarks.js';
import * as quakes from '../site/js/about/quakes.js';
import { MOVES, PLATES } from '../site/js/about/plates.js';
import * as volcanoes from '../site/js/about/volcanoes.js';
import * as icebergs from '../site/js/about/icebergs.js';
import * as cyclones from '../site/js/about/cyclones.js';
import * as exo from '../site/js/about/exo.js';
import { FIRES } from '../site/js/about/fires.js';
import * as liftoffs from '../site/js/about/liftoffs.js';
import * as ascent from '../site/js/about/ascent.js';
import { ROCKETS, UNKNOWN } from '../site/js/about/rockets.js';
import { ELSEWHERE, PORTS, portOfCode } from '../site/js/about/spaceports.js';
import { WORLDS } from '../site/js/about/worlds.js';
import { lightLeft } from '../site/js/about/light.js';
import { LOOPERS } from '../site/js/craft.js';
import { SITES } from '../site/js/dsn.js';
import { BODIES } from '../site/js/astro.js';
import { MOONS } from '../site/js/moons.js';
import { parseSesame } from '../site/js/feeds.js';
import { readName } from '../site/js/bergs.js';
import { volcanoesFrom } from '../site/js/volcanoes.js';
import { openList } from '../site/js/exo.js';
import { satelliteName } from '../site/js/words.js';
import { ODD, SHAPES, shapeOf } from '../site/js/rockets.js';
import { flightOf, loadOf, momentsOf } from '../site/js/ascent.js';
import { liftoffsFrom } from '../site/js/liftoffs.js';

const file = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url)),
  data = name => JSON.parse(file(`${name}.json`));

/** Whole sentences, typed properly, with nothing missing from the middle. */
function reads(text, whose) {
  assert.match(text, /^[“\d\p{Lu}].*[.”]$/su, `${whose}: ${text}`);
  assert.doesNotMatch(text, /undefined|null|NaN|Infinity|[—'"]| {2}|\.\./, `${whose}: ${text}`);
}
function describes({ text, facts }, whose) {
  assert.ok(text.length, `${whose} has a description`);
  for (const t of text) reads(t, whose);
  for (const [label, value] of facts.filter(Boolean)) {
    assert.match(label, /^\p{Lu}/u, whose);
    assert.ok(value !== undefined && value !== '', `${whose}: ${label}`);
    assert.doesNotMatch(String(value), /undefined|null|NaN|Infinity/, `${whose}: ${label} ${value}`);
  }
}
/** Every story belongs to something, so none is lost when a name changes. */
const allTold = (stories, names) => {
  for (const key of Object.keys(stories)) assert.ok(names.has(key), `nothing is called ${key}`);
};

test('every satellite has a description', () => {
  const list = data('satellites'),
    sorted = list.name.map(satellites.sort),
    lines = new Set(sorted.map(s => s.line));
  list.sorted = sorted;
  for (let i = 0; i < list.count; i++) reads(satellites.describe(list, i), list.name[i]);
  for (const { kind } of sorted) assert.ok(satellites.KINDS[kind]);
  assert.ok(lines.size > 0.8 * Math.max(...lines), 'most of the lines written by hand are in use');
});

test('satellites are sorted by what they do', () => {
  const kind = name => satellites.KINDS[satellites.sort(name).kind];
  assert.equal(kind('COSMOS 2433 [GLONASS-M]'), kind('NAVSTAR 43 (USA 132)'));
  assert.equal(kind('ONEWEB-0012'), kind('KUIPER-00008'));
  assert.notEqual(kind('TERRASAR-X'), kind('SKYTERRA 1'));
});

test('satellite names are spelled the way their makers spell them', () => {
  for (const [listed, name] of [
    ['COSMOS 2433 [GLONASS-M]', 'Cosmos 2433 (GLONASS-M)'],
    ['GRACE-FO 1', 'GRACE-FO 1'],
    ['ONEWEB-0012', 'OneWeb-0012'],
    ['COSMO-SKYMED 1', 'COSMO-SkyMed 1'],
    ["ES'HAIL 1", "Es'hail 1"],
    ['2023-085AD', '2023-085AD'],
    ['OUT OF THE BOX (OOTB)', 'Out of the Box (OOTB)'],
    ['KONDOR-FKA NO. 1', 'Kondor-FKA No. 1'],
  ])
    assert.equal(satelliteName(listed), name);
});

test('every star has a description', () => {
  const sky = file('stars.bin'),
    facts = file('starfacts.bin'),
    { names: letters, planets } = data('stardetails'),
    names = new Map(data('starnames')),
    letter = new Map(letters.map(([i, l, con]) => [i, `${l} ${con}`])),
    around = new Map(planets);
  assert.equal(facts.length, sky.length);
  const all = Array.from({ length: sky.length / 8 }, (_, i) => ({
    name: names.get(i),
    code: letter.get(i),
    planets: around.get(i),
    mag: sky.readInt16LE(i * 8 + 4) / 1000,
    ly: facts.readUInt16LE(i * 8) ? 2 ** (facts.readUInt16LE(i * 8) / 4000) : null,
    kind: facts[i * 8 + 2],
    size: facts[i * 8 + 3],
    hip: facts.readUInt32LE(i * 8 + 4),
  }));
  for (const [name, , , ly, mag, , kind, size] of data('neighbors')) all.push({ name, ly, mag, kind, size, hip: 0 });
  for (const s of all) describes(stars.describe(s), s.name ?? s.code ?? `HIP ${s.hip}`);
  const called = new Set(all.flatMap(s => [s.name, s.code, `HIP ${s.hip}`]));
  for (const told of [stars.STORY, stars.KNOWN, stars.GLARE]) allTold(told, called);
  const { ly } = all.find(s => s.name === 'Sirius');
  assert.ok(Math.abs(ly - 8.6) < 0.05);
});

test('every nebula, cluster and galaxy has a description', () => {
  const list = data('objects');
  for (const o of list) describes(objects.describe(o), o[0]);
  allTold(objects.STORY, new Set(list.flatMap(o => [o[0], o[1]])));
});

test('every constellation has a description', () => {
  const list = data('constellations'),
    ids = new Set(list.map(c => c.id));
  assert.equal(ids.size, 88); // the Serpent is listed twice, because it is in two pieces
  for (const c of list) describes(constellations.describe(c, { brightest: 'One of them', lat: 31 }), c.name);
  allTold(constellations.STORY, ids);
  assert.equal(constellations.bestMonth(84), 'January'); // Orion
  assert.equal(constellations.bestMonth(283), 'August'); // Sagittarius
});

test('every spacecraft, antenna site and world has a description', () => {
  const fleet = [...data('spacecraft').craft, ...LOOPERS];
  for (const { key, name, what } of fleet) {
    reads(craft.STORY[key], name);
    reads(what, name);
  }
  allTold(craft.STORY, new Set(fleet.map(c => c.key)));
  for (const key in SITES) for (const text of craft.SITE[key]) reads(text, key);
  for (const key in BODIES) describes({ ...WORLDS[key], text: [WORLDS[key].text].flat() }, key);
  allTold(WORLDS, new Set(Object.keys(BODIES)));
  for (const key of ['moon', ...Object.keys(MOONS)]) reads(`${WORLDS[key].line}.`, key); // a line in a list has no full stop
  for (const { unseen } of Object.values(WORLDS)) if (unseen) reads(unseen, unseen);
});

test('every place with a name has a description', () => {
  const says = m => {
    const { what, text } = landmarks.describe(m);
    assert.match(what, /^\p{Lu}[^.]*$/u, m.name);
    describes({ text, facts: [] }, `${m.name} (${m.world})`);
  };
  const names = data('names');
  for (const [world, list] of Object.entries(names)) for (const [name, code, , , km] of list) says({ world, name, code, km });
  for (const [name, , , km] of data('letters')) says({ world: 'moon', name, near: landmarks.neighborOf(name), code: 'AA', km });
  for (const [name, region, country, , , , people] of data('places')) says({ world: 'earth', name, region, country, people });
  for (const [name, , , km, what, text] of landmarks.EARTH) says({ world: 'earth', name, km, what, text });
  for (const [world, list] of Object.entries(landmarks.LANDINGS))
    for (const [name, lat, lon, landed, text, key] of list) {
      says({ world, name, landed, text });
      assert.ok(Math.abs(lat) < 90 && Math.abs(lon) <= 180, name);
      assert.ok(Date.parse(landed) > Date.parse('1959-01-01') && Date.parse(landed) < Date.now(), name);
      if (key) assert.ok(craft.STORY[key], key);
    }
  for (const [world, stories] of Object.entries(landmarks.SIGHTS)) allTold(stories, new Set(names[world].map(n => n[0])));
  assert.equal(landmarks.neighborOf('Gerard Q Inner'), 'Gerard');
  assert.equal(landmarks.inEnglish({ world: 'moon', code: 'ME', name: 'Mare Imbrium' }), 'Sea of Rains');
  assert.equal(landmarks.inEnglish({ world: 'mars', code: 'PL', name: 'Hellas Planitia' }), null);
});

test('light left the stars in the right year', () => {
  assert.equal(lightLeft(36.5, 2026.98), 'In 1990, the year the Hubble telescope was launched');
  for (let ly = 1; ly < 1e10; ly *= 1.01) {
    const said = lightLeft(ly, 2026.98),
      [, when, bc] = said.match(/^(?:In|Around) ([\d,]+)( BC)?\b/) ?? [],
      year = when && when.replace(',', '') * (bc ? -1 : 1);
    assert.doesNotMatch(when ?? '', /^\d,/, 'a year of four digits has no comma');
    if (year) assert.ok(Math.abs(2026.98 - ly - year) <= Math.max(1, ly * 0.03), `${ly.toFixed(1)} light-years: ${said}`);
    assert.doesNotMatch(said, /undefined|NaN/);
  }
});

test('the astronomers’ directory is read correctly', () => {
  // The example in its manual: https://vizier.cds.unistra.fr/doc/sesame.htx
  const found = parseSesame(
    [
      '# hd 224891 #Q2445867',
      '#=S=Simbad: 1 #1',
      '%@ 2516',
      '%C.0 *',
      '%J 0.39988458 +72.23661528 (8) = 00:01:35.97 +72:14:11.8',
      '%J.E [0.44 0.42 90] A 2007A&A...474..653V',
      '%P -5.80 -13.02 [0.50 0.45 90] A 2007A&A...474..653V',
      '%X 5.07 [0.70] A 1997A&A...323L..49P',
      '%V v -13.32 B [0.22] 2005A&A...430..165F',
      '%S K0 D ~',
      '%I.0 HD 224891',
    ].join('\n'),
    'hd 224891',
  );
  assert.equal(found.name, 'HD 224891');
  assert.equal(found.type, '*');
  assert.equal(found.parallax, 5.07);
  assert.equal(found.z, null);
  assert.ok(Math.abs(found.dec - 72.2366) < 1e-3);
  describes(directory.describe(found), found.name);
  assert.equal(parseSesame('#! nothing found', 'x'), null);
});

test('every great earthquake, wave, layer and plate has a description', () => {
  for (const { id, ms, mag, lat, lon, deep, name, off, line, text } of quakes.GREAT) {
    describes({ text, facts: [['Place', name]] }, id);
    reads(line, id);
    assert.match(id, /^[a-z]+-\d{4}$/);
    assert.equal(new Date(ms).getUTCFullYear(), +id.slice(-4), id);
    assert.ok(mag >= 8 && Math.abs(lat) < 90 && Math.abs(lon) < 180 && deep > 0 && deep < 700 && off, id);
  }
  for (const [name, text] of Object.values(quakes.WAVES)) reads(text, name);
  for (const [name, , text] of quakes.LAYERS) reads(text, name);
  for (const text of quakes.SHADOW) reads(text, 'the shadow');
  const { plates } = data('plates');
  for (const [code, { at, text }] of Object.entries(PLATES)) {
    assert.ok(at ? Math.abs(at[0]) < 90 && Math.abs(at[1]) <= 180 : text, code);
    for (const t of text ?? []) reads(t, code);
  }
  for (const [code, [name, area]] of Object.entries(plates)) {
    reads(`${name}.`, code);
    if (area > 1.6) assert.ok(PLATES[code]?.text && PLATES[code].at, `${name} is large enough to have a story`);
  }
  allTold(PLATES, new Set(Object.keys(plates)));
  assert.equal(MOVES.length, 3);
});

test('every volcano has a description', () => {
  const list = volcanoesFrom(data('volcanoes')),
    numbers = new Set(list.map(v => String(v.number))),
    { STORIES, ALSO, FAMOUS, FORMS, WHY } = volcanoes;
  for (const v of list) {
    const [name = null, story] = STORIES[v.number] ?? [],
      { what, text } = volcanoes.describe({ ...v, story });
    assert.match(what, /^Volcano (under the sea )?(in|on) \S[^.]*$/, v.name);
    describes({ text, facts: [] }, name ?? v.name);
  }
  for (const some of [STORIES, ALSO, Object.fromEntries(FAMOUS.map(n => [n, 1]))]) allTold(some, numbers);
  for (const text of [...WHY, ...FORMS.map(f => f[1]).filter(Boolean)]) reads(text, 'volcanoes');
});

test('storms, icebergs and fires have something to say', () => {
  for (const { key, line, text, days } of cyclones.GREAT) for (const t of [line, ...text, ...Object.values(days)]) reads(t, key);
  for (const { days } of cyclones.GREAT) for (const line of Object.values(days)) assert.ok(line.length < 60, `too long to be written over the picture: ${line}`);
  for (const t of [...cyclones.STORMS, ...cyclones.MEANS]) reads(t, 'storms');
  assert.equal(cyclones.MEANS.length, 6); // a tropical storm, and five steps of the scale
  for (const [name, text] of Object.entries(icebergs.STORIES)) {
    assert.ok(readName(name), name);
    reads(text, name);
  }
  for (const t of [...icebergs.ICE, ...icebergs.NAMES]) reads(t, 'icebergs');
  for (const [area, like] of [[3037, 'a little larger than Samoa'], [1151, 'about as large as Hong Kong'], [20, 'less than half the size of the city of Paris'], [9000, 'twice the size of the island of Mallorca']]) assert.equal(icebergs.compare(area), like);
  for (const t of FIRES) reads(t, 'fires');
});

test('every planet of another star has a description, and so does every star that has some', () => {
  const list = openList(data('exoplanets'), Object.fromEntries(data('constellations').map(c => [c.id, c.of])), exo.NAMES);
  assert.ok(list.planets.length > 6400 && list.systems.length > 4800);
  for (const p of list.planets) {
    const { text, found, basis, facts } = exo.describePlanet(p);
    describes({ text: [...text, ...found, basis], facts }, p.name);
    for (const line of [exo.headline(p), exo.inShort(p), exo.nextTo(p, 'earth'), exo.nextTo(p, 'jupiter')]) reads(line, p.name);
    if (!p.lost) reads(exo.itsSun(p), p.name); // of a few, nobody knows how far away it is
    assert.match(exo.called(p), /^\p{Lu}[^.]+$/u, p.name);
  }
  for (const s of list.systems) {
    const { text, sun, facts } = exo.describeSystem(s);
    describes({ text: [...text, ...sun], facts }, s.name);
    reads(exo.headline(s), s.name);
    assert.ok(exo.sunCalled(s.star), s.name);
  }
  // Whatever we wrote about one of them is about one that is still in the list, and so are the names that people voted for.
  for (const key of exo.TOLD) assert.ok(list.byKey.has(key), `nothing is called ${key}`);
  assert.equal(list.planets.filter(p => p.given).length, Object.keys(exo.NAMES).length);
  for (const [name, title, text] of Object.values(exo.MAPS)) {
    reads(text, name);
    assert.match(title, /^[a-z]/, name);
  }
  for (const [, line] of [...exo.TRIPS, ...exo.MILESTONES]) reads(line, 'planets');
  for (const [, , line] of exo.records(list)) reads(line, 'records');
});

test('every rocket and every spaceport has a description', () => {
  for (const [list, what] of [[ROCKETS, 'rockets'], [PORTS, 'spaceports']]) {
    assert.equal(new Set(list.map(r => r.key)).size, list.length, `two ${what} have the same name in an address`);
    for (const { key, name, line, text, from, country } of list) {
      assert.match(key, /^[a-z0-9-]+$/);
      assert.ok(name && (from ?? country), key);
      reads(line, key);
      assert.ok(line.length <= 62, `${key}: ${line.length} characters are too many for the picture`);
      for (const t of text) reads(t, key);
    }
  }
  reads(UNKNOWN, 'any other rocket');
  for (const t of Object.values(ELSEWHERE)) reads(t, 'a satellite from elsewhere');
  // All that are on the list fit one, and all satellites came from a place that we know, or in some other way.
  const file = data('liftoffs');
  for (const { name } of Object.values(file.rockets)) assert.ok(ROCKETS.some(r => r.is.test(name)), name);
  for (const code of new Set(data('satellites').site)) assert.ok(!code || portOfCode(code) || ELSEWHERE[code], code);
  // Some names begin alike, and must not take each other's place.
  const called = name => ROCKETS.find(r => r.is.test(name)).key;
  assert.deepEqual(['Falcon 9 Block 5', 'Falcon Heavy', 'Long March 6A', 'Long March 6C', 'Long March 7A', 'Long March 12', 'Kii-based Advanced & Instant ROcket System'].map(called), ['falcon-9', 'falcon-heavy', 'long-march-6a', 'long-march-6c', 'long-march-7a', 'long-march-12', 'kairos']);
});

test('every launch has something to say', () => {
  const { cargoOf, isSecret, orbitOf, stepsOf, deckOf, titleOf, tidy } = liftoffs,
    file = data('liftoffs');
  for (const l of file.launches) {
    const title = titleOf(l.name, 'Falcon 9');
    assert.ok(title && !/TBD|Unknown|\?$/.test(title), title);
    const own = cargoOf(l.name, l.about);
    if (own) reads(own, l.name);
    assert.ok(own || l.about, l.name);
    if (l.about) assert.doesNotMatch(tidy(l.about), /['"]| \* /, l.name);
    if (l.orbit !== 'N/A') reads(orbitOf(l.orbit)[1], l.orbit);
    const steps = stepsOf(l.plan);
    assert.equal(new Set(steps.map(s => s[1])).size, steps.length, `${l.name} says the same twice`);
    assert.ok(steps.every(([t], i) => !i || t >= steps[i - 1][0]), l.name);
    if (l.plan) assert.ok(steps.some(([t, words]) => t === 0 && words === 'It leaves the ground'), l.name);
    for (const { on } of l.stages ?? []) if (on && on !== 'Unknown') assert.match(deckOf(on), /^(on|in) /);
  }
  assert.equal(titleOf('Unknown Payload', 'Long March 2C'), 'Long March 2C');
  assert.equal(titleOf('Kosmos (Unknown Payload)', ''), 'Kosmos');
  assert.equal(titleOf('SatNet LEO Group TBD?', ''), 'SatNet LEO');
  assert.equal(titleOf('Geely Constellation Group 07?', ''), 'Geely Constellation Group 07');
  assert.equal(titleOf('Flight Two', 'Eris'), 'Eris, flight two');
  assert.equal(isSecret('Unknown Payload'), true);
  assert.equal(tidy('Two: * SpaceX\'s "one" * another - small'), 'Two: SpaceX’s “one”, another, small');
  // Starship stops its engines just short of an orbit, and lights them again. All others are in orbit then.
  const ship = stepsOf(file.launches.find(l => l.slug.includes('starship-flight-16')).plan).map(s => s[1]);
  assert.ok(ship.some(w => /short of an orbit/.test(w)) && ship.some(w => /now it is in orbit/.test(w)) && !ship.some(w => /^The engine stops/.test(w)));
});

test('there is something to say while a rocket climbs, about each of its parts, and about what it burns', () => {
  const { list } = liftoffsFrom(data('liftoffs'), PORTS),
    { FASTER, FIRE, HIGHER, HONESTLY, firesOf, partsOf, tellMoments, tellReady } = ascent;
  for (const key of Object.keys(SHAPES).filter(key => !ODD.has(key))) {
    const { is, name } = ROCKETS.find(r => r.key === key),
      launches = list.filter(l => is.test(l.rocket.name));
    for (const l of [null, ...launches.slice(-6)]) {
      const { many, ship } = loadOf(l?.name ?? '', l?.ship),
        flight = flightOf(shapeOf(key, l?.rocket ?? { name }, ship), { record: l?.rocket, plan: l?.plan, many }),
        landing = l?.stages?.[0]?.lands ? liftoffs.deckOf(l.stages[0].on) : null,
        whose = `${key}, ${l?.name ?? 'any launch'}`,
        told = { key, flight, l, landing },
        moments = tellMoments(momentsOf(flight), told);
      assert.ok(moments.length >= 7, whose);
      for (const m of moments) {
        reads(m.says, whose);
        assert.ok(m.says.length <= 62, `${whose}: “${m.says}” is too long for the picture`);
        for (const t of [m.text].flat()) reads(t, whose);
        assert.match(m.name, /^\p{Lu}[^.]*[^.,]$/u, whose);
        assert.ok(m.short.length <= 13, `${whose}: “${m.short}” is too long for the strip`);
      }
      assert.equal(new Set(moments.map(m => m.name)).size, moments.length, `${whose} says the same twice`);
      const ready = tellReady(flight);
      reads(ready.text, whose);
      const parts = partsOf(flight, told);
      for (const p of flight.pieces) if (key !== 'starship' || p.part !== 'second') assert.ok(parts[p.part], `${whose}: nothing is said about “${p.part}”`);
      for (const [part, { name, text }] of Object.entries(parts)) {
        reads(text, `${whose}, ${part}`);
        assert.match(name, /^\p{Lu}[^.]*$/u, whose);
      }
      for (const [name, text] of firesOf(flight.shape)) {
        assert.ok(name, whose);
        reads(text, whose);
      }
    }
  }
  assert.equal(Object.keys(FIRE).length, 7);
  for (const list of [HIGHER, FASTER]) assert.ok(list.every(([from, words], i) => (!i || from > list[i - 1][0]) && /^\p{Lu}[^.]*$/u.test(words)));
  for (const [key, words] of Object.entries(HONESTLY)) if (typeof words === 'string') reads(words, key);
});
