// Asteroids that pass the Earth: reading JPL's lists, the paths that are made of a few points, and what the page says about them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EACH, LUNAR, beads, below, cameFrom, closest, closestToMoon, placeAt, spanOf, speedAt } from '../site/js/flybys.js';
import { around, fromJulian, packed, readRows, toJulian } from '../tools/horizons.mjs';
import { readPass } from '../tools/sources/flybys.mjs';
import * as texts from '../site/js/about/flybys.js';
import { companions, scaleDrawing } from '../site/js/app/cards/scale.js';
import { DAY, earth, earthTurn, ground } from '../site/js/astro.js';
import { RAD, add, apply, len, mul, sub, unit } from '../site/js/math.js';

const data = JSON.parse(readFileSync(new URL('../site/data/flybys.json', import.meta.url))),
  { now, great, hits, moons } = data,
  of = (list, des) => list.find(p => p.des === des),
  near = (a, b, off, what = '') => assert.ok(Math.abs(a - b) <= off, `${what} ${a} is not within ${off} of ${b}`);

/** An exact path past the Earth, with nothing else around: how close it gets in km, and how fast it comes, in km a second. */
function exact(closest, v) {
  const MU = 398600.4418,
    a = MU / v ** 2,
    e = 1 + closest / a,
    b = a * Math.sqrt(e * e - 1),
    n = Math.sqrt(MU / a ** 3);
  return t => {
    let F = Math.asinh((n * t) / e);
    for (let i = 0; i < 60; i++) F -= (e * Math.sinh(F) - F - n * t) / (e * Math.cosh(F) - 1);
    const beat = n / (e * Math.cosh(F) - 1),
      [x, y, u, w] = [a * (e - Math.cosh(F)), b * Math.sinh(F), -a * Math.sinh(F) * beat, b * Math.cosh(F) * beat];
    // Put it at an angle, so that all three numbers are used.
    return [x * 0.6, y, x * 0.8, u * 0.6, w, u * 0.8];
  };
}

test('a few points are enough to follow a path past the Earth', () => {
  for (const [km, v] of [[6800, 15], [13000, 5], [38011, 5.8], [3e5, 13], [2e6, 4]]) {
    const at = Date.UTC(2026, 11, 7),
      path = exact(km, v),
      [x, y, z, a, b, c] = path(0),
      reach = 5 * DAY,
      times = around(km, Math.hypot(a, b, c), reach, reach, 0.5),
      pass = { at, km, v: Math.hypot(a, b, c), path: packed(times.map(t => [at + t, ...path(t / 1000)]), at) };
    assert.deepEqual(placeAt(pass, at), [x, y, z].map(Math.round));
    assert.ok(times.length < 60, `${times.length} points`);
    for (let i = 0; i <= 500; i++) {
      const s = (reach / 1000) * ((i / 250 - 1) ** 3 * 0.999),
        there = path(s).slice(0, 3);
      near(len(sub(placeAt(pass, at + s * 1000), there)), 0, 2 + len(there) * 0.002, `${km} km, ${Math.round(s)} s:`);
    }
    const best = closest(pass);
    near(best.km, km, 2);
    near(best.at, at, 5000);
    near(speedAt(pass, at), Math.hypot(a, b, c), 0.02);
    assert.equal(placeAt(pass, at - reach - 1000), null);
    assert.equal(placeAt(pass, at + reach + 1000), null);
    // The points that a path is drawn with lie in order, and close together where it bends.
    const drawn = beads(pass);
    assert.ok(drawn.every((t, i) => !i || t > drawn[i - 1]));
    assert.deepEqual([drawn[0], drawn.at(-1)], spanOf(pass));
  }
});

test('a row of JPL’s list is read right', () => {
  const fields = ['des', 'orbit_id', 'jd', 'cd', 'dist', 'dist_min', 'dist_max', 'v_rel', 'v_inf', 't_sigma_f', 'h', 'diameter', 'diameter_sigma', 'fullname'],
    apophis = readPass(['99942', '220', '2462240.407091969', '2029-Apr-13 21:46', '0.000254099098170977', '0.000254089441329511', '0.000254108755023123', '7.42249308586014', '5.84135545611464', '< 00:01', '19.09', '0.34', '0.04', ' 99942 Apophis (2004 MN4)'], fields);
  assert.equal(new Date(apophis.at).toISOString().slice(0, 19), '2029-04-13T21:45:03'); // 69 seconds before what JPL's even clock says
  assert.deepEqual({ ...apophis, at: 0 }, { des: '99942', number: 99942, name: 'Apophis', first: '2004 MN4', at: 0, km: 38013, least: 38011, most: 38014, vague: 0, v: 7.42, far: 5.84, h: 19.09, wide: 0.34, body: 'Earth' });
  const fresh = readPass(['2026 XN5', '1', '2461382.0', '', '0.0002', '0.0001', '0.0003', '9', '8', '1_12:30', '29.5', null, null, '       (2026 XN5)'], fields);
  assert.deepEqual([fresh.number, fresh.name, fresh.first, fresh.vague, fresh.wide], [0, '', '2026 XN5', 36.5, null]);
  const numbered = readPass(['137108', '1', '2461625.0', '', '0.0026', '0.0026', '0.0026', '26', '26', '00:02', null, null, null, '137108 (1999 AN10)'], fields);
  assert.deepEqual([numbered.number, numbered.name, numbered.first, numbered.h], [137108, '', '1999 AN10', null]);
});

