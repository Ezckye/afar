// When to look at the sky of another place, and where to: in a dark night, away from the band of the Milky Way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayFor, momentFor, moonlightAt } from '../site/js/vantage.js';
import { NORTH } from '../site/js/elsewhere.js';
import { lookToward } from '../site/js/astro.js';
import { standsAt as sunAt } from '../site/js/suns.js';
import { DEG, dot, len } from '../site/js/math.js';

const DAY = 864e5,
  CITIES = [
    { name: 'Shanghai', lat: 31.22, lon: 121.46 },
    { name: 'London', lat: 51.51, lon: -0.13 },
    { name: 'New York', lat: 40.71, lon: -74.01 },
    { name: 'Quito', lat: -0.22, lon: -78.51 },
    { name: 'Singapore', lat: 1.35, lon: 103.82 },
    { name: 'Buenos Aires', lat: -34.61, lon: -58.38 },
    { name: 'Sydney', lat: -33.87, lon: 151.21 },
    { name: 'Ushuaia', lat: -54.8, lon: -68.3 },
  ],
  /** How far a direction is from the band of the Milky Way, in degrees. */
  off = dir => Math.abs(Math.asin(dot(dir, NORTH)) * DEG);

test('a full Moon high up is as light as one, a new one gives nothing', () => {
  const [SHANGHAI] = CITIES;
  // Full on December 24, 2026, 01:28 UTC, new on January 7, 2027
  assert.ok(moonlightAt(SHANGHAI, Date.parse('2026-12-23T16:30Z')) > 0.95);
  assert.ok(moonlightAt(SHANGHAI, Date.parse('2027-01-07T04:00Z')) < 0.01);
  assert.equal(moonlightAt(SHANGHAI, Date.parse('2026-12-24T04:00Z')), 0, 'it is down at noon');
});

test('in every month, every city gets a dark night and a place in the sky away from the band', () => {
  for (const place of CITIES)
    for (let month = 0; month < 12; month++) {
      const now = Date.UTC(2027, month, 3 + ((month * 7) % 25), month * 2),
        { at, az, alt, dir } = momentFor(place, now),
        which = `${place.name}, ${new Date(at).toISOString()}`;
      assert.ok(at >= now && at < now + 45 * DAY, `${which}, asked on ${new Date(now).toISOString()}`);
      assert.ok(sunAt(place, at).el < (Math.abs(place.lat) > 48 ? -9 : -17), `${which}: Sun ${sunAt(place, at).el}`);
      assert.ok(moonlightAt(place, at) < 0.02, `${which}: Moon ${moonlightAt(place, at)}`);
      assert.ok(alt >= 36 && alt <= 48 && az >= 0 && az < 360, which);
      assert.ok(Math.abs(len(dir) - 1) < 1e-9 && Math.abs(lookToward(place, dir, at).el - alt) < 0.3, `${which}: ${lookToward(place, dir, at).el}`);
      assert.ok(off(dir) > 35 && off(dir) < 78, `${which}: ${off(dir)} degrees from the band`);
    }
});

test('who asks in such a night does not have to wait', () => {
  const [SHANGHAI] = CITIES,
    { at } = momentFor(SHANGHAI, Date.parse('2027-01-08T03:00Z')),
    later = at + 20 * 6e4;
  assert.equal(momentFor(SHANGHAI, later).at, later);
});

test('where the Sun does not set, the first dark night after the summer', () => {
  const TROMSO = { name: 'Tromsø', lat: 69.65, lon: 18.96 },
    { at } = momentFor(TROMSO, Date.parse('2027-06-20T10:00Z'));
  assert.ok(at > Date.parse('2027-08-20Z') && at < Date.parse('2027-10-10Z'), new Date(at).toISOString());
  assert.ok(sunAt(TROMSO, at).el < -10);
  // And where it does not rise there is no day to look at
  assert.equal(momentFor(TROMSO, Date.parse('2026-12-20T10:00Z')).sunny, false);
  for (const lat of [90, -90, 89.9]) for (const day of ['2026-12-21', '2027-06-21', '2027-03-20']) assert.ok(Number.isFinite(momentFor({ name: 'Pole', lat, lon: 0 }, Date.parse(day)).at));
});

test('the day after it: the Sun is up, and the thick of the stars stands on another side', () => {
  for (const place of CITIES)
    for (const month of [0, 3, 6, 9]) {
      const night = momentFor(place, Date.UTC(2027, month, 5, 12)),
        { from, to, az, alt } = dayFor(place, night),
        sun = sunAt(place, to),
        which = `${place.name}, ${new Date(to).toISOString()}`;
      assert.ok(night.sunny, which);
      assert.ok(from < to && to - from < DAY, which);
      assert.ok(sunAt(place, from).el < -5, `${which}: begins with the Sun ${sunAt(place, from).el} high`);
      assert.ok(sun.el > 8, `${which}: Sun ${sun.el}`);
      assert.ok(Math.abs(((az - sun.az + 540) % 360) - 180) > 50, `${which}: ${az} next to the Sun at ${sun.az}`);
      assert.ok(alt > 20 && alt <= 60, which);
    }
});
