// Another world in place of the Moon: how large and bright it would be, when it comes up, is full or hides the Sun, and what is said about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FAR, LIKE, STANDINS, dayByNight, fullOver, hidesSun, lightLeft, lightOf, likeOf, luxAt, monthOf, moonsWide, newMoons, riseOf, seenFrom, shadowOn, sizeOf, skyUnder, standsAt, sunLeft, tidesOf, upBetween, wideAt, withRings,
} from '../site/js/swap.js';
import { HOW, SOURCES, WORLDS } from '../site/js/about/swap.js';
import { BODIES, earth, lookToward, moon } from '../site/js/astro.js';
import { MOONS } from '../site/js/moons.js';
import { eclipseOn } from '../site/js/eclipses.js';
import { DEG, RAD, angle, len, mul, sub, unit } from '../site/js/math.js';

const MIN = 6e4,
  HOUR = 60 * MIN,
  DAY = 24 * HOUR,
  KEYS = Object.keys(STANDINS),
  SOLID = KEYS.filter(key => key !== 'hole'),
  FROM = Date.parse('2026-12-24T17:30Z'),
  CITIES = { Shanghai: { lat: 31.23, lon: 121.47 }, London: { lat: 51.5, lon: -0.1 }, Quito: { lat: -0.2, lon: -78.5 }, Sydney: { lat: -33.9, lon: 151.2 } },
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  sunAt = (place, ms) => lookToward(place, unit(mul(earth(ms), -1)), ms).el;

test('they stand in order, and each looks as wide as it should', () => {
  for (const [i, key] of SOLID.entries()) if (i > 1) assert.ok(sizeOf(key) > sizeOf(SOLID[i - 1]), key); // the Moon itself comes first
  near(wideAt(sizeOf('moon')), 0.52, 0.005, 'the Moon');
  near(moonsWide('jupiter'), 41.4, 0.1, 'Jupiter');
  near(moonsWide('earth'), 3.67, 0.01, 'the Earth');
  near(wideAt(sizeOf('earth')) / 2, Math.asin(1 / 60.27) * DEG, 0.01, 'the Moon is 60 times the radius of the Earth away');
  near(sizeOf('hole') * 2e6, 0.22, 0.01, 'the black hole, in millimeters');
});

test('they would take as long to go around as the moons that really have such orbits', () => {
  near(monthOf('moon'), 27.3, 0.1, 'the Moon');
  // By Kepler, a moon at another distance takes (distance)^1.5 as long, and the weight of the Earth makes it a little faster.
  for (const [key, km, days] of [['jupiter', 421800, 1.769], ['saturn', 377400, 2.737], ['neptune', 354760, 5.877], ['uranus', 435910, 8.706]]) {
    const { mass } = STANDINS[key];
    near(monthOf(key), days * (FAR / km) ** 1.5 * Math.sqrt(mass / (mass + STANDINS.earth.mass)), days / 60, key);
  }
  assert.equal(tidesOf('moon'), 1);
  assert.equal(tidesOf('hole'), 1, 'a black hole as heavy as the Moon pulls no harder');
  near(tidesOf('earth'), 81.3, 0.1);
});

test('their light goes by their size, and by how bright their ground or clouds are', () => {
  assert.equal(lightOf('moon'), 1);
  assert.equal(lightOf('hole'), 0);
  // From the Moon, the full Earth is about fifty times as bright as the full Moon is from here.
  near(lightOf('earth'), 49, 2);
  assert.ok(lightOf('venus') > lightOf('earth') && lightOf('io') > lightOf('mars'), 'the brighter ones are not always the larger ones');
  for (const key of SOLID) {
    assert.equal(lightLeft(key, 0), 1, key);
    let last = 1;
    for (let turned = 0.1; turned < Math.PI; turned += 0.1) {
      const left = lightLeft(key, turned);
      assert.ok(left < last && left >= 0, `${key} at ${turned}`);
      last = left;
    }
    assert.ok(last < 0.001, `${key} is dark when it is new`);
  }
  near(lightLeft('moon', Math.PI / 2), 0.09, 0.01, 'half a Moon gives a tenth of the light, not half of it');
  near(lightLeft('jupiter', Math.PI / 2), 1 / Math.PI, 1e-9);
  near(withRings(Math.sin(26.7 * RAD)), 2.2, 0.15, 'Saturn with its rings wide open'); // almost a magnitude, as astronomers see it
  assert.equal(withRings(0), 1);
});

