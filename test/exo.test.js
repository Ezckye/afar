import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  openList, spellOut, whereIs, pathOf, nextCrossing, crossings, crossingTime, offBy, dimmed, share, zoneOf, inZone, likeEarth, densityOf, squeezeOf, paceFor, wobbleOf, comingAt,
} from '../site/js/exo.js';
import { pack } from '../tools/sources/exoplanets.mjs';
import { AU, DAY, SUN_R } from '../site/js/astro.js';
import { cross, dot, len, sub, unit } from '../site/js/math.js';
import { exoLayer } from '../site/js/scene/exo.js';

const read = name => JSON.parse(readFileSync(new URL(`../site/data/${name}`, import.meta.url))),
  of = Object.fromEntries(read('constellations.json').map(c => [c.id, c.of])),
  exo = openList(read('exoplanets.json'), of),
  at = key => exo.byKey.get(key),
  near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what ?? ''} ${a} is not within ${off} of ${b}`);

test('the archive’s table becomes a list of stars, nearest first, with their planets from the inside out', () => {
  const row = o => ({ pl_name: '', hostname: '', pl_letter: '', sy_snum: '1', cb_flag: '0', tran_flag: '0', pl_controv_flag: '0', discoverymethod: 'Transit', disc_year: '2020', disc_facility: 'A', pl_orbper: '', pl_nobs_jwst_tran: '0', pl_nobs_jwst_e: '0', pl_nobs_jwst_pc: '0', st_lum: '', hip_name: '', ...o }),
    list = pack([
      row({ hostname: 'Far', pl_name: 'Far b', pl_letter: 'b', sy_dist: '100', pl_orbper: '3', tran_flag: '1', st_lum: '1' }),
      row({ hostname: 'Near', pl_name: 'Near c', pl_letter: 'c', sy_dist: '10', pl_orbsmax: '2', discoverymethod: 'Imaging', hip_name: 'HIP 77' }),
      row({ hostname: 'Near', pl_name: 'Other b', pl_letter: 'b', sy_dist: '10', pl_orbsmax: '1', pl_nobs_jwst_e: '3', pl_tranmid: '2459000.5' }),
    ]);
  assert.deepEqual(list.methods, ['Transit', 'Imaging']);
  assert.deepEqual(list.stars.map(s => s[0]), ['Near', 'Far']);
  assert.equal(list.stars[0][3], 32.616);
  assert.equal(list.stars[0][10], 77);
  assert.equal(list.stars[1][7], 10);
  assert.deepEqual(list.stars[0].at(-1).map(p => p[0]), ['=Other b', 'c']);
  assert.equal(list.stars[0].at(-1)[0][12], 9000.5);
  assert.equal(list.stars[0].at(-1)[0].at(-1), 3);
  assert.deepEqual(list.stars[1].at(-1)[0], ['b', 2020, 0, 0, 1, 3]);
});

test('names are spelled out, and each star and planet has an address of its own', () => {
  assert.deepEqual(spellOut('bet Pic', of), { name: 'β Pictoris', typed: 'beta Pictoris' });
  assert.deepEqual(spellOut('gam1 Leo', of), { name: 'γ¹ Leonis', typed: 'gamma1 Leonis' });
  assert.deepEqual(spellOut('55 Cnc', of), { name: '55 Cancri', typed: '55 Cancri' });
  assert.equal(spellOut('TRAPPIST-1', of).name, 'TRAPPIST-1');
  for (const key of ['trappist-1/e', '51-pegasi/b', 'beta-pictoris/b', 'kepler-90/i', 'pi-mensae/c', 'barnards-star/b', 'proxima-centauri/b', 'toi-2267/b', 'toi-2267-b/d']) assert.ok(at(key), key);
  assert.equal(at('kepler-90').planets.length, 8);
  assert.equal(new Set(exo.systems.map(s => s.key)).size, exo.systems.length);
  assert.equal(new Set(exo.planets.map(p => p.key)).size, exo.planets.length);
  assert.ok(exo.planets.every(p => /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(p.key)), exo.planets.find(p => !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(p.key))?.key);
});

test('every planet has somewhere to be', () => {
  const now = Date.UTC(2026, 11, 24);
  for (const p of exo.planets) {
    const v = whereIs(p, now);
    assert.ok(v.every(Number.isFinite), p.name);
    assert.ok(len(v) >= p.au * (1 - p.ecc) * 0.999 && len(v) <= p.au * (1 + p.ecc) * 1.001, p.name);
    assert.ok(p.days > 0 && p.year > 1990 && p.how, p.name);
  }
});

test('planets keep to Kepler’s laws', () => {
  const p = at('hd-80606/b'), // it falls in from 0.88 to 0.03 of the Earth's distance
    path = pathOf(p, 720),
    far = path.map(len);
  near(Math.min(...far), p.au * (1 - p.ecc), 1e-3);
  near(Math.max(...far), p.au * (1 + p.ecc), 1e-3);
  // It sweeps over as much in one day as in any other.
  const swept = [0, 11, 40, 77].map(d => len(cross(whereIs(p, d * DAY), whereIs(p, d * DAY + 1e5))));
  for (const s of swept) near(s / swept[0], 1, 0.02);
  assert.ok(len(sub(whereIs(p, 0), whereIs(p, p.days * DAY))) < 1e-6);
  // All of a path lies in one plane, which is square to `z`, and `x` points toward us as far as that goes.
  const s = at('trappist-1'),
    { x, y, z, us } = s.axes;
  near(dot(x, y), 0, 1e-12);
  near(dot(cross(x, y), z), 1, 1e-12);
  assert.ok(dot(x, us) > 0.99);
  for (const q of pathOf(s.planets[3], 12)) near(dot(unit(q), z), 0, 0.01);
});

test('they cross their stars when astronomers say so', () => {
  const at0 = Date.parse('2019-06-28T00:00Z'),
    e = at('trappist-1/e');
  // HD 209458 b was the first seen to cross. Its ephemeris: BJD 2452826.628521 + 3.52474859 n (Knutson 2007).
  const p = at('hd-209458/b'),
    t = nextCrossing(p, at0),
    n = (t / DAY + 2440587.5 - 2452826.628521) / 3.52474859;
  near(n, Math.round(n), 2e-3);
  near(crossingTime(p) / 36e5, 3.07, 0.25); // hours
  near(crossingTime(e) / 6e4, 56, 3); // minutes
  near(crossingTime(at('hd-80606/b')) / 36e5, 11.9, 1);
  near(share(p) ** 2, 0.0146, 0.002);
  assert.equal(crossings(e, at0, at0 + 30.6 * DAY).length, 5);
  assert.ok(offBy(p, t) < offBy(p, t + 1e4 * DAY));
  let some = 0;
  for (const q of exo.planets) {
    const when = nextCrossing(q, at0);
    if (when === null) continue;
    some++;
    assert.ok(when >= at0 && when - at0 <= q.days * DAY * 1.0001, q.name);
    assert.ok(dimmed(q, when) > 0, `${q.name} is not in front`);
    assert.equal(dimmed(q, when + (q.days * DAY) / 2.2), 0, `${q.name} is still in front`);
  }
  assert.ok(some > 4000);
  assert.equal(nextCrossing(at('51-pegasi/b'), at0), null);
});

test('the seven planets of TRAPPIST-1 take as long to cross it as others have measured', () => {
  // In minutes, from table 5 of Agol and others, 2021: https://arxiv.org/abs/2010.01074
  const minutes = { b: 36.06, c: 42.03, d: 48.87, e: 55.76, f: 62.85, g: 68.24, h: 76.16 };
  for (const [letter, long] of Object.entries(minutes)) near(crossingTime(at(`trappist-1/${letter}`)) / 6e4 / long, 1, 0.007, letter);
});

test('stars sway as fast as others have measured', () => {
  const around = { star: { mass: 1 }, tilt: Math.PI / 2 },
    // Weight next to the Earth, days in a year, how far from round the path is, and meters a second: https://en.wikipedia.org/wiki/Doppler_spectroscopy
    ours = { Jupiter: [317.8, 4332.6, 0.048, 12.4], Saturn: [95.2, 10759, 0.054, 2.75], Neptune: [17.15, 60190, 0.009, 0.281], Earth: [1, 365.25, 0.017, 0.089] };
  for (const [name, [weight, days, ecc, speed]] of Object.entries(ours)) near(wobbleOf({ weight, days, ecc, system: around }) / speed, 1, 0.01, name);
  near(wobbleOf(at('51-pegasi/b')), 55.9, 0.3);
  near(wobbleOf(at('gliese-581/c')), 3.18, 0.15);
  // It comes and goes once a year, by as much each way.
  const s = at('51-pegasi'),
    all = Array.from({ length: 200 }, (_, i) => comingAt(s, (i / 200) * s.planets[0].days * DAY));
  near(Math.max(...all), 56, 0.8);
  near(Math.min(...all), -56, 0.8);
});

test('a planet gets as much light as its star gives off', () => {
  // The archive takes both from different papers, and some of those are plainly wrong.
  for (const p of exo.planets) {
    if (p.system.star.dead === 'pulsar') continue; // which hardly gives off any
    assert.ok(p.light > 0 && Number.isFinite(p.light), p.name);
    if (!p.lightKnown || !p.system.star.light) continue;
    const times = (p.light * p.au ** 2) / p.system.star.light;
    assert.ok(times > 0.5 && times < 2, `${p.name} gets ${times} times too much`);
  }
});

test('a crossing dims the star gently at first, and most in the middle', () => {
  const p = at('hd-209458/b'),
    t = nextCrossing(p, 0),
    long = crossingTime(p),
    at_ = part => dimmed(p, t + part * long);
  assert.equal(at_(-0.52), 0);
  assert.ok(at_(-0.48) > 0 && at_(-0.48) < at_(-0.4) && at_(-0.4) < at_(0));
  near(at_(-0.3), at_(0.3), 1e-4);
});

test('the zone where water could stay liquid', () => {
  // For the Sun, from Kopparapu and others: 0.75 to 1.77 times as far as we are.
  const [from, to] = zoneOf({ kelvin: 5780, light: 1 });
  near(from, 0.75, 0.01);
  near(to, 1.77, 0.01);
  assert.ok(['trappist-1/e', 'proxima-centauri/b', 'toi-700/d', 'kepler-452/b'].every(k => inZone(at(k))));
  assert.ok(['51-pegasi/b', 'trappist-1/b', '55-cancri/e'].every(k => !inZone(at(k))));
  assert.equal(zoneOf(at('psr-b1257+12').star), null);
});

test('what kind of world each is', () => {
  const kind = { 'hd-209458/b': 'giant', 'kepler-16/b': 'giant', 'k2-18/b': 'cloudy', 'gj-1214/b': 'cloudy', 'trappist-1/e': 'rocky', '55-cancri/e': 'rocky', 'kepler-10/b': 'rocky', 'psr-b1257+12/c': 'rocky' };
  for (const [key, want] of Object.entries(kind)) assert.equal(at(key).kind, want, key);
  assert.ok(at('55-cancri/e').molten && at('kepler-10/b').molten && !at('trappist-1/b').molten);
  assert.ok(at('trappist-1/e').locked && !at('kepler-90/h').locked);
  assert.ok(densityOf(at('hd-209458/b')) < 0.6);
  assert.ok(likeEarth(at('teegardens-star/b')) > 0.9 && likeEarth(at('hd-209458/b')) < 0.2);
  assert.ok(likeEarth({ size: 1, light: 1 }) === 1);
});

test('systems fit in a picture, and move at a pace one can follow', () => {
  assert.equal(squeezeOf(at('trappist-1')), 1);
  const s = at('55-cancri'),
    k = squeezeOf(s),
    [a, b] = [s.planets[0].au, s.planets.at(-1).au];
  assert.ok(k < 1);
  near((b / a) ** k, 13, 0.01);
  for (const s of exo.systems) {
    const pace = paceFor(s),
      seconds = (s.planets[0].days * 86400) / pace;
    assert.ok(seconds > 3 && (seconds < 30 || s.planets[0].days > 1e7), `${s.name}: ${seconds} s`); // a few take longer than there have been people
  }
  assert.ok(exo.systems.every(s => (s.planets[0].au * AU) / (s.star.radius * SUN_R) > 0.5 || s.star.dead === null), 'planets inside their stars');
});

test('among the stars one can point at the picture before the list of planets is here', () => {
  // Films such as the way out from a photo go there without it.
  const layer = exoLayer({ gl: null, draw: {} }, { stars: [] }),
    f = { exo: { map: 1 }, next: 0, among: 1 };
  layer.prepare(f, {});
  assert.equal(f.exo, null);
  assert.equal(layer.pick(f, 300, 200, 9, 'sun'), null);
  assert.equal(layer.spotOf(f, { exo: exo.systems[0] }), null);
});
