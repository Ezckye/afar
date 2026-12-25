// Gravitational waves that have gone through the visitor: the list, when and from where each of them came, what it did, and how the picture shows it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import * as R from '../site/js/ripples.js';
import { C, EARTH_R, bodyTurn, earth, ground } from '../site/js/astro.js';
import { DEG, RAD, angle, apply, cross, dot, fromSky, len, mul, sub, toSky, unit } from '../site/js/math.js';
import { fromAlerts, fromCatalog, joined, reaches, rowOf } from '../tools/sources/waves.mjs';
import * as TEXTS from '../site/js/about/ripples.js';

const FILE = new URL('../site/data/waves.json', import.meta.url),
  data = JSON.parse(readFileSync(FILE, 'utf8')),
  list = R.listOf(data),
  weighed = list.filter(e => R.kindOf(e) !== 'unknown'),
  named = name => list.find(e => e.name === name),
  near = (a, b, off, what) => assert.ok(Math.abs(a - b) <= off, `${what}: ${a} instead of ${b}`),
  SHANGHAI = { lat: 31.23, lon: 121.47 },
  PLACES = [SHANGHAI, { lat: -34.6, lon: -58.38 }, { lat: 64.15, lon: -21.94 }, { lat: 0, lon: 0 }, { lat: -77.85, lon: 166.67 }];

test('the list is whole, in order, and small enough', () => {
  assert.ok(list.length >= 492 && weighed.length >= 350, `${list.length} waves, ${weighed.length} of them weighed`);
  assert.ok(statSync(FILE).size < 90e3);
  assert.equal(new Set(list.map(e => e.name)).size, list.length);
  list.forEach((e, i) => assert.ok(!i || e.ms >= list[i - 1].ms, e.name));
  for (const e of list) {
    const day = new Date(e.ms).toISOString().slice(2, 10).replaceAll('-', '');
    assert.equal(e.name.slice(e.alert ? 1 : 2, e.alert ? 7 : 8), day, `${e.name} came on another day`); // the names are made from the day at Greenwich
    const [, h, m, s] = /_(..)(..)(..)$/.exec(e.name) ?? []; // and the later ones from the second
    if (h) near((e.ms / 1000) % 86400, h * 3600 + m * 60 + +s, 1.1, e.name);
    assert.ok(e.snr === null || (e.snr > 3 && e.snr < 1000), `${e.name}: ${e.snr}`);
    if (e.p !== null) assert.ok(e.p > 0 && e.p <= 0.99, `${e.name}: ${e.p}`);
  }
  for (const e of weighed) {
    assert.ok(e.m1 >= e.m2 && e.m2 > 0.5 && e.m1 < 500, `${e.name}: ${e.m1} and ${e.m2}`);
    assert.ok(e.mpc > 10 && e.mpc < 40000, `${e.name}: ${e.mpc}`);
  }
  assert.equal(list[0].name, 'GW150914');
});

test('GPS time is turned into ours, with the leap seconds', () => {
  // both as LIGO tells them: September 14, 2015, 09:50:45 UTC and August 17, 2017, 12:41:04 UTC
  assert.equal(new Date(named('GW150914').ms).toISOString().slice(0, 19), '2015-09-14T09:50:45');
  assert.equal(new Date(named('GW170817').ms).toISOString().slice(0, 19), '2017-08-17T12:41:04');
  assert.equal(R.utcOf(1167264018), Date.UTC(2017, 0, 1)); // a leap second had gone by just before
  assert.equal(R.utcOf(1167264016), Date.UTC(2016, 11, 31, 23, 59, 59));
});

test('the first wave reached Livingston 7 thousandths of a second before Hanford', () => {
  const { from, ms } = named('GW150914'),
    at = (lat, lon) => R.throughYou(from, { lat, lon }, ms).ms;
  near(at(46.455, -119.408) - at(30.563, -90.774), 6.9, 0.7, 'milliseconds');
});