test('what that much light is like', () => {
  assert.equal(likeOf(0), 'Hardly any light');
  assert.match(likeOf(0.25), /under the full Moon/);
  for (const [i, [from, words]] of LIKE.entries()) {
    assert.ok(!i || from > LIKE[i - 1][0]);
    assert.match(words, /^\p{Lu}[^.—]+$/u);
  }
  let last = -1;
  for (const lux of [0, 0.1, 0.25, 1, 5, 50, 500, 2000, 5e4]) {
    const light = dayByNight(lux);
    assert.ok(light >= last && light < 0.6, `${lux} lux`);
    last = light;
  }
  assert.equal(dayByNight(0.25), 0, 'moonlight does not make a day');
});

test('they come up over every city, from the first of them to all of them', () => {
  for (const [name, place] of Object.entries(CITIES))
    for (const key of ['moon', 'saturn', 'jupiter']) {
      const { edge, all } = riseOf(key, place, FROM),
        half = wideAt(sizeOf(key)) / 2;
      near(standsAt(place, edge).el, -half, 0.13, `${key} over ${name}`); // to the minute
      near(standsAt(place, all).el, half, 0.13, `${key} over ${name}`);
      assert.ok(edge > FROM && all > edge && all - edge < 5 * HOUR, `${key} over ${name}: ${(all - edge) / HOUR} hours`);
    }
  // The Moon takes two minutes for that. Jupiter is forty times as wide.
  const { edge, all } = riseOf('jupiter', CITIES.Quito, FROM);
  assert.ok(all - edge > 80 * MIN);
  assert.equal(riseOf('moon', { lat: 89.9, lon: 0 }, FROM), null, 'at the pole it stays up or down for two weeks');
});

test('there is always a dark sky with it to go to', () => {
  for (const [name, place] of Object.entries({ ...CITIES, Tromsø: { lat: 69.6, lon: 18.9 } }))
    for (let days = 0; days < 30; days += 3) {
      const ms = seenFrom(place, FROM + days * DAY);
      assert.ok(ms >= FROM + days * DAY && ms < FROM + (days + 20) * DAY, name);
      assert.ok(standsAt(place, ms).el > 6 && sunAt(place, ms) < -4.9, `${name}, ${days} days on`);
    }
  const { from, to } = upBetween('moon', CITIES.London, FROM, FROM + 3 * DAY)[1];
  assert.ok(to - from > 5 * HOUR && to - from < 20 * HOUR, 'up for part of the day');
});

test('when it is full, the shadow of the Earth lies on the large ones', () => {
  const place = CITIES.Shanghai,
    ms = fullOver(place, FROM),
    turned = angle(mul(moon(ms), -1), sub(earth(ms), moon(ms)));
  assert.ok(ms > FROM && ms < FROM + 32 * DAY && turned < 8 * RAD);
  assert.ok(standsAt(place, ms).el > 10 && sunAt(place, ms) < -6);
  for (const key of ['neptune', 'uranus', 'saturn', 'jupiter']) {
    const spot = shadowOn(key, ms);
    near(len(sub(spot, moon(ms))), sizeOf(key), 1, `${key}: on its ground`);
    near(angle(spot, earth(ms)), 0, 1e-9, `${key}: in line with the Sun and the Earth`);
    assert.ok(len(spot) > len(earth(ms)), `${key}: on the far side of the Earth`);
  }
  assert.equal(shadowOn('mars', ms), null, 'the small ones are all in it, or not at all');
  assert.equal(shadowOn('jupiter', ms + 14.8 * DAY), null, 'and never when it is new');
});

