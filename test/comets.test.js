// Comets: their paths, how sunlight blows the dust away, and reading the lists they come from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BANDS, GRAINS, PULL, along, awake, bestInNight, brightness, closestDay, coast, codeOf, daysWithin, dustOf, nearestToUs, pathFor, pathOf, readComets, stateOf, throughDust, turnOf, windAt,
} from '../site/js/comets.js';
import { fromJulian, readRows } from '../tools/horizons.mjs';
import { gather, readBright, readLines, readList } from '../tools/sources/comets.mjs';
import * as texts from '../site/js/about/comets.js';
import { SHOWERS } from '../site/js/meteors.js';
import { AU, DAY, ECLIPTIC_UP } from '../site/js/astro.js';
import { DEG, RAD, angle, cross, dot, len, mul, sub, unit } from '../site/js/math.js';

const data = JSON.parse(readFileSync(new URL('../site/data/comets.json', import.meta.url))),
  near = (a, b, off, what = '') => assert.ok(Math.abs(a - b) <= off, `${what} ${a} is not within ${off} of ${b}`),
  /** From the plane of the Earth's path to J2000 axes. */
  tip = 84381.448 / 3600 * RAD,
  tipped = ([x, y, z]) => [x, y * Math.cos(tip) - z * Math.sin(tip), y * Math.sin(tip) + z * Math.cos(tip)];

test('a path of six numbers leads to where JPL says the comet is', () => {
  // The paths of 6 October 2026, and the places ten days earlier, in au from the plane of the Earth's path. From JPL's Horizons service.
  for (const [name, row, day, place] of [
    ['1P', '2461319.5, A.D. 2026-Oct-06, 9.680284651483646E-01, 5.709958562639785E-01, 1.621906827170887E+02, 5.926872926294642E+01, 1.121693081143201E+02, 2.474040159497779E+06', 2461309.5, [-19.35855837231821, 27.46779996876238, -9.854644267040809]],
    ['2P', '2461319.5, A.D. 2026-Oct-06, 8.473180419212851E-01, 3.386076572775114E-01, 1.134776828471579E+01, 3.340190073558618E+02, 1.872877292087977E+02, 2.461446728454982E+06', 2461309.5, [2.12706926662863, 0.4949109233829451, 0.2762869189223195]],
    ['12P', '2461319.5, A.D. 2026-Oct-06, 9.547891461010771E-01, 7.819469319429107E-01, 7.414802574506588E+01, 2.558674248061908E+02, 1.990384651347815E+02, 2.460421703603887E+06', 2461309.5, [-2.558766095574635, -8.28225757415794, -1.616727389850302]],
  ]) {
    const [[, e, q, i, node, w, tp]] = readRows(`$$SOE\n${row}\n$$EOE`),
      there = along(pathOf({ q, e, i, w, node, tp: fromJulian(tp) }), fromJulian(day));
    near(len(sub(there.slice(0, 3), mul(tipped(place), AU))), 0, 400, name); // km. The planets pull on it for ten days
  }
});

test('all kinds of paths keep to the laws', () => {
  for (const [q, e] of [[0.0055, 0.99993], [0.17, 1], [0.587, 0.967], [2, 3.36], [5.77, 0.04], [0.255, 1.2], [1.3, 0]]) {
    const tp = Date.UTC(2026, 11, 24),
      p = pathOf({ q, e, i: 118, w: 211, node: 77, tp }),
      state = along(p, tp - 40 * DAY);
    near(len(along(p, tp).slice(0, 3)) / AU, q, 1e-9, `closest, e ${e}:`);
    near(dot(p.near, p.on), 0, 1e-12);
    near(angle(cross(p.near, p.on), ECLIPTIC_UP) * DEG, 118, 1e-6);
    for (const days of [-400, -30, -1, 0.5, 7, 90, 900]) {
      const s = along(p, tp + days * DAY),
        r = len(s.slice(0, 3)),
        v2 = dot(s.slice(3), s.slice(3));
      near((v2 / 2 - PULL / r) / (PULL / r), ((e - 1) * r) / (2 * q * AU), 1e-6, `energy, e ${e}, ${days} days:`);
      near(len(sub(coast(state, (days + 40) * 86400), s)) / r, 0, 1e-7, `coasting, e ${e}, ${days} days:`);
    }
    if (e < 1) near(len(sub(along(p, tp + p.round + 5 * DAY), along(p, tp + 5 * DAY))), 0, 1);
  }
});