test('JPL’s clock and ours', () => {
  for (const iso of ['2008-10-07T02:45:40Z', '2014-01-02T03:04:00Z', '2026-12-07T14:15:00Z', '2032-12-22T08:20:00Z']) near(fromJulian(toJulian(Date.parse(iso))), Date.parse(iso), 1);
  near(fromJulian(2451545) - Date.UTC(2000, 0, 1, 12), -65184, 1); // the oldest that we need is of 2006
  near(toJulian(Date.UTC(2026, 0, 1)) - 2461041.5, 69.184 / 86400, 1e-8);
});

test('an answer of Horizons is read right', () => {
  const text = '*** Asteroid\n$$SOE\n2461381.5, A.D. 2026-Dec-07 00:00:00.0000, 1.0E+05,-2.5E+04, 3.0E+03, -1.5E+00, 2.0E+00, 9.9E+00,\n2461381.6, A.D. 2026-Dec-07 02:24:00.0000, 1.1E+05,-2.4E+04, 3.1E+03, -1.4E+00, 2.1E+00, 9.8E+00,\n$$EOE\n***';
  assert.deepEqual(readRows(text), [[2461381.5, 1e5, -2.5e4, 3e3, -1.5, 2, 9.9], [2461381.6, 1.1e5, -2.4e4, 3.1e3, -1.4, 2.1, 9.8]]);
  assert.deepEqual(readRows('No ephemeris'), []);
});

test('the place on the ground below a point', () => {
  const ms = Date.UTC(2024, 0, 21, 0, 32);
  for (const [lat, lon, up] of [[0, 0, 0], [52.6, 12.6, 40], [-41.3, 174.8, 1000], [89.5, -120, 36000]]) {
    const straight = [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)],
      spot = below(apply(earthTurn(ms), add(ground(lat, lon), mul(straight, up))), ms);
    near(spot.lat, lat, 0.001);
    near(spot.lon, lon, 0.02);
    near(spot.up, up, 0.05);
  }
});

test('the daytime sky and the night sky', () => {
  const at = Date.UTC(2026, 11, 7),
    toSun = unit(mul(earth(at), -1)),
    from = side => ({ at, km: 1e5, v: 10, path: [[-4 * 86400, 3.5e6], [0, 1e5], [100, 9e4]].flatMap(([t, d]) => [t, ...mul(toSun, d * side), ...mul(toSun, -1e4 * side)]) });
  assert.ok(cameFrom(from(1)) < 5);
  assert.ok(cameFrom(from(-1)) > 175);
});

test('every path in the file goes where JPL’s own list says', () => {
  assert.ok(now.length > 50 && great.length === 12 && hits.length === 12 && moons.length === 4);
  for (const p of [...now, ...great, ...hits, ...moons]) {
    const { des, at, path } = p,
      times = Array.from({ length: path.length / EACH }, (_, i) => path[i * EACH]),
      [from, to] = spanOf(p);
    assert.equal(path.length % EACH, 0, des);
    assert.ok(path.every(Number.isFinite) && times.every((t, i) => !i || t > times[i - 1]), des);
    assert.ok(from < at && to >= at, des);
  }
  for (const p of [...now, ...great]) {
    const { des, at, km, v, least, most, seen } = p,
      best = closest(p);
    near(best.km, km, 3, `${des}, how close:`);
    near(best.at, at, v < 1 ? 200e3 : 6e3, `${des}, when:`); // the slowest hardly get closer or farther for hours
    near(speedAt(p, at), v, 0.1, `${des}, how fast:`);
    assert.ok(least <= km && km <= most, des);
    assert.ok(seen === undefined || seen === null || /^\d{4}-\d\d-\d\d$/.test(seen), des);
  }
  for (const { at, km, des } of now) assert.ok(at >= data.since - DAY && at <= data.until + DAY && km <= data.within * LUNAR * 1.001, des);
});

test('Apophis is where JPL’s hourly table has it', () => {
  // From Horizons, from the middle of the Earth, in km along J2000 axes. All of them at 46 minutes and 12.7461 seconds past the hour on its even clock.
  const apophis = of(great, '99942');
  for (const [day, x, y, z] of [
    [2462238.907091969, -592375, -348499.9, -384876.5],
    [2462240.032091969, -176950.5, -68608, -86584.7],
    [2462240.282091969, -78317.4, -4095.6, -17294.9],
    [2462240.365425302, -40786.8, 17589.4, 6779.8],
    [2462240.407091969, -19106.5, 27237.4, 18382.8],
    [2462240.448758635, 4209.5, 34553.7, 28412],
    [2462240.532091969, 50100.7, 44320.3, 44442.4],
    [2462241.115425302, 344771.3, 91378.6, 134758.4],
    [2462242.407091969, 973404, 189044.5, 323744.7],
  ])
    near(len(sub(placeAt(apophis, fromJulian(day)), [x, y, z])), 0, 1.5, `on day ${day}:`);
});

