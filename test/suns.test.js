// Another star in place of the Sun: how wide and bright it would be, the color of the sky under it, when to look, and what is said about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  COMPANION, DAYLIGHT, KEYS, SUNS, TODAY, colorOf, companionAt, dazzles, farOf, glow, halfOf, lampAt, lampHeight, lightOf, likeOf, nightOf, noonOf, outshines, riseOf, seemsOf, seenFrom, skyOf, standsAt, swallows, upBetween, warmthOf, wayTo, yearOf,
} from '../site/js/suns.js';
import { EYES, HOW, SOURCES, STARS } from '../site/js/about/suns.js';
import { KNOWN } from '../site/js/about/stars.js';
import { DEG, RAD, angle, dot, len, unit } from '../site/js/math.js';

const MIN = 6e4,
  HOUR = 60 * MIN,
  DAY = 24 * HOUR,
  BRIGHT = KEYS.filter(key => key !== 'hole'),
  FROM = Date.parse('2026-12-24T20:30Z'),
  CITIES = { Shanghai: { lat: 31.23, lon: 121.47 }, London: { lat: 51.5, lon: -0.1 }, Quito: { lat: -0.2, lon: -78.5 }, Sydney: { lat: -33.9, lon: 151.2 } },
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  /** How much stronger the strongest of the three is than the weakest. */
  colorful = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b);

test('under the Sun itself, the sky has the colors that it always had', () => {
  for (const used of [0, 0.3, 1]) for (const [i, hue] of skyOf(SUNS.sun, used).hues.entries()) for (const [c, v] of hue.entries()) near(v, TODAY[i][c], 1e-9, `color ${i} after ${used}`);
  assert.equal(seemsOf(lightOf('sun')), 1);
  assert.equal(dazzles(lightOf('sun')), 1);
  assert.equal(outshines(lightOf('sun')), 1);
});

test('something that glows has the color that others give for it', () => {
  // The standard light bulb of the CIE, illuminant A, glows at 2856 K: x = 0.44757, y = 0.40745. Their tables for 5000 and 10000 K are below it.
  const back = [[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.072175], [0.0193339, 0.119192, 0.9503041]];
  for (const [kelvin, x, y] of [[2856, 0.44757, 0.40745], [5000, 0.3451, 0.3516], [10000, 0.2807, 0.2884]]) {
    const xyz = back.map(row => dot(row, colorOf(glow(kelvin)).rgb)),
      all = xyz[0] + xyz[1] + xyz[2];
    near(xyz[0] / all, x, 0.004, `${kelvin} K, x`);
    near(xyz[1] / all, y, 0.004, `${kelvin} K, y`);
  }
});

test('they are as wide and as hot as on the pages about the stars themselves', () => {
  for (const [key, name] of [['alpha', 'Rigil Kentaurus'], ['sirius', 'Sirius'], ['altair', 'Altair'], ['pollux', 'Pollux'], ['arcturus', 'Arcturus'], ['aldebaran', 'Aldebaran'], ['rigel', 'Rigel'], ['betelgeuse', 'Betelgeuse']]) {
    const [kelvin, wide] = KNOWN[name],
      its = SUNS[key];
    assert.ok(Math.abs(its.kelvin / kelvin - 1) < 0.05, `${name}: ${its.kelvin} K here, ${kelvin} K there`);
    assert.ok(Math.abs(its.wide / wide - 1) < 0.1, `${name}: ${its.wide} here, ${wide} there`);
  }
});