test('it goes straight through, wherever somebody is', () => {
  const ms = Date.UTC(2024, 5, 15, 11, 36, 20);
  for (const { lat, lon } of PLACES)
    for (const from of Object.values(R.DIRECTIONS)) {
      const here = unit(apply(bodyTurn('earth', ms), ground(lat, lon))),
        dir = fromSky(from.ra, from.dec),
        t = R.throughYou(from, { lat, lon }, ms),
        there = unit(apply(bodyTurn('earth', ms), ground(t.other.lat, t.other.lon))),
        way = sub(there, here); // from the visitor to the other end
      near(t.alt, 90 - angle(here, dir) * DEG, 0.25, 'height');
      assert.ok(!t.rock || !t.deep);
      near(len(way) * EARTH_R, t.rock + t.deep, 40, 'km through the ground'); // the Earth is not quite round
      if (t.rock > 500) assert.ok(dot(unit(way), dir) > 0.999); // it came from there
      if (t.deep > 500) assert.ok(dot(unit(way), dir) < -0.999); // it went on to there
      assert.ok(Math.abs(t.ms - ms) <= (1000 * EARTH_R) / C + 0.01);
      assert.equal(t.ms < ms, t.alt > 0); // whoever has it overhead gets it before the middle of the Earth does
    }
});

test('the wave next to a birthday', () => {
  const day = ms => new Date(ms).toISOString().slice(0, 10),
    slow = born => {
      const [y0, m, d] = born.split('-').map(Number),
        all = list.flatMap(e => Array.from({ length: 12 }, (_, i) => 2015 + i).filter(y => y >= y0).map(y => ({ e, age: y - y0, days: Math.round((Date.parse(day(e.ms)) - Date.UTC(y, m - 1, d)) / 864e5) }))),
        least = Math.min(...all.map(o => Math.abs(o.days)));
      return all.filter(o => Math.abs(o.days) === least).sort((a, b) => b.e.snr - a.e.snr)[0];
    };
  for (const born of ['1995-06-15', '2008-02-20', '1960-02-29', '1999-12-31', '1984-01-01', '2016-10-10', '2021-07-07', '2026-12-25']) {
    const { e, age, days } = R.nearBirthday(list, born, day),
      other = slow(born);
    assert.deepEqual([e.name, age, days], [other.e.name, other.age, other.days], born);
    assert.ok(age >= 0 && (born > '2025' || Math.abs(days) < 184), `${born}: ${days} days`);
  }
  assert.deepEqual((({ e, age, days }) => [e.name, age, days])(R.nearBirthday(list, '1995-06-15', day)), ['GW240615_113620', 29, 0]);
  // which day it was depends on where one lives
  const { e } = R.nearBirthday(list, '1990-11-18', ms => day(ms + 8 * 36e5));
  assert.equal(day(e.ms + 8 * 36e5).slice(5), '11-18');
  assert.equal(R.nearBirthday([], '1995-06-15', day), null);
});

test('the records are held by those that hold them', () => {
  const { heaviest, loudest, strongest } = R.recordsOf(list),
    sure = list.filter(e => e.p === null);
  for (const e of sure) assert.ok(!(e.m1 + e.m2 > heaviest.m1 + heaviest.m2) && !(e.snr > loudest.snr) && !(R.moonsOf(e) > R.moonsOf(strongest)), e.name);
  assert.ok(strongest.p === null && R.moonsOf(strongest) > 20);
  assert.equal(R.moonsOf({ lpeak: null, mpc: 100 }), null);
});

test('how long it was on its way fits how much the universe has stretched it', () => {
  near(R.yearsAgo(40) / 1e6, 129, 3, 'million years'); // GW170817: 130 million light-years
  near(R.yearsAgo(named('GW150914').mpc) / 1e9, 1.3, 0.05, 'billion years');
  let was = 0;
  for (const mpc of [1, 10, 100, 1000, 5000, 20000]) {
    const years = R.yearsAgo(mpc);
    assert.ok(years > was && years < 13.8e9, `${mpc}`);
    was = years;
  }
  // light that set out when everything was half as large (z = 1, 6,790 megaparsecs) has been traveling for 7.9 billion years
  near(R.yearsAgo(6791) / 1e9, 7.94, 0.05, 'billion years');
});