test('the dust falls behind, away from the Sun, and the finest goes farthest', () => {
  const p = pathOf({ q: 0.578, e: 0.9963, i: 117, w: 129, node: 167, tp: Date.UTC(1858, 8, 30) }), // Donati's Comet
    ms = Date.UTC(1858, 9, 10),
    here = along(p, ms).slice(0, 3),
    out = dustOf(t => along(p, t), ms, { span: 60 }),
    grain = (band, size) => out.slice((band * GRAINS + size) * 4, (band * GRAINS + size) * 4 + 4);
  let sum = 0;
  for (let i = 3; i < out.length; i += 4) sum += out[i];
  near(sum, 1, 1e-4, 'all of the light:');
  assert.ok(out.every(Number.isFinite) && out.length === BANDS * GRAINS * 4);
  for (const band of [6, 20, 40]) {
    const far = Array.from({ length: GRAINS }, (_, g) => len(grain(band, g).slice(0, 3)));
    assert.ok(far.every((x, g) => !g || x > far[g - 1]), `band ${band}`);
    assert.ok(angle(grain(band, GRAINS - 1).slice(0, 3), here) < 60 * RAD); // more or less away from the Sun
  }
  // A quarter of a day later the same days are still there, a little farther out. Nothing jumps.
  const later = dustOf(t => along(p, t), ms + (60 / BANDS) * DAY, { span: 60 });
  for (const band of [10, 50]) near(len(later.slice(((band + 1) * GRAINS + 8) * 4, ((band + 1) * GRAINS + 8) * 4 + 3)) / len(grain(band, 8).slice(0, 3)), 1, 0.25);
  // The tail of gas is nearly straight, and leans back a few degrees.
  const lean = angle(windAt(along(p, ms)), here) * DEG;
  assert.ok(lean > 1 && lean < 9, `${lean}`);
});

test('how bright a comet should be', () => {
  const hale = { m: -1, n: 4 };
  near(brightness(hale, 1, 1), -1, 1e-9);
  near(brightness(hale, 1, 10) - brightness(hale, 1, 1), 5, 1e-9); // ten times as far away: a hundred times fainter
  near(brightness(hale, 10, 1) - brightness(hale, 1, 1), 10, 1e-9);
  near(throughDust(Math.PI / 2), 1, 0.02);
  assert.ok(throughDust(10 * RAD) > 60 && throughDust(170 * RAD) > 1); // backlit, dust glows
  near(turnOf([1, 0, 0], [2, 0, 0]), 0, 1e-9); // in front of the Sun
  near(turnOf([2, 0, 0], [1, 0, 0]) * DEG, 180, 1e-6);
});

test('names of comets', () => {
  for (const [name, code, piece = ''] of [
    ['1P/Halley', '1P'],
    ['  C/1995 O1 (Hale-Bopp)', '1995 O1'],
    ['51P/Harrington-A', '51P', 'A'],
    ['73P/Schwassmann-Wachmann 3-BB', '73P', 'BB'],
    ['3D-A/Biela', '3P', 'A'],
    ['3D/Biela', '3P'],
    ['D/1993 F2-P2 (Shoemaker-Levy 9)', '1993 F2', 'P2'],
    ['C/2025 K1-B', '2025 K1', 'B'],
    ['C/-43 K1', '-43 K1'],
    ['P/2004 V5-A (LINEAR-Hill)', '2004 V5', 'A'],
    ['59P/Kearns-Kwee', '59P'],
    ['1I/`Oumuamua', '1I'],
    ['A/2017 U1', '1I'],
    ['C/2019 Q4 (Borisov)', '2I'],
    ['2P', '2P'],
    ['C/2014 UN271 (Bernardinelli-Bernstein)', '2014 UN271'],
  ])
    assert.deepEqual(codeOf(name), { code, piece }, name);
});