test('width, light, warmth and years follow from that', () => {
  near(2 * halfOf('sun') * DEG, 0.533, 0.001, 'the Sun');
  near(2 * halfOf('arcturus') * DEG, 13.6, 0.1, 'Arcturus');
  near(2 * halfOf('rigel') * DEG, 40.3, 0.3, 'Rigel');
  near(2 * halfOf('old') * DEG, 87.7, 0.5, 'the old Sun');
  assert.equal(halfOf('hole'), 0);
  for (const key of BRIGHT) {
    const { kelvin, wide, power } = SUNS[key];
    near(Math.log(power), Math.log(wide ** 2 * (kelvin / 5772) ** 4), 0.2, `${key}: what it gives off goes by its size and its heat, as far as those who measured them agree`);
    near(warmthOf(key, true), 15, 0.5, `${key}, where it is as warm as here`);
    if (key !== 'sun') assert.ok(farOf(key, true) > 1 === power > 1, key);
    near(yearOf(key, true) / 365.25, Math.sqrt(farOf(key, true) ** 3 / SUNS[key].weight), farOf(key, true) ** 1.5 / 500, `${key}, by Kepler`);
  }
  near(warmthOf('sun'), 15, 0.01);
  near(yearOf('sun'), 365.25, 0.1);
  near(yearOf('hole'), 365.25, 0.1, 'as heavy as the Sun');
  assert.ok(warmthOf('rigel') > 4000 && warmthOf('trappist') < -200);
  // The planets that others found where it could be warm: Proxima b takes 11.2 days, and TRAPPIST-1 d and e 4.0 and 6.1.
  near(yearOf('proxima', true), 9, 3);
  assert.ok(yearOf('trappist', true) > 4.05 && yearOf('trappist', true) < 6.1);
  assert.deepEqual(KEYS.filter(swallows), ['betelgeuse'], 'only that one would reach past the Earth');
  assert.equal(farOf('betelgeuse'), farOf('betelgeuse', true));
});

test('what that much light is like', () => {
  assert.equal(DAYLIGHT, 1e5);
  for (const [key, warm, words] of [['hole', false, 'No light at all'], ['trappist', false, 'Like a night with a full Moon'], ['proxima', false, 'Like a street at night, under its lamps'], ['proxima', true, 'Like an overcast day'], ['sun', false, 'Like a clear day'], ['rigel', false, 'Blinding, even with your eyes closed']]) assert.equal(likeOf(lightOf(key, warm)), words, key);
  // The darker it is, the more stars come out.
  assert.equal(outshines(0), 0);
  assert.equal(outshines(lightOf('proxima', true)), 1);
  assert.ok(outshines(lightOf('trappist')) < outshines(lightOf('proxima')) && outshines(lightOf('proxima')) < outshines(lightOf('dwarf')));
  let last = -1;
  for (let lux = 0.01; lux < 1e10; lux *= 3) {
    const { bright, out } = nightOf(lux);
    assert.ok(bright >= last && out >= 0 && out <= 1);
    last = bright;
  }
  assert.ok(nightOf(0.25).bright < 0.02, 'a night with our own full Moon is a night');
  near(0.25 * lightOf('rigel'), 15000, 1, 'the full Moon under Rigel, in lux');
  assert.ok(nightOf(15000).bright > 0.8);
});

test('the sky takes the color of the light, and eyes get used to it', () => {
  const over = (key, used) => skyOf(SUNS[key], used).hues[0],
    low = (key, used) => skyOf(SUNS[key], used).hues[1];
  for (const key of ['proxima', 'trappist']) {
    const [r, g, b] = over(key, 0);
    assert.ok(g > r && g > b && colorful([r, g, b]) < 0.2, `${key}: gray and a little green at first, ${[r, g, b]}`);
    const [r1, , b1] = low(key, 0);
    assert.ok(r1 > b1 * 1.5, `${key}: like sand above the horizon`);
  }
  for (const key of BRIGHT.filter(k => k !== 'sun')) {
    const [r, , b] = over(key, 1);
    assert.ok(b > r * 1.5, `${key}: blue after a while`);
    for (const hue of [...skyOf(SUNS[key], 0).hues, ...skyOf(SUNS[key], 1).hues]) for (const v of hue) assert.ok(v >= 0 && v < 2, `${key} ${hue}`);
  }
  // The hotter the star, the bluer its light.
  const byHeat = ['arcturus', 'eridani', 'sun', 'altair', 'rigel'].map(key => skyOf(SUNS[key], 0).hue).map(([r, , b]) => b / r);
  assert.deepEqual([...byHeat].sort((a, b) => a - b), byHeat);
});