test('what turns into waves, and how strong they are here', () => {
  near(R.burned(named('GW150914')), 3, 0.4, 'Suns');
  near(R.moonsOf(named('GW150914')), 4, 0.6, 'full Moons');
  assert.equal(R.burned(named('GW170817')), null);
  assert.equal(R.burned({ m1: null, m2: null }), null);
  for (const e of weighed.filter(e => R.kindOf(e) === 'holes')) assert.ok(R.burned(e) > 0 && R.burned(e) < 0.13 * (e.m1 + e.m2), `${e.name}: ${R.burned(e)}`);
  near(R.stretched(2e-21, 1.7), 1.7e-21, 1e-27, 'somebody 1.7 m tall');
  const kinds = weighed.reduce((n, e) => ({ ...n, [R.kindOf(e)]: (n[R.kindOf(e)] ?? 0) + 1 }), {});
  assert.ok(kinds.stars >= 2 && kinds.mixed >= 8 && kinds.holes >= 340, JSON.stringify(kinds));
  assert.match(R.paired(named('GW190814')), /something small/);
  assert.match(R.paired(named('GW200115_042309')), /neutron star/);
});

test('nights and years are counted right', () => {
  const at = hour => ({ ms: Date.UTC(2024, 0, 1, hour) });
  assert.equal(R.asleep([...Array(24).keys()].map(at), ms => new Date(ms).getUTCHours()), 8);
  const years = R.calendar(list);
  assert.equal(years.reduce((n, { waves }) => n + waves.length, 0), list.length);
  assert.deepEqual(years.map(y => y.year), [...Array(years.length).keys()].map(i => 2015 + i));
  for (const { waves } of years) for (const { at } of waves) assert.ok(at >= 0 && at < 1);
  assert.deepEqual(R.calendar([]), []);
  assert.deepEqual(R.unnoticed(600), [1, 5]);
});

test('everything across its way moves, and nothing gets larger', () => {
  const dir = fromSky(81, -70),
    axes = R.axesOf(dir),
    [a, b, way] = axes;
  near(dot(way, dir), -1, 1e-12, 'its way');
  near(len(sub(cross(a, b), way)), 0, 1e-12, 'the axes');
  assert.deepEqual(R.moved(mul(way, 3), axes, [1, 0], 0.2).map(v => Math.abs(v) < 1e-12), [true, true, true]); // on the line through the middle
  const right = R.moved(a, axes, [1, 0], 0.2),
    up = R.moved(b, axes, [1, 0], 0.2);
  near(dot(right, a), 0.2, 1e-12, 'outward');
  near(dot(up, b), -0.2, 1e-12, 'inward');
  const later = R.moved(a, axes, [-1, 0], 0.2);
  near(dot(later, a), -0.2, 1e-12, 'half a turn later');
  near(dot(R.moved(a, axes, [0, 1], 0.2), b), 0.2, 1e-12, 'the other part');
});

test('every wave has a film that can be watched', () => {
  for (const e of weighed) {
    const wave = R.waveOf(e),
      plan = R.planOf(wave),
      seconds = (plan.to - plan.from) * plan.slow;
    assert.ok(seconds > 8 && seconds < 21, `${e.name}: ${seconds} s`);
    assert.ok(plan.slow > 10 && plan.slow < 400, `${e.name}: ${plan.slow} times slower`);
    assert.ok(plan.wide >= 11000 && plan.wide <= 32000 && plan.reach > plan.wide && plan.much >= 0.045 && plan.much <= 0.2);
    assert.ok(plan.from < -EARTH_R / C && plan.to > EARTH_R / C, e.name); // it begins before the wave touches the Earth and ends after it has left
    near(plan.long * plan.pitch, C, 1, 'one turn');
    assert.ok(wave.from < plan.from - plan.reach / C, `${e.name}: the wave begins in the picture`);
  }
});

test('the table for the graphics card says the same as the wave', () => {
  for (const name of ['GW150914', 'GW170817', 'GW190814', 'GW231123_135430']) {
    const wave = R.waveOf(named(name)),
      plan = R.planOf(wave),
      { data, across, down, t0, step } = R.tableOf(wave, plan);
    assert.ok(across * down < 40000 && data.length === across * down * 4, `${name}: ${across * down}`);
    assert.ok(t0 <= plan.from - plan.reach / C && t0 + step * across * down >= plan.to + plan.reach / C, name);
    for (let i = 7; i < across * down; i += 211) {
      const [plus, turned] = R.partsOf(wave, t0 + i * step);
      near(data[4 * i], plus, 1e-5, name);
      near(data[4 * i + 1], turned, 1e-5, name);
      near(data[4 * i + 2], Math.hypot(plus, turned), 1e-5, name);
    }
  }
});