test('two lists become one', () => {
  const fields = ['full_name', 'epoch', 'q', 'e', 'i', 'w', 'om', 'tp', 'first_obs', 'last_obs'],
    jpl = readList({
      fields,
      data: [
        ['67P/Churyumov-Gerasimenko', '2459505.5', '1.2106138', '0.6497137', '3.8717538', '22.1308972', '36.3351884', '2459520.5616587', '1969-09-09', '2023-01-01'],
        ['  C/1995 O1 (Hale-Bopp)', '2454724.5', '.91741434', '.99496070', '89.2170899', '130.6620205', '282.9487539', '2450538.4378483', '1993-04-27', '2022-07-09'],
        ['  C/1882 R1-A (Great September comet)', '2408709.5', '0.007750', '0.999899', '142.0112', '69.5843', '347.6563', '2408706.2241', '1882-09-08', null],
        ['  C/1882 R1-B (Great September comet)', '2408798.5', '0.007753', '0.999907', '142.0207', '69.6091', '347.6859', '2408706.224', '1882-09-08', null],
        ['  C/2007 M5 (SOHO)', '2454270.5', '0.0051', '1', '144.4', '83.1', '3.5', '2454270.79', '2007-06-25', '2007-06-25'],
        ['3D/Biela', '2390520.5', '0.879073', '0.751299', '13.2164', '221.6588', '250.669', '2390514.1152', '1772-03-09', '1852-09-26'],
        ['A/2018 W3', '2458500.5', '6.6', '0.99', '104.6', '141', '323', '2458700.5', '2018-11-01', '2020-01-01'],
      ],
    }),
    mpc = readBright([
      { Designation_and_name: '67P/Churyumov-Gerasimenko', Year_of_perihelion: 2028, Month_of_perihelion: 4, Day_of_perihelion: 9.4367, Perihelion_dist: 1.21188, e: 0.649625, Peri: 22.2, Node: 36.3, i: 3.87, H: 11, G: 4 },
      { Designation_and_name: '3D-A/Biela', Year_of_perihelion: 2024, Month_of_perihelion: 12, Day_of_perihelion: 2.1, Perihelion_dist: 0.82, e: 0.767, Peri: 236, Node: 208, i: 7.5, H: 11, G: 6 },
      { Designation_and_name: '1I/`Oumuamua', Year_of_perihelion: 2017, Month_of_perihelion: 9, Day_of_perihelion: 9.4886, Perihelion_dist: 0.25524, e: 1.199252, Peri: 241.7, Node: 24.6, i: 122.7, H: 23, G: 2 },
    ]),
    { comets } = gather(jpl, mpc),
    of = start => comets.find(c => c[0].startsWith(start)),
    when = c => new Date(c[6] * DAY).toISOString().slice(0, 10);
  assert.deepEqual(comets.map(c => c[0]), ['3D/Biela', 'C/1882 R1 (Great September comet)', 'C/1995 O1 (Hale-Bopp)', 'C/2007 M5 (SOHO)', '1I/ʻOumuamua', '67P/Churyumov-Gerasimenko']); // in the order of their days
  assert.equal(when(of('67P')), '2028-04-09'); // one that comes back has its latest path
  assert.deepEqual(of('67P').slice(7), [11, 4, 1969]);
  assert.equal(when(of('C/1995')), '1997-03-30');
  assert.equal(of('C/1995').length, 7); // nothing is known of how bright it is
  assert.equal(of('C/2007')[10], of('C/2007')[6]); // gone on its closest day
  assert.equal(new Date(of('3D')[10] * DAY).toISOString().slice(0, 10), '1852-09-26'); // lost, and last seen then
});

