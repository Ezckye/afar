// Meteor showers: when they peak, how many there are to see from a place, and which way they fly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOWERS, STORMS, bestNear, brightnesses, faintest, flight, peakOf, seenFrom, solarLongitude, spanOf, stormAt, strength } from '../site/js/meteors.js';
import { STORMY, STORY, PARENT } from '../site/js/about/showers.js';
import { lookToward } from '../site/js/astro.js';
import { moonSky, sunHeight } from '../site/js/place.js';
import { DEG, angle, cross, dot, len, sub, unit } from '../site/js/math.js';

const DAY = 864e5,
  SHANGHAI = { lat: 31.23, lon: 121.47 },
  SYDNEY = { lat: -33.87, lon: 151.21 };

test('showers peak when the International Meteor Organization says they do', () => {
  for (const [key, when] of [
    ['quadrantids', '2027-01-04T03:25Z'],
    ['lyrids', '2027-04-23T01:40Z'],
    ['perseids', '2027-08-13T08:00Z'],
    ['leonids', '2027-11-18T06:00Z'],
    ['geminids', '2027-12-14T20:00Z'],
    ['ursids', '2026-12-22T22:00Z'],
  ]) {
    const ms = Date.parse(when);
    for (const from of [-120, 0, 150]) assert.ok(Math.abs(peakOf(key, ms + from * DAY) - ms) < 25 * 6e4, `${key} ${new Date(peakOf(key, ms + from * DAY)).toISOString()}`);
  }
});

test('storms came when Earth was where their dust is', () => {
  assert.ok(Math.abs(solarLongitude(STORMS['leonids/1966'].ms) - 235.16) < 0.01); // Brown, 1999
  assert.ok(Math.abs(solarLongitude(STORMS['leonids/2001'].ms) - 236.46) < 0.01); // International Meteor Organization
  for (const { ms, of, place, best, half } of Object.values(STORMS)) {
    assert.ok(lookToward(place, SHOWERS[of].from, ms).el > 35 && sunHeight(place, ms) < -12, `${place.name} was dark, with the shower well up`);
    assert.equal(stormAt({ ms, best, half }, ms), best);
    assert.ok(Math.abs(stormAt({ ms, best, half }, ms - half[0] * 6e4) - best / 2) < 1);
  }
});

test('a shower is strongest at its peak and gone when it is over', () => {
  for (const key of Object.keys(SHOWERS)) {
    const peak = peakOf(key, Date.parse('2027-06-01')),
      [from, to] = spanOf(key, peak),
      at = ms => strength(key, ms, peak);
    assert.ok(from <= peak && peak < to && to - from < 70 * DAY, key);
    assert.ok(Math.abs(at(peak) / SHOWERS[key].best - 1) < 1e-3, key);
    let last = Infinity;
    for (let t = peak; t < to; t += DAY / 4) assert.ok(at(t) <= last * 1.001 && at(t) > 0, key), (last = at(t));
    assert.equal(at(from - DAY), 0);
    assert.equal(at(to + DAY), 0);
  }
});

test('moonlight and twilight hide the faint ones', () => {
  const full = Date.parse('2026-12-23T16:00Z'), // it is overhead in Shanghai
    dark = Date.parse('2027-01-08T18:00Z');
  assert.ok(moonSky(SHANGHAI, full).lit > 0.99 && moonSky(SHANGHAI, full).el > 60);
  assert.ok(faintest(SHANGHAI, full) > 3.6 && faintest(SHANGHAI, full) < 4.6);
  assert.ok(faintest(SHANGHAI, dark) > 6.3 && faintest(SHANGHAI, dark) < 6.6);
  assert.ok(faintest(SHANGHAI, Date.parse('2027-01-08T09:40Z')) < 5.5); // half an hour after sunset
});

test('nobody sees more than there are, or anything from below the horizon', () => {
  const peak = peakOf('perseids', Date.parse('2027-08-10')),
    { best, from } = SHOWERS.perseids;
  for (let h = -24; h < 24; h++) {
    const ms = peak + h * 36e5,
      seen = seenFrom(SHANGHAI, SHOWERS.perseids, best, ms);
    assert.ok(seen >= 0 && seen <= best);
    if (lookToward(SHANGHAI, from, ms).el <= 0) assert.equal(seen, 0);
  }
  const { count, el, dark, ms } = bestNear(SHANGHAI, 'perseids', peak);
  assert.ok(count > 40 && count < best && el > 45 && ms >= dark.start && ms <= dark.end);
  assert.equal(bestNear(SYDNEY, 'ursids', peakOf('ursids', peak)), null, 'the Little Dipper never rises over Sydney');
});

test('they fly side by side, away from one spot', () => {
  const from = unit([0.3, 0.5, 0.8]),
    up = [0, 0, 1];
  for (const dir of [[1, 0, 0.4], [-0.4, 0.2, 1], [0.1, -1, 0.3], [0.31, 0.5, 0.8]].map(unit)) {
    const { start, end, seconds } = flight(dir, { from, speed: 59 }, up, 0.4),
      [a, b] = [unit(start), unit(end)];
    assert.ok(angle(a, dir) < 1e-6);
    assert.ok(angle(unit(sub(start, end)), from) < 1e-6);
    assert.ok(Math.abs(dot(unit(cross(a, b)), from)) < 1e-6, 'traced backward, its path leads to the spot');
    assert.ok(angle(b, from) > angle(a, from));
    assert.ok(Math.abs(len(sub(start, end)) / 59 - seconds) < 1e-9 && seconds > 0.1 && seconds < 2.5);
    assert.ok(angle(a, b) * DEG < 40);
  }
});

test('few are bright', () => {
  for (const { key, faint } of Object.values(SHOWERS)) {
    const pick = brightnesses(faint, 6.5),
      all = Array.from({ length: 400 }, (_, i) => pick((i + 0.5) / 400));
    assert.ok(Math.max(...all) <= 6.5 && all.filter(m => m < -1).length < 60, key);
    assert.ok(all.reduce((a, b) => a + b) / 400 > 1, key);
  }
});

test('there is something to say about every shower and every storm', () => {
  const reads = (text, whose) => {
    assert.match(text, /^[“\d\p{Lu}].*[.”]$/su, whose);
    assert.doesNotMatch(text, /[—'"]| {2}|\.\./, whose);
  };
  assert.deepEqual(Object.keys(STORY).sort(), Object.keys(SHOWERS).sort());
  assert.deepEqual(Object.keys(STORMY).sort(), Object.keys(STORMS).sort());
  for (const key of Object.keys(PARENT)) assert.ok(SHOWERS[key], key);
  for (const [key, texts] of [...Object.entries(STORY), ...Object.entries(STORMY)]) for (const t of texts) reads(t, key);
});