test('one looks from where the city and the wave can be seen', () => {
  for (const { lat, lon } of PLACES)
    for (const name of ['GW170817', 'GW150914', 'GW250207_115645', 'GW231123_135430'])
      for (const tall of [false, true]) {
        const { from, ms } = named(name),
          city = unit(apply(bodyTurn('earth', ms), ground(lat, lon))),
          dir = from ? fromSky(from.ra, from.dec) : R.anySide(city, tall),
          eye = R.sideOf(dir, city, tall, unit(mul(earth(ms), -1))),
          what = `${name} at ${lat} ${lon}`;
        near(len(eye), 1, 1e-9, what);
        assert.ok(angle(eye, city) * DEG < 75, `${what}: the city is ${angle(eye, city) * DEG}° off`);
        assert.ok(Math.abs(90 - angle(eye, dir) * DEG) < 25, `${what}: seen from ${angle(eye, dir) * DEG}°`);
        if (!from) near(angle(dir, city) * DEG, tall ? 38 : 52, 0.01, 'a side that somebody chose'); // from above, so that nobody is told of a floor
      }
});

test('each wave can be heard, without a click at its ends', () => {
  const octaves = {};
  for (const name of ['GW150914', 'GW170817', 'GW200115_042309', 'GW190814', 'GW231123_135430']) {
    const { samples, ...more } = R.soundOf(R.waveOf(named(name)), 24000);
    octaves[name] = more.octaves;
    assert.ok(samples.length > 24000 && samples.length < 24000 * 6.5, name);
    assert.ok(Math.abs(samples[0]) < 0.001 && Math.abs(samples.at(-1)) < 0.001, name);
    const top = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    assert.ok(top > 0.4 && top <= 0.8001, `${name}: ${top}`);
  }
  assert.deepEqual(octaves, { GW150914: 2, GW170817: 0, GW200115_042309: 0, GW190814: 2, GW231123_135430: 3 });
});

test('the directions belong to waves on the list', () => {
  for (const [name, { ra, dec, by }] of Object.entries(R.DIRECTIONS)) {
    assert.ok(named(name), name);
    assert.ok(ra >= 0 && ra < 360 && Math.abs(dec) <= 90 && by, name);
    assert.deepEqual(named(name).from, R.DIRECTIONS[name]);
  }
  // the flash in NGC 4993, as the ones who found it measured it: 13h 09m 48.085s, -23° 22' 53.343" (https://arxiv.org/abs/1710.05452)
  const { ra, dec } = R.DIRECTIONS.GW170817;
  near(ra, (13 + 9 / 60 + 48.085 / 3600) * 15, 1e-3, 'right ascension');
  near(dec, -(23 + 22 / 60 + 53.343 / 3600), 1e-3, 'declination');
});

test('the stories say what the list says', () => {
  const before = name => list.filter(e => e.ms < named(name).ms && e.p === null),
    strength = e => R.waveOf(e).peak;
  for (const [name, { title, line, text }] of Object.entries(TEXTS.STORIES)) {
    assert.ok(named(name), name);
    assert.ok(title.length <= 26 && line.length <= 64 && line.endsWith('.') && text.length, name);
  }
  // "no heavier pair had ever been caught"
  const giant = named('GW231123_135430');
  for (const e of before(giant.name)) assert.ok(!(e.m1 + e.m2 >= giant.m1 + giant.m2), e.name);
  near(R.planOf(R.waveOf(giant)).long / (2 * EARTH_R), 0.63, 0.1, 'more than half as long as the Earth is wide');
  // "three times as clearly" as the first one, with black holes as heavy and about as far away
  const clear = named('GW250114_082203'),
    first = named('GW150914');
  near(clear.snr / first.snr, 3, 0.2, 'clearness');
  near(clear.m1 + clear.m2, first.m1 + first.m2, 3, 'Suns');
  near(clear.mpc / first.mpc, 0.9, 0.15, 'distance');
  // "only one other wave had ever been heard more clearly, and none had moved the Earth as much", "less than half as far away"
  const strong = named('GW250207_115645');
  assert.equal(before(strong.name).filter(e => e.snr > strong.snr).length, 1);
  for (const e of before(strong.name).filter(e => R.kindOf(e) !== 'unknown')) assert.ok(strength(e) < strength(strong), e.name);
  assert.ok(strong.mpc < first.mpc / 2);
  // "nine times lighter"
  const { m1, m2 } = named('GW190814');
  near(m1 / m2, 9, 0.2, 'times');
  for (const [name, text] of Object.entries({ intro: TEXTS.INTRO(492), unnoticed: TEXTS.UNNOTICED, heard: TEXTS.HEARD, how: TEXTS.HOW(23), ...Object.fromEntries(Object.entries(TEXTS.STORIES).map(([n, s]) => [n, s.text])) }))
    for (const p of text) assert.match(p, /^[A-Z][^—]*[.?]$/, name);
  for (const [url, name, who] of TEXTS.SOURCES) assert.ok(url.startsWith('https://') && name && who, url);
});