test('those that hit come down where people saw them', () => {
  for (const [des, lat, lon, off] of [['2008 TC3', 20.9, 31.8, 1], ['2018 LA', -21.3, 23.3, 1], ['2023 CX1', 49.8, 0.4, 0.8], ['2024 BX1', 52.6, 12.6, 0.8], ['2024 XA1', 60.9, 119.5, 1.5]]) {
    const p = of(hits, des);
    near(p.lat, lat, off, des);
    near(p.lon, lon, off / Math.cos(lat * RAD), des);
  }
  for (const p of hits) {
    const [, end] = spanOf(p),
      ground = below(placeAt(p, end), end);
    near(ground.up, 40, 2, `${p.des}, how high:`);
    near(ground.lat, p.lat, 0.05, p.des);
    near(ground.lon, p.lon, 0.05, p.des);
  }
});

test('second moons come close as often as the list says, and 2024 YR4 misses the Moon', () => {
  for (const p of moons)
    for (const [at, km] of p.near) {
      const there = placeAt(p, at);
      assert.ok(there, p.des);
      near(len(there), km, km * 0.004 + 100, `${p.des} on ${new Date(at).toISOString()}:`);
    }
  const yr4 = closestToMoon(of(great, '2024 YR4'));
  assert.ok(yr4.km > 2e4 && yr4.km < 2.6e4, `${yr4.km}`);
});

test('what the first names mean', () => {
  const read = code => Object.values(texts.readCode(code) ?? {}).join();
  assert.equal(read('2026 XN5'), '138,first,December,2026');
  assert.equal(read('2024 YR4'), '117,second,December,2024');
  assert.equal(read('2026 AA'), '1,first,January,2026');
  assert.equal(read('2004 MN4'), '113,second,June,2004');
  assert.equal(read('2020 CD3'), '79,first,February,2020');
  for (const other of ['4788 P-L', 'A898 PA', '2026 IA', 'Apophis', '']) assert.equal(texts.readCode(other), null, other);
  assert.equal(texts.codeWords('2026 AA'), 'the first find in the first half of January 2026');
});

test('how close, in words', () => {
  assert.equal(texts.closeness(38011), 'closer than TV satellites');
  assert.equal(texts.closeness(LUNAR * 1.02), 'about as far away as the Moon');
  assert.equal(texts.closeness(LUNAR / 3), 'at a third of the distance to the Moon');
  assert.equal(texts.closeness(LUNAR * 0.17), 'at 0.2 times the distance to the Moon');
  assert.equal(texts.closeness(LUNAR * 7.96), 'at 8 times the distance to the Moon');
});

test('every pass has a description, and a size where one is known', () => {
  const today = Date.parse(data.at),
    whole = (text, what) => {
      assert.match(text, /^[A-Z0-9“]/, `${what}: ${text}`);
      assert.match(text, /[.”]$/, `${what}: ${text}`);
      assert.doesNotMatch(text, /undefined|NaN|null|\{| {2}|—|'/, `${what}: ${text}`);
    };
  for (const p of [...great, ...hits, ...moons]) {
    const [line, ...story] = texts.STORY[p.des] ?? [];
    assert.ok(line && story.length, `${p.des} has no story`);
    const says = texts.sayOf(p, new Date(p.at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }), p.at < today);
    assert.ok(says.length <= 62, says);
    for (const text of [says, ...story]) whole(text, p.des);
    assert.ok(texts.sizeOf(p), `${p.des} has no size`);
  }
  for (const { des } of hits) assert.ok(texts.FELL[des]?.length === 2, des);
  for (const p of now) {
    const said = texts.tell(p, today);
    assert.ok(said.length, p.des);
    for (const text of [...said, texts.sayOf(p, 'May 4', p.at < today)]) whole(text, p.des);
    const size = texts.sizeOf(p);
    if (size) {
      assert.ok(size.from > 0 && size.to >= size.from, p.des);
      assert.match(texts.sizeWords(size), /^[\d.,]+( to [\d.,]+)? (cm|meters?|km)$/, p.des);
    }
  }
});

test('a drawing for every size', () => {
  for (const wide of [0.3, 0.6, 1.4, 5, 18, 45, 120, 330, 930, 1800]) {
    const { svg, names } = scaleDrawing(wide * 0.7, wide * 1.5);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${wide}`);
    assert.match(svg, /^<svg[^>]+role="img"/, `${wide}`);
    assert.ok(names.length > 4 && companions(wide).length, `${wide}`);
  }
});