test('the list of the Minor Planet Center also comes as lines of text', () => {
  const list = readLines(
    [
      '    CJ95O010  1997 03 29.6884  0.911359  0.994936  130.5984  283.3688   88.9864  20200707  -2.0  4.0  C/1995 O1 (Hale-Bopp)                                    MPC106342',
      '0001P         1986 01 20.4321  0.604387  0.966180  111.2268   58.2875  162.3035  20200707   4.0  6.0  1P/Halley                                                 98, 1083',
      '',
    ].join('\n'),
  );
  assert.deepEqual(list.get('1995 O1'), { name: 'C/1995 O1 (Hale-Bopp)', q: 0.911359, e: 0.994936, i: 88.9864, w: 130.5984, node: 283.3688, tp: Date.UTC(1997, 2, 29) + 0.6884 * DAY, m: -2, n: 4 });
  assert.equal(list.get('1P').m, 4);
  // What it doesn't have, JPL may know: this one counts how fast they wake up in another way.
  const jpl = readList({
      fields: ['full_name', 'epoch', 'q', 'e', 'i', 'w', 'om', 'tp', 'first_obs', 'last_obs', 'M1', 'K1'],
      data: [
        ['C/1995 O1 (Hale-Bopp)', '2454724.5', '.91741434', '.99496070', '89.2170899', '130.6620205', '282.9487539', '2450538.4378483', '1993-04-27', '2022-07-09', '4.8', '4'],
        ['C/1898 F1 (Perrine)', '2414363.5', '1.095264', '0.980505', '72.5298', '47.3029', '263.9366', '2414366.5', '1898-03-20', null, '6.3', '10'],
        ['C/2021 T1 (Lemmon)', '2459500.5', '3.05', '1', '140.3', '226', '167', '2459533.5', '2021-10-03', null, '13', null],
      ],
    }),
    rows = gather(jpl, list).comets.map(row => [row[0].split(' (')[0], ...row.slice(7, 9)]);
  assert.deepEqual(rows, [['C/1898 F1', 6.3, 4], ['1P/Halley', 4, 6], ['C/1995 O1', -2, 4], ['C/2021 T1', 13, 4]]);
});

test('the list that the page gets', () => {
  const { fields, comets, great } = data,
    codes = new Set(comets.map(c => codeOf(c[0]).code));
  assert.deepEqual(fields, ['name', 'q', 'e', 'i', 'w', 'node', 'day', 'm', 'n', 'since', 'gone']);
  assert.ok(comets.length > 3500, `${comets.length}`);
  assert.ok(codes.size === comets.length && !codes.has(undefined));
  for (const [name, q, e, i, w, node, day, m = null, n = null] of comets) {
    assert.ok(q > 0 && q < 40 && e >= 0 && e < 8 && i >= 0 && i <= 180 && w >= 0 && w <= 360 && node >= 0 && node <= 360, name);
    assert.ok(day > -9e5 && day < 6e4 && (m === null) === (n === null) && (m === null || (m > -6 && m < 32)), name);
  }
  assert.ok(comets.filter(c => c[7] !== undefined && c[7] !== null).length > 500);
  for (const [key, { code, paths, m, n, look }] of Object.entries(great)) {
    assert.ok(codes.has(code), `${key}, ${code}`);
    assert.ok(paths.length && Number.isFinite(m + n + look.dust + look.gas + look.span), key);
    for (const p of paths) {
      const s = along(pathOf({ q: p[0], e: p[1], i: p[2], w: p[3], node: p[4], tp: p[5] * DAY }), p[5] * DAY);
      near(len(s.slice(0, 3)) / AU, p[0], 1e-6, key);
    }
  }
  const day = (key, n = 0) => new Date(great[key].paths[n][5] * DAY).toISOString().slice(0, 10);
  assert.equal(day('hale-bopp'), '1997-04-01');
  assert.equal(day('mcnaught'), '2007-01-12');
  assert.equal(day('halley'), '1986-02-09');
  assert.ok(Object.keys(great).length >= 45);
  assert.ok(angle(unit([0, 0, 1]), ECLIPTIC_UP) * DEG < 24);
});