test('the catalog is read, the newest numbers of each wave', () => {
  const wave = (commonName, version, GPS, more) => ({ commonName, version, GPS, mass_1_source: 30.123, mass_2_source: 20, luminosity_distance: 1000, luminosity_distance_lower: -300, luminosity_distance_upper: 400, redshift: 0.2, chi_eff: 0.123, final_mass_source: null, network_matched_filter_snr: 12.345, p_astro: 0.995, ...more }),
    events = {
      'GW200101_000000-v2': wave('GW200101_000000', 2, 1261872018.44),
      'GW200101_000000-v1': wave('GW200101_000000', 1, 1261872018.4, { mass_1_source: 99 }),
      'GW150914-v3': wave('GW150914', 3, 1126259462.4, { p_astro: 0.8123, luminosity_distance_lower: null }),
      nameless: wave(undefined, 1, 5),
      timeless: wave('GW1', 1, null, { GPS: undefined }),
    },
    read = fromCatalog({ events });
  assert.deepEqual(read.map(e => e.name), ['GW150914', 'GW200101_000000']);
  assert.deepEqual({ ...read[1] }, { name: 'GW200101_000000', gps: 1261872018.4, m1: 30.1, m2: 20, mpc: 1000, near: 700, far: 1400, z: 0.2, chi: 0.12, mf: null, snr: 12.3, p: null });
  assert.deepEqual([read[0].p, read[0].near, read[0].far], [0.81, null, 1400]);
  // what the catalog doesn't tell comes from the list we have, found by the moment
  const both = joined(read, [{ gps: 1261872019, area: 100, net: 'HL', af: 0.7, lpeak: 3, erad: 2 }]);
  assert.deepEqual([both[1].area, both[1].net, both[0].area], [100, 'HL', null]);
  // and a row holds it in the order of the fields, without empty places at its end
  assert.deepEqual(R.objectOf(rowOf(both[1])), both[1]);
  assert.equal(rowOf(both[0]).at(-1), 0.81);
});

test('alerts count when people stand by them and no catalog has them', () => {
  const events = [{ gps: 1000 }, { gps: 2000 }],
    alert = (superevent_id, t_0, labels = ['SIGNIF_LOCKED', 'ADVOK'], category = 'Production', far = 1e-9) => ({ superevent_id, t_0, labels, category, far }),
    read = fromAlerts([alert('S9', 5000.12), alert('S1', 1500), alert('S2', 2001), alert('S3', 3000), alert('S4', 3500, ['ADVOK']), alert('S5', 3600, ['SIGNIF_LOCKED', 'ADVOK', 'ADVNO']), alert('S6', 3700, undefined, 'Test')], events);
  assert.deepEqual(read, [['S3', 3000, 0.032], ['S9', 5000.1, 0.032]]);
  const [last] = R.listOf({ events: data.events, alerts: [['S270120ab', 1484000000, 0.01]] }).slice(-1);
  assert.deepEqual([last.name, last.alert, last.m1, R.kindOf(last), last.odds], ['S270120ab', true, null, 'unknown', 0.01]);
  assert.ok(R.waveOf(last).peak > 0); // it can be shown all the same
});

test('alerts are read from the newest back to the last wave of the catalog', () => {
  const page = (...times) => times.map(t_0 => ({ t_0 }));
  assert.ok(reaches(page(50, 40, 30), 35));
  assert.ok(!reaches(page(50, 40, 36), 35)); // there may be more on the next page
  assert.ok(!reaches(page(10, 20, 30), 35)); // the oldest first, against what we asked for: the new ones come later
  assert.ok(!reaches([], 35));
});