test('the second sun of Alpha Centauri is where others say it is', () => {
  // Akeson and others (2021): at the start of 2010 it was 6.751 seconds of arc away, at 245.36 degrees from the north over the east.
  const { north, east, far } = companionAt(Date.UTC(2010, 0, 1));
  near(Math.hypot(north, east), 6.751, 0.01, 'apart');
  near(((Math.atan2(east, north) * DEG) + 360) % 360, 245.36, 0.1, 'toward');
  assert.ok(far > 11 && far < 36);
  let [least, most] = [99, 0];
  for (let y = 1956; y < 2036; y += 0.25) {
    const d = companionAt(Date.UTC(1970, 0, 1) + (y - 1970) * 365.25 * DAY).far;
    [least, most] = [Math.min(least, d), Math.max(most, d)];
  }
  near(least, 11.2, 0.1, 'at its closest');
  near(most, 35.4, 0.1, 'at its farthest');
  near(len(companionAt(FROM).to), 1, 1e-9);
  assert.ok(COMPANION.light / far ** 2 > 2e-4, 'more than a hundred full Moons');
});

test('they come up and go down where the Sun does', () => {
  for (const [city, place] of Object.entries(CITIES))
    for (const key of BRIGHT) {
      const half = halfOf(key) * DEG,
        rise = riseOf(key, false, place, FROM);
      if (half < 20) assert.ok(rise, `${key} over ${city}`);
      if (!rise) continue;
      near(standsAt(place, rise.edge).el, -half, 0.13, `${key} over ${city}, its first edge`);
      assert.ok(rise.all >= rise.edge && rise.edge - FROM < 2.4 * DAY, `${key} over ${city}`);
      if (half < 14) near(standsAt(place, rise.all).el, half, 0.13, `${key} over ${city}, all of it`);
      const noon = noonOf(place, FROM);
      assert.ok(standsAt(place, noon).el >= standsAt(place, noon + 20 * MIN).el - 0.05, city);
      const up = upBetween(key, false, place, FROM, FROM + DAY).reduce((sum, b) => sum + b.to - b.from, 0) / HOUR;
      assert.ok(up > 7 && up <= 24.2, `${key} over ${city} for ${up} hours`);
      const seen = seenFrom(place, FROM);
      assert.ok(seen >= FROM && seen < FROM + 1.2 * DAY && standsAt(place, seen).el > 9, city);
    }
});

test('its light comes from the middle of what is up of it', () => {
  for (const half of [0.2 * RAD, 7 * RAD, 44 * RAD]) {
    let last = lampHeight(-half - 0.3, half);
    for (let high = -half - 0.3; high < half + 0.3; high += 0.004) {
      const lamp = lampHeight(high, half);
      assert.ok(lamp >= last - 1e-9 && lamp - last < 0.02, `no jumps, at ${high} of ${half}`);
      last = lamp;
    }
    near(lampHeight(half + 0.1, half), half + 0.1, 1e-9, 'all of it is up');
  }
  const place = CITIES.Shanghai,
    up = unit([1, 0.2, 0.4]);
  assert.ok(place && angle(lampAt(up, up, 0.1), up) < 1e-6);
  near(len(lampAt(wayTo(FROM), up, 0.5)), 1, 1e-9);
});

