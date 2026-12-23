// The day someone was born: how far its light has come, which star that makes theirs, and what there was to see.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FIRST, SHARED, YEAR, birthdays, comingOf, daysBetween, elsewhere, firstTotal, landmarksOf, moonOf, noonOf, reachOf, roundNumbers, signsOf, starOf, travelled,
} from '../site/js/born.js';

const NOW = Date.parse('2026-12-24T12:00Z'),
  at = day => Date.parse(`${day}T12:00Z`),
  file = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url)),
  near = (found, wanted, off, what) => assert.ok(Math.abs(found - wanted) <= off, `${what}: ${found}, not ${wanted}`);

/** The stars of our sky, the way the page has them. */
const sky = file('stars.bin'),
  facts = file('starfacts.bin'),
  names = new Map(JSON.parse(file('starnames.json'))),
  stars = Array.from({ length: sky.length / 8 }, (_, i) => ({
    dec: (sky.readInt16LE(i * 8 + 2) / 32767) * 90,
    mag: sky.readInt16LE(i * 8 + 4) / 1000,
    ly: facts.readUInt16LE(i * 8) ? 2 ** (facts.readUInt16LE(i * 8) / 4000) : null,
  })),
  named = i => names.has(i) && !/\d/.test(names.get(i)),
  starFor = (years, lat = 31) => starOf(stars, years, lat, named);

test('a day is taken only if there was one', () => {
  assert.equal(noonOf('1999-03-14', 0, NOW), at('1999-03-14'));
  for (const day of ['1999-02-29', '1999-13-01', '1999-3-4', 'yesterday', '', undefined, null, '1799-12-31', '2027-01-01', '12999-01-01']) assert.equal(noonOf(day, 0, NOW), null, String(day));
  assert.ok(noonOf('2000-02-29', 0, NOW) && noonOf(FIRST, 0, NOW));
  // Noon comes to Shanghai eight hours before it comes to Greenwich, and to New York five hours after.
  near((noonOf('1999-03-14', 121.5, NOW) - at('1999-03-14')) / 36e5, -8.1, 1e-9, 'Shanghai');
  near((noonOf('1999-03-14', -75, NOW) - at('1999-03-14')) / 36e5, 5, 1e-9, 'New York');
  // Someone born today is not born later than now, and in New Zealand it can already be tomorrow.
  const morning = Date.parse('2026-12-23T20:00Z');
  assert.equal(noonOf('2026-12-24', 0, morning), morning);
  assert.equal(noonOf('2026-12-25', 0, morning), null);
});

test('light comes one light-year in a year, and birthdays come once', () => {
  near(reachOf(at('1999-03-14'), NOW), 27.78, 0.01, 'light-years');
  assert.equal(birthdays('1999-03-14', '2026-12-24'), 27);
  assert.equal(birthdays('1999-12-24', '2026-12-24'), 27);
  assert.equal(birthdays('1999-12-25', '2026-12-24'), 26);
  assert.equal(birthdays('2026-12-24', '2026-12-24'), 0);
  near(travelled(NOW - YEAR, NOW) / 1e6, 940, 1, 'million km around the Sun in a year');
});

test('everyone gets a star that they can see, and whose distance fits', () => {
  for (const lat of [-55, -34, 0, 31, 52, 65])
    for (let years = 0; years < 226; years += 0.5) {
      const found = starFor(years, lat);
      assert.ok(found, `${years} years at ${lat}`);
      const { ly, mag, dec } = stars[found.i],
        what = `${years} years at ${lat}: ${names.get(found.i)}, ${ly.toFixed(1)} light-years`;
      assert.ok(90 - Math.abs(dec - lat) > 8, `${what}, never rises`);
      if (found.next) assert.ok(ly > years && ly < years + 9 && mag <= 4.5, what);
      else assert.ok(Math.abs(ly - years) < Math.max(0.45, years * 0.012) && mag <= 5.5, what);
    }
  // These are at 8.6, 16.7, 25.0, 36.7, 42.8 and 66.6 light-years: https://en.wikipedia.org/wiki/List_of_brightest_stars
  for (const [years, name] of [[8.6, 'Sirius'], [16.7, 'Altair'], [25, 'Vega'], [36.7, 'Arcturus'], [42.8, 'Capella'], [66.6, 'Aldebaran']]) assert.equal(names.get(starFor(years).i), name);
  // Alpha Centauri is the first of all, but not for those who never see it.
  assert.equal(names.get(starFor(2, -34).i), 'Rigil Kentaurus');
  assert.equal(names.get(starFor(2, 31).i), 'Sirius');
});