test('from the list to things that move', () => {
  const all = readComets(data),
    of = key => all.find(c => c.key === key),
    halley = of('halley'),
    at = date => Date.parse(date);
  assert.equal(new Set(all.map(c => c.key)).size, all.length);
  assert.equal(of('hale-bopp').name, 'C/1995 O1 (Hale-Bopp)');
  assert.equal(of('2022-e3')?.name ?? 'C/2022 E3 (ZTF)', 'C/2022 E3 (ZTF)');
  assert.ok(halley.great && halley.known && halley.gone === Infinity);
  // Each visit has a path of its own, and between them there is one that comes around.
  assert.equal(pathFor(halley, at('1986-04-01')), halley.visits[0]);
  near((closestDay(halley, at('1986-04-01')) - at('1986-02-09T11:00Z')) / DAY, 0, 0.6);
  for (const c of all) {
    const s = stateOf(c, at('2026-12-24'));
    assert.ok(s.every(Number.isFinite), c.name);
  }
  // Small ones that got too close to the Sun are gone.
  const melted = all.filter(c => /SOHO/.test(c.name) && c.path.q < 0.05 * AU && !/^\d+P/.test(c.name));
  assert.ok(melted.length > 1000 && melted.every(c => c.gone < Infinity));
  // How long it stays close, compared with what the path says.
  const p = of('donati').visits[0],
    long = daysWithin(p, 2 * AU);
  near(len(along(p, p.tp + long).slice(0, 3)) / AU, 2, 1e-4);
  near(len(along(p, p.tp - long).slice(0, 3)) / AU, 2, 1e-4);
  assert.equal(daysWithin(p, 0.5 * AU), 0);
  near(awake({ m: 5, n: 4 }, AU / 10), -5, 1e-9);
});

test('the great comets came as close to us as the books say', () => {
  const by = new Map(readComets(data).map(c => [c.key, c]));
  for (const [key, day, au, off = 0.0055] of [
    // JPL's table of great comets, https://ssd.jpl.nasa.gov/sb/great_comets.html, which has two digits. Dates before 1582 are in the old calendar there.
    ['great-1577', '1577-11-20', 0.63],
    ['great-1680', '1680-11-30', 0.42],
    ['great-1744', '1744-02-27', 0.83],
    ['great-1811', '1811-10-16', 1.22],
    ['great-1843', '1843-03-06', 0.84],
    ['donati', '1858-10-11', 0.54],
    ['great-1861', '1861-06-30', 0.13],
    ['great-1882', '1882-09-16', 0.99, 0.014],
    ['great-1910', '1910-01-18', 0.86],
    ['halley', '1910-05-20', 0.15],
    ['ikeya-seki', '1965-10-17', 0.91],
    ['bennett', '1970-03-26', 0.69],
    ['west', '1976-02-29', 0.79],
    ['hyakutake', '1996-03-25', 0.1],
    ['hale-bopp', '1997-03-22', 1.32],
    ['mcnaught', '2007-01-15', 0.82],
    // Those that came closest of all, from https://cneos.jpl.nasa.gov/ca/historic_comets.html, which has four.
    ['lexell', '1770-07-01', 0.0151, 1e-4],
    ['tempel-tuttle', '1366-11-03', 0.0229, 5e-4],
    ['halley', '0837-04-14', 0.0334, 3e-4],
    // More recent ones, and one that will.
    ['iras', '1983-05-11', 0.0312, 1e-4],
    ['tuttle', '2008-01-01', 0.2528, 1e-4],
    ['honda', '2011-08-15', 0.0601, 1e-4],
    ['swift-tuttle', '2126-08-05', 0.153, 6e-4],
  ]) {
    const c = by.get(key),
      ms = Date.parse(day),
      { tp } = c.visits.reduce((a, b) => (Math.abs(b.tp - ms) < Math.abs(a.tp - ms) ? b : a)),
      seen = nearestToUs(c, tp);
    near(seen.km / AU, au, off, `${key} ${day}, au:`);
    near((seen.ms - ms) / DAY, 0.5, 1, `${key} ${day}, days:`);
  }
});