test('the words about them are complete, and fit on the picture', () => {
  assert.deepEqual(Object.keys(STARS).sort(), [...KEYS].sort());
  const all = [];
  for (const key of KEYS) {
    const { name, short, line, first, text, here, there, from, star, exo, world } = STARS[key];
    assert.ok(name && short.length < 13, key);
    for (const l of [line, first].filter(Boolean)) {
      assert.ok(l.length <= 62, `${l.length}: ${l}`);
      all.push(l);
    }
    assert.ok(text.length > 0 && text.length < 3, key);
    all.push(...text, ...[here ?? []].flat(), ...(there ? [there] : []));
    assert.equal(!!there, key !== 'hole' && key !== 'sun' && !swallows(key), `${key}: something about the place where it is warm`);
    if (key !== 'hole' && key !== 'sun') {
      assert.match(from[0], /^https:\/\/\S+$/, key);
      assert.equal(from.length, 3);
      assert.ok(star || exo || world, key);
    }
  }
  for (const t of [...all, EYES, ...HOW]) {
    assert.match(t, /^[\p{Lu}\d“]/u, t);
    assert.match(t, /[.”]$/, t);
    assert.doesNotMatch(t, /['"—]| {2}|\bnow\b.*\btoday\b/, t);
  }
  for (const [url, name, who] of SOURCES) assert.ok(/^https:\/\//.test(url) && name && who);
  assert.equal(new Set(all).size, all.length, 'nothing is said twice');
});

test('what the texts say in numbers is what comes out', () => {
  const says = (key, what) => assert.ok([STARS[key].text, STARS[key].here ?? [], STARS[key].there ?? [], STARS[key].line].flat().some(t => t.includes(what)), `${key}: ${what}`),
    warmYear = key => yearOf(key, true);
  says('dwarf', 'a year would last 22 days');
  near(warmYear('dwarf'), 22, 0.6);
  says('trappist', 'four and a half days');
  near(warmYear('trappist'), 4.5, 0.2);
  says('trappist', 'five times as wide as the Sun');
  near(halfOf('trappist', true) / halfOf('sun'), 5, 0.2);
  says('proxima', 'a year would last eight days');
  near(warmYear('proxima'), 8, 0.2);
  says('eridani', 'a year would last 172 days');
  near(warmYear('eridani'), 172, 0.6);
  says('alpha', 'a year would last 479 days');
  near(warmYear('alpha'), 479, 0.6);
  near(halfOf('alpha', true) / halfOf('sun'), 1, 0.02);
  says('sirius', 'A year would last 7.7 of ours');
  near(warmYear('sirius') / 365.25, 7.7, 0.05);
  says('altair', 'a year would last 4.3 of ours');
  near(warmYear('altair') / 365.25, 4.3, 0.05);
  says('pollux', 'almost ten of ours');
  near(warmYear('pollux') / 365.25, 9.9, 0.1);
  says('arcturus', 'A year would last 51 of ours');
  near(warmYear('arcturus') / 365.25, 51, 0.5);
  says('arcturus', 'as wide as 25 Suns');
  says('arcturus', 'about 800 °C');
  near(warmthOf('arcturus'), 800, 20);
  says('aldebaran', 'A year would last 86 of ours');
  near(warmYear('aldebaran') / 365.25, 86, 0.6);
  says('rigel', 'A year would last 1,280 of ours');
  near(warmYear('rigel') / 365.25, 1280, 5);
  says('rigel', '60,000 times the light');
  near(lightOf('rigel'), 6e4, 1);
  says('betelgeuse', '295 times as far away');
  near(farOf('betelgeuse'), 295, 0.5);
  says('betelgeuse', 'a year would last 1,200 of ours');
  near(yearOf('betelgeuse') / 365.25, 1200, 5);
  says('dwarf', 'a thousand full Moons');
  near(lightOf('dwarf') * DAYLIGHT / 0.25, 1000, 20);
  near(farOf('sirius', true), 5.2, 0.3, 'almost as far out as Jupiter');
  assert.ok(farOf('arcturus', true) > 9.6, 'farther out than Saturn');
  assert.ok(farOf('aldebaran', true) > 19.2 && farOf('aldebaran', true) < 22, 'a little farther out than Uranus');
  assert.ok(farOf('rigel', true) > 10 * 30.1, 'more than ten times as far out as Neptune');
  assert.ok(farOf('old', true) < 49.3 && farOf('old', true) > 39.5, 'as far out as Pluto gets');
});

test('the page has a place in every list, and the pictures to press fit their names', () => {
  const read = path => readFileSync(new URL(`../site/js/app/${path}`, import.meta.url), 'utf8');
  assert.match(read('navigate.js'), /suns: showSuns/);
  assert.match(read('share.js'), /daylight: \(\) =>/);
  assert.match(read('know.js'), /suns: \(\) => import\('\.\.\/about\/suns\.js'\)/);
  assert.match(read('cards/index.js'), /suns: saySuns/);
  assert.match(read('seat.js'), /state\.suns/);
});