test('the light passes the stars in the order in which they stand', () => {
  const passed = landmarksOf(stars, named, 60, 12, 2),
    ahead = comingOf(stars, named, 60, 3);
  assert.equal(passed.length, 12);
  passed.forEach((i, n) => assert.ok(stars[i].ly <= 60 && (!n || stars[i].ly - stars[passed[n - 1]].ly >= 2), names.get(i)));
  for (const name of ['Rigil Kentaurus', 'Sirius', 'Vega', 'Arcturus']) assert.ok(passed.some(i => names.get(i) === name), name);
  assert.equal(ahead.length, 3);
  ahead.forEach((i, n) => assert.ok(stars[i].ly > (n ? stars[ahead[n - 1]].ly - 1e-9 : 60) && stars[i].mag <= 3, names.get(i)));
});

test('years on other planets are as long as they should be', () => {
  // In our days, from https://nssdc.gsfc.nasa.gov/planetary/factsheet/
  const days = { mercury: 88, venus: 224.7, mars: 687, jupiter: 4331, saturn: 10747, uranus: 30589, neptune: 59800 },
    ms = at('2000-01-01'),
    list = elsewhere(ms, NOW);
  assert.equal(list.length, 7);
  for (const { key, age, next } of list) {
    near(age / ((NOW - ms) / 864e5 / days[key]), 1, 0.01, key);
    assert.ok(next > NOW && next - NOW <= days[key] * 864e5 * 1.01, `the next birthday on ${key}`);
  }
});

test('days are counted by the calendar, and round numbers can be today', () => {
  assert.equal(daysBetween('1999-03-14', '2026-12-24'), 10147);
  assert.equal(daysBetween('2026-12-24', '2026-12-24'), 0);
  assert.equal(roundNumbers(10147).days, 11000);
  assert.equal(roundNumbers(10000).days, 10000);
  assert.deepEqual(roundNumbers(0), { days: 1000, billions: 1, on: 11574 }); // 31.7 years
  assert.equal(roundNumbers(11574).billions, 1);
  assert.equal(roundNumbers(11575).billions, 2);
});

test('the sky of that day is the right one', () => {
  assert.deepEqual(signsOf(at('1999-03-14')), ['Pisces']);
  assert.deepEqual(signsOf(at('1985-08-01')), ['Leo']);
  assert.deepEqual(signsOf(at('2010-01-05')), ['Capricorn']);
  assert.equal(signsOf(Date.parse('2024-03-20T03:06Z')).length, 2, 'the Sun got to Aries at that very moment');
  assert.equal(moonOf(Date.parse('1999-08-11T11:00Z')).shape, 'New');
  assert.equal(moonOf(Date.parse('2000-01-21T05:00Z')).shape, 'Full'); // both were eclipses
  assert.match(moonOf(at('1969-07-20')).shape, /^A crescent, growing$/);
  // https://eclipse.gsfc.nasa.gov/SEcat5/SE1901-2000.html
  for (const [day, key] of [['1999-03-14', '1999-08-11'], ['1969-07-20', '1970-03-07'], ['1990-04-24', '1990-07-22'], ['1879-03-14', '1880-01-11']]) assert.equal(firstTotal(at(day)).key, key, `the first after ${day}`);
});

test('the days that everyone shares are real days, with something to say', () => {
  const days = Object.keys(SHARED);
  assert.deepEqual(days, [...days].sort());
  for (const [day, [title, text]] of Object.entries(SHARED)) {
    assert.ok(noonOf(day, 0, NOW), day);
    assert.match(title, /^[A-Z].*[^.]$/, day);
    assert.match(text, /^[A-Z].*\.$/, day);
    assert.doesNotMatch(title + text, /[—'"]/, day);
  }
});
