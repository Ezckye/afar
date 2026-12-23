// Earthquakes: when their waves arrive, what the numbers mean, and which plate is where.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrival, wavesFrom, ANGLES, DEPTHS } from '../site/js/inside.js';
import { homes, noticed, often, placeIn, quakesFrom, small } from '../site/js/quakes.js';
import { APART, PAST, TOGETHER, makePlates } from '../site/js/plates.js';
import { GREAT } from '../site/js/about/quakes.js';

const file = (path, from = '../site/data/') => JSON.parse(readFileSync(new URL(from + path, import.meta.url)));

test('waves arrive when the standard tables say', () => {
  // The first P and S waves in the model IASP91, as computed by ObsPy's TauP: depth in km, degrees around the Earth, kind, seconds.
  let worst = 0;
  const shadow = [];
  for (const [depth, degrees, wave, seconds] of file('waves.json', './')) {
    const ours = arrival(wave, degrees, depth);
    if (ours === null) shadow.push(degrees);
    else worst = Math.max(worst, Math.abs(ours - seconds));
  }
  assert.ok(worst < 0.1, `${worst.toFixed(2)} s off`);
  assert.ok(shadow.length <= 2 && shadow.every(d => d > 95 && d < 145), 'only at the edge of the shadow is there nothing to compare');
});

test('the core throws a shadow', () => {
  for (const degrees of [110, 125, 138]) assert.equal(arrival('p', degrees, 10), null);
  for (const degrees of [115, 150, 180]) assert.equal(arrival('s', degrees, 10), null);
  for (const degrees of [30, 90, 150, 180]) assert.ok(arrival('p', degrees, 10) > 0);
  const { s } = wavesFrom(10),
    halfWayIn = Math.round(0.4 * (DEPTHS - 1)) * ANGLES;
  assert.equal(Math.max(...s.straight.power.slice(halfWayIn, halfWayIn + ANGLES)), 0, 'no S waves in the liquid');
});

test('what a place notices of an earthquake', () => {
  const japan = GREAT.find(q => q.id === 'japan-2011'),
    boulder = noticed(japan, { lat: 40.015, lon: -105.27 });
  assert.ok(Math.abs(boulder.degrees - 79) < 1.5 && boulder.p < boulder.s && boulder.s < boulder.slow);
  assert.ok(boulder.sway > 5 && boulder.sway < 30, `${boulder.sway} mm`);
  assert.equal(noticed({ ...japan, deep: 600 }, { lat: 40, lon: -105 }).sway, null, 'deep ones hardly make surface waves');
});

test('numbers are put in plain words', () => {
  assert.deepEqual(placeIn('55 km SSW of Sarangani, Philippines'), { name: 'Sarangani, Philippines', off: '55 km south-southwest of Sarangani, Philippines' });
  assert.deepEqual(placeIn('8 km NW of The Geysers, CA'), { name: 'The Geysers, California', off: '8 km northwest of The Geysers, California' });
  assert.deepEqual(placeIn('central Mid-Atlantic Ridge'), { name: 'Central Mid-Atlantic Ridge', off: null });
  assert.equal(often(9.1).slice(0, 10), 'about once');
  assert.match(often(5), /times a day/);
  assert.equal(homes(9.5).endsWith('million'), true);
  assert.equal(small(0.0004), 'a thousandth of a millimeter');
  for (let mag = 4.5; mag < 9.6; mag += 0.1) assert.doesNotMatch(often(mag) + homes(mag), /NaN|undefined|Infinity|\b0\b/, mag);
});

test('the list has only earthquakes of this week, strongest first', () => {
  const now = Date.now(),
    one = (id, mag, days, type = 'earthquake') => ({ id, properties: { type, mag, time: now - days * 864e5, place: '10 km N of Somewhere' }, geometry: { coordinates: [10, 20, 30] } }),
    list = quakesFrom({ features: [one('a', 5, 1), one('b', 6, 2), one('c', 7, 8), one('d', 8, 1, 'quarry blast'), one('e', 6, 1), { id: 'f', properties: { type: 'earthquake', mag: 5 }, geometry: null }] }, now);
  assert.deepEqual(list.map(q => q.id), ['e', 'b', 'a']);
});

test('every place is on the right plate', () => {
  const plates = makePlates(file('plates.json'));
  for (const [name, lat, lon, code] of [
    ['Shanghai', 31.22, 121.46, 'YA'],
    ['New York', 40.75, -73.98, 'NA'],
    ['Los Angeles', 34.05, -118.25, 'PA'],
    ['San Diego', 32.72, -117.16, 'PA'],
    ['Honolulu', 21.3, -157.86, 'PA'],
    ['London', 51.5, -0.12, 'EU'],
    ['Istanbul', 41.01, 28.97, 'EU'],
    ['Ankara', 39.93, 32.86, 'AT'],
    ['Nairobi', -1.28, 36.82, 'SO'],
    ['Lagos', 6.45, 3.4, 'AF'],
    ['Delhi', 28.61, 77.21, 'IN'],
    ['Riyadh', 24.71, 46.67, 'AR'],
    ['Sydney', -33.87, 151.21, 'AU'],
    ['the South Pole', -90, 0, 'AN'],
    ['the North Pole', 89.9, 0, 'NA'],
    ['Easter Island', -27.11, -109.35, 'NZ'],
  ])
    assert.equal(plates.under({ lat, lon }), code, name);
  const all = [...plates.byCode.values()];
  assert.equal(all.length, 52);
  assert.ok(Math.abs(all.reduce((sum, p) => sum + p.area, 0) - 510) < 2, 'together they cover the Earth');
  assert.equal(new Set(all.map(p => p.key)).size, 52);
  for (const { key } of all) assert.match(key, /^[a-z]+(-[a-z]+)*$/);
  const what = (a, b) => plates.neighbors(a).find(n => n.other === b);
  assert.ok(what('NZ', 'SA').kind === TOGETHER && Math.abs(what('NZ', 'SA').pace - 78) < 3);
  assert.equal(what('AN', 'AU').kind, APART);
  assert.equal(what('AT', 'EU').kind, PAST);
  assert.deepEqual({ ...what('SA', 'NZ'), other: 'SA' }, what('NZ', 'SA'));
});