test('when and where a comet was seen best', () => {
  const by = new Map(readComets(data).map(c => [c.key, c])),
    night = (key, noon, lat, lon) => bestInNight({ lat, lon }, by.get(key), Date.parse(noon));
  // McNaught stood in the west after sunset in January 2007, as seen from Perth, and from London it was gone.
  const perth = night('mcnaught', '2007-01-19T04:00Z', -31.95, 115.86);
  assert.ok(perth.az > 215 && perth.az < 265 && perth.el > 3 && perth.el < 25, JSON.stringify(perth));
  assert.equal(night('mcnaught', '2007-01-25T12:00Z', 51.5, -0.1), null);
  // Hale-Bopp was in the northwest in the evenings around its best days, and so was Halley in the south of the sky in April 1986.
  const paris = night('hale-bopp', '1997-04-01T12:00Z', 48.9, 2.3);
  assert.ok(paris.az > 290 && paris.az < 330 && paris.el > 10 && paris.mag < 0.5, JSON.stringify(paris));
  const sydney = night('halley', '1986-04-10T02:00Z', -33.9, 151.2);
  assert.ok(sydney.el > 60 && sydney.mag < 4, JSON.stringify(sydney));
});

test('every comet has a description', () => {
  const all = readComets(data),
    by = new Map(all.map(c => [c.key, c])),
    whole = (text, what) => {
      assert.match(text, /^[\p{Lu}\d“ʻ]/u, `${what}: ${text}`);
      assert.match(text, /[.”]$/, `${what}: ${text}`);
      assert.doesNotMatch(text, /undefined|NaN|null|Infinity|\{| {2}| [,.]|—|'/, `${what}: ${text}`);
    };
  for (const key of Object.keys(data.great)) assert.ok(texts.STORY[key] && texts.CALLED[key], `${key} has no story`);
  for (const [key, story] of Object.entries(texts.STORY)) {
    assert.ok(by.get(key)?.great, `${key} is not in the file`);
    assert.ok(story.length > 1, key);
    for (const text of story) whole(text, key);
  }
  for (const [key, visits] of Object.entries(texts.VISITS))
    for (const [year, story] of Object.entries(visits)) {
      assert.ok(by.get(key).visits.some(v => new Date(v.tp).getUTCFullYear() === +year), `${key} ${year}`);
      for (const text of story) whole(text, `${key} ${year}`);
    }
  // The line for the picture has room for 62 letters, and says which one it is.
  for (const [line, name] of [...Object.entries(texts.STORY).map(([key, [line]]) => [line, texts.CALLED[key]]), ...Object.values(texts.VISITS).flatMap(v => Object.values(v)).map(([line]) => [line, ''])]) {
    assert.ok(line.length <= 62, line);
    const words = name.replace(/^The |’s|Comet/g, '').split(/[ ,]+/).filter(w => w.length > 3);
    assert.ok(!words.length || /^The first comet|this comet/.test(line) || words.some(w => line.includes(w)), `${name}: ${line}`);
  }
  for (const c of all) {
    const line = texts.lineOf(c, c.year, 'on Mar 6, 2025', true),
      story = texts.tell(c).filter(Boolean);
    assert.ok(line.length <= 62, line);
    assert.ok(story.length, c.name);
    for (const text of [line, ...story]) whole(text.replace(/^[\dPCDXI/-]+/, 'C'), c.name);
  }
  for (const key of [...texts.GREAT, ...texts.FELL, ...texts.ODD, ...Object.keys(texts.VISITED), ...Object.keys(texts.DUST)]) assert.ok(texts.STORY[key], key);
  for (const [shower, key] of Object.entries(texts.BEHIND)) assert.ok(SHOWERS[shower] && by.get(key), `${shower}: ${key}`);
  for (let mag = -12; mag < 24; mag += 0.5) assert.match(texts.brightWords(mag), /^[A-Z]/);
});

test('what the name of a comet tells', () => {
  assert.equal(texts.foundWhen('2014 Q2'), 'in the second half of August 2014');
  assert.equal(texts.foundWhen('1995 O1'), 'in the second half of July 1995');
  assert.equal(texts.foundWhen('2026 A1'), 'in the first half of January 2026');
  assert.equal(texts.foundWhen('-43 K1'), 'in the second half of May 44 BC');
  assert.equal(texts.foundWhen('1P'), null);
  assert.deepEqual(texts.namesIn('C/2020 F3 (NEOWISE)'), ['NEOWISE']);
  assert.deepEqual(texts.namesIn('73P/Schwassmann-Wachmann 3'), ['Schwassmann', 'Wachmann']);
  assert.deepEqual(texts.namesIn('C/1811 F1 (Great comet)'), []);
});