test('the Moon itself hides the Sun when an eclipse says so', () => {
  const luxor = { lat: 25.7, lon: 32.65 },
    { whole } = eclipseOn('2027-08-02').from(luxor),
    [newMoon] = newMoons(Date.parse('2027-07-25T00:00Z'), 1),
    hidden = hidesSun('moon', luxor, newMoon);
  near(newMoon, Date.parse('2027-08-02T10:05Z'), 2 * MIN);
  near(hidden.from, whole.start, 4000);
  near(hidden.to, whole.end, 5000);
  assert.equal(hidden.ends, false);
  assert.equal(hidesSun('moon', CITIES.Shanghai, newMoon), null);
  const once = newMoons(FROM);
  assert.equal(once.length, 13);
  for (const [i, ms] of once.entries()) if (i) near(ms - once[i - 1], 29.5 * DAY, 0.4 * DAY);
});

test('the largest hide it for more than a day, every month', () => {
  for (const [name, place] of Object.entries(CITIES))
    for (const key of ['saturn', 'jupiter']) {
      const all = newMoons(FROM).map(newMoon => hidesSun(key, place, newMoon, FROM)).filter(Boolean),
        [{ ms, ends, from, to }] = all;
      assert.ok(all.length > 3, `${key} over ${name}: ${all.length} times a year`);
      assert.ok(to - from > 28 * HOUR && to - from < 48 * HOUR, `${key} over ${name}: ${(to - from) / HOUR} hours`);
      assert.equal(ms, ends ? to : from);
      assert.ok(sunAt(place, ms) > 4, 'while the Sun is up');
      const dark = sunLeft(key, place, ms + (ends ? -MIN : MIN)),
        light = sunLeft(key, place, ms + (ends ? 5 : -5) * MIN);
      assert.ok(dark === 0 && light > 0 && light < 0.5, `${key} over ${name}: ${dark}, ${light}`);
      // Then it is night, and low in the sky too, because nobody within hundreds of kilometers sees the Sun.
      const under = skyUnder(key, place, (from + to) / 2);
      assert.ok(under.deep === 1 && under.overhead === 0 && under.around.every(l => l === 0));
    }
  assert.equal(skyUnder('jupiter', CITIES.London, newMoons(FROM)[0] + 7 * DAY).around, null, 'a week later it is far from the Sun');
  assert.ok(luxAt('jupiter', FROM) > 1000 && luxAt('hole', FROM) === 0, 'and in between it lights up the night');
});

test('the words about them are complete, and fit on the picture', () => {
  assert.deepEqual(Object.keys(WORLDS), KEYS);
  for (const [key, { line, text }] of Object.entries(WORLDS)) {
    assert.ok(line.length <= 62, `${line.length} characters are too many: ${line}`);
    assert.ok(text.length > 1, key);
    for (const t of [line, ...text]) {
      assert.match(t, /^[\p{Lu}\d“].*[.”]$/u, t);
      assert.doesNotMatch(t, /[—'"]| {2}/, t);
    }
    assert.ok(key === 'hole' || BODIES[key], key);
    assert.ok(!MOONS[key] || new RegExp(BODIES[key].name).test(line), key);
  }
  for (const t of HOW) assert.match(t, /^\p{Lu}[^—'"]*\.$/u);
  for (const [url, what, who] of SOURCES) assert.ok(/^https:\/\//.test(url) && what && who, url);
});

test('each has its own small picture to press, in one strip', () => {
  const strip = readFileSync(new URL('../site/art/swap.webp', import.meta.url)),
    css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8'),
    [, wide, high] = css.match(/\.picks i \{[^}]*width: (\d+)px; height: (\d+)px/),
    at = strip.indexOf('VP8X');
  assert.ok(at > 0, 'it can be seen through around them');
  const size = i => 1 + strip.readUIntLE(at + 8 + 4 + i * 3, 3);
  assert.deepEqual([size(0) / size(1), size(1) % high], [(KEYS.length * wide) / high, 0]);
});
