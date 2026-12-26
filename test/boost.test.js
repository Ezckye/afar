// Never stop speeding up: do the sums agree with a published table, with studies and with measurements, and is what the page says about it true?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AFTERGLOW, END, GOALS, LAST, LAST_CALL, PASSED, PUSH, SEERS, SIGHTS, STAGES, WAYS, aboard, andBack, angleOf, boostWhat, brightIn, crowded, discStars, dustIn, dustLeft, dustLight, enlarged, fieldOf,
  filmOn, glowing, homeSeen, inGalaxy, inReach, lastWord, lightAhead, missing, passedAt, reach, readBoost, ringAt, seen, seesAt, shareAt, spread, squeezeAt, stageAt, tableOf, travel, whenFar, whenSight,
  yearly, yearsAt,
} from '../site/js/boost.js'; // prettier-ignore
import { BOOST, LIFE, OUTSIDE, PAST, SAY, SEE, WHERE } from '../site/js/about/boost.js';
import { AU, EARTH_R, earth } from '../site/js/astro.js';
import { standing } from '../site/js/camera.js';
import { EDGE } from '../site/js/galaxies.js';
import { passing, sideOf } from '../site/js/scene/voyage.js';
import { LY } from '../site/js/stars.js';
import { DEG, RAD, angle, dot, fromSky, len, mul, unit } from '../site/js/math.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  file = name => readFileSync(new URL(`../${name}`, import.meta.url)),
  C = 299792458,
  YEAR = 365.25 * 86400,
  dust = JSON.parse(file('site/data/dust.json')),
  table = tableOf(dust),
  disc = discStars(),
  bright = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b,
  /** The four ways that the page offers, and whatever may be right above a city. */
  headings = [WAYS.heart, WAYS.out, WAYS.andromeda, ...[-34, 1, 31, 60].flatMap(dec => [0, 60, 120, 180, 240, 300].map(ra => [ra, dec]))].map(way => inGalaxy(fromSky(...way)));

test('how far one gets, how long that takes, and how much fuel: as in the table of the Physics FAQ', () => {
  // https://math.ucr.edu/home/baez/physics/Relativity/SR/Rocket/rocket.html, where one gets faster by 1.03 light-years a year, every year. Here it is 1.0323, so everything is as much larger.
  const by = 1.03 / PUSH;
  near(PUSH, 1.03, 0.005);
  for (const [years, gone, far, slow] of [[1, 1.19, 0.56, 1.58], [2, 3.75, 2.9, 3.99], [5, 83.7, 82.7, 86.2], [8, 1840, 1839, 1895], [12, 113243, 113242, 116641]]) {
    const at = aboard(years * by),
      // Half of the last digit, or the little that the universe grows in the longest one
      digits = value => Math.max(0.5001 * 10 ** -(String(value).split('.')[1]?.length ?? 0), value * 1.5e-5);
    near(at.gone / by, gone, digits(gone), `${years} years, at home`);
    near(at.far / by, far, digits(far), `${years} years, light-years`);
    near(Math.cosh(at.push), slow, digits(slow), `${years} years, how slow the clocks are`);
  }
  // Fuel in kilograms for each kilogram of the ship, if one flies by without stopping
  for (const [ly, fuel, digit] of [[4.3, 10, 1], [27, 57, 1], [3e4, 62e3, 1e3], [2e6, 4.1e6, 1e5]]) near(aboard(whenFar(ly * by)).squeeze - 1, fuel, digit / 2, `${ly} light-years, fuel`);
});

test('in a universe that grows, one never gets farther than Jeremy Heyl worked out', () => {
  // 1.12339 times as far as light gets in the time in which such a universe would have grown to today's size at today's pace, and one stops getting faster after about 23 years (https://arxiv.org/abs/astro-ph/0509268)
  const his = { hubble: 72, matter: 0.27, light: 0 },
    way = travel(his);
  near(way.at(-1)[1] * yearly(his), 1.12339, 5e-6);
  near(way.at(-1)[0] / PUSH, 23, 0.6);
  assert.ok(way.at(-1)[0] - way[30 * 64][0] < 0.01 && way[21 * 64][0] > 0.99 * PUSH * 21, 'how fast one gets');
  // Light that leaves together with the ship is always ahead of it, and hardly a year ahead
  for (const [, far, , , light] of way.filter((_, i) => i % 64 === 0)) assert.ok(light >= far && light - far < LAST_CALL + 1e4 * yearly(his) * far, `${light} ${far}`);
});

test('nothing jumps where the exact sums end and the steps begin, and distance and years fit together', () => {
  const [a, b] = [aboard(10), aboard(10 + 1e-9)];
  for (const key of ['push', 'far', 'gone', 'squeeze']) near(b[key] / a[key], 1, 1e-5, key);
  for (const years of [0.01, 0.5, 3, 9.99, 10.01, 15, 21, 24, 28]) near(whenFar(aboard(years).far), years, 2e-4 * years + 1e-3, 'years');
  assert.equal(whenFar(reach() * 1.001), Infinity);
  let before = aboard(0);
  for (let years = 0.25; years <= 60; years += 0.25) {
    const now = aboard(years);
    for (const key of ['push', 'far', 'gone', 'grown']) assert.ok(now[key] > before[key] || (years > 30 && now[key] >= before[key] * (1 - 1e-9)), `${key} at ${years}`);
    before = now;
  }
});

test('what is sent after the ship catches up with it only in the first year', () => {
  near(LAST_CALL, 0.97, 0.005); // https://arxiv.org/abs/2311.14039
  // Light that leaves home later by so much gets to the ship when it has flown as far as that light
  for (const years of [0.1, 1, 2, 5, 8]) near(aboard(years).gone - aboard(years).far, homeSeen(years), 1e-6 * aboard(years).gone + 1e-12, `${years}`);
  assert.ok(homeSeen(40) <= LAST_CALL);
});

test('the sky crowds together ahead, and its light is squeezed, as Einstein wrote in 1905', () => {
  for (const push of [0.1, 1, 2.5, 6]) {
    const speed = Math.tanh(push),
      slow = Math.cosh(push);
    for (const angle of [0.01, 0.6, 1.5, 2.4, 3.1]) {
      near(Math.cos(crowded(angle, push)), (Math.cos(angle) + speed) / (1 + speed * Math.cos(angle)), 1e-9, 'where');
      near(squeezeAt(angle, push) / (slow * (1 + speed * Math.cos(angle))), 1, 1e-9, 'how much');
      near(spread(crowded(angle, push), push), angle, 1e-6);
      near(angleOf(squeezeAt(angle, push), push), angle, 1e-6);
    }
  }
  // Each circle on the picture is where the light with that wavelength at home is the light that eyes see best
  for (const { micro } of SEERS)
    for (const years of [1, 3, 6, 9]) {
      const push = PUSH * years,
        t = ringAt(micro, push);
      if (t === null) assert.ok(seesAt(push) < micro);
      else near(squeezeAt(2 * Math.atan(t), push) * 0.555, micro, micro * 0.01);
    }
});

test('what glows is as bright and has the color that it had when lamps were measured by it', () => {
  // Until 1979, a square meter of freezing platinum had to be 600,000 candelas bright. That was taken to be at 2042 kelvins (https://nvlpubs.nist.gov/nistpubs/jres/101/2/j2crom.pdf)
  near(bright(seen(micro => glowing(micro, 2042), 1)) / 6e5, 1, 0.001);
  // Standard illuminant A, the light of a bulb at 2856 kelvins: x = 0.4476, y = 0.4074
  const [r, g, b] = seen(micro => glowing(micro, 2855.5), 1),
    [X, Y, Z] = [0.4124564 * r + 0.3575761 * g + 0.1804375 * b, 0.2126729 * r + 0.7151522 * g + 0.072175 * b, 0.0193339 * r + 0.119192 * g + 0.9503041 * b];
  near(X / (X + Y + Z), 0.4476, 0.003);
  near(Y / (X + Y + Z), 0.4074, 0.003);
  // Whoever flies toward something that glows sees it glow as if it were hotter, and by as much hotter as its light is squeezed
  for (const by of [3, 700]) near(bright(seen(micro => glowing(micro, 5000 / by), by)) / bright(seen(micro => glowing(micro, 5000), 1)), 1, 1e-9);
});

test('dust shines as brightly as the Planck satellite measured, and soot in the colors that the page names', () => {
  // Dust that reddens stars by one magnitude lets 1 / 14,900 of the light at 353 GHz not get through, 1.62 powers more at higher ones, and is 19.7 kelvins warm (https://arxiv.org/pdf/1312.1300)
  const light = dustLight(dust);
  for (const ghz of [353, 545, 857, 1250, 2998]) {
    const micro = C / (ghz * 1e3),
      measured = ((ghz / 353) ** 1.62 / 1.49e4) * glowing(micro, 19.7);
    near(light(micro) / measured, 0.85, 0.15, `${ghz} GHz`);
  }
  // The map says how much 100 micrometers there is, and turns it into magnitudes by 0.0184 for each MJy per steradian (https://arxiv.org/abs/astro-ph/9710327)
  near(1 / (light(100) / 1e-20), 0.0184, 0.0003);
  const lines = SEE.soot[1].match(/\d+\.\d/g).map(Number);
  assert.equal(lines.length, 6);
  for (const line of lines) {
    const at = [-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2].map(by => light(line + by) / (line + by) ** 0.5),
      top = at.indexOf(Math.max(...at));
    assert.ok(top > 0 && top < 8, `no line at ${line}: ${at}`);
  }
});

test('the map of the dust is the right way around', () => {
  assert.equal(dust.light.length, 500);
  assert.equal(dust.cells.length, 648);
  const at = (l, b) => dustIn(dust, [Math.cos(b * RAD) * Math.cos(l * RAD), Math.cos(b * RAD) * Math.sin(l * RAD), Math.sin(b * RAD)]),
    sky = (...place) => dustIn(dust, inGalaxy(fromSky(...place)));
  // The clouds in Orion and in Taurus, and the Large Magellanic Cloud, next to where they would be on a mirrored map
  near(sky(83.8, -5.4), at(209, -19.4), 1e-9);
  for (const [l, b] of [[209, -19.4], [172, -15], [280, -33]]) assert.ok(at(l, b) > 1.5 * at(-l, b) && at(l, b) > 1.5 * at(l, -b), `${l} ${b}`);
  assert.ok(sky(...WAYS.heart) > 50 * sky(...WAYS.out));
  // The picture on the graphics card is turned in the same way as the sums here
  const shader = String(file('site/js/gl/backdrop.js')).match(/mat3 GALAXY = transpose\(mat3\(([^)]+)\)/)[1].split(',').map(Number);
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, i) => inGalaxy(d).forEach((v, j) => near(v, shader[j * 3 + i], 1e-9)));
  const [x, y, z] = [WAYS.heart, WAYS.out].map(way => inGalaxy(fromSky(...way))).flat();
  near(x, 1, 1e-5), near(y, 0, 1e-3), near(z, 0, 1e-3);
  near(inGalaxy(fromSky(...WAYS.out))[2], 1, 1e-6);
});

test('whoever climbs out of the Milky Way leaves its dust behind', () => {
  assert.deepEqual(dustLeft(0, [0, 0, 1]), [1, 1]);
  const [north, south] = dustLeft(2000, [0, 0, 1]);
  assert.ok(north < 0.01 && south > 1.9 && south <= 2);
  assert.deepEqual(dustLeft(2000, [1, 0, 0]), [1, 1]);
  assert.deepEqual(dustLeft(1e5, [0, 0, 1]), [0, 0]);
});

test('stars, then dust, then the Big Bang: what the page says about how bright it is', () => {
  for (const dir of headings) {
    const first = kind => {
        for (let years = 0; years <= END; years += 0.05) {
          const light = lightAhead({ table, dust, disc }, aboard(years), dir);
          if (light[kind] > light.all - light[kind]) return years;
        }
        return Infinity;
      },
      [stars, dusty, bang] = ['stars', 'dust', 'bang'].map(first);
    assert.equal(stars, 0);
    assert.ok(dusty > 2 && dusty < 3, `dust takes over after ${dusty} years`);
    assert.ok(bang > 6 && bang < 7, `the Big Bang takes over after ${bang} years`);
    for (let years = 7; years <= END; years += 0.25) {
      const light = lightAhead({ table, dust, disc }, aboard(years), dir);
      assert.ok(light.bang > light.all / 2);
    }
    // "Really, the end of this film would blind you": brighter than a day in the shade
    assert.ok(lightAhead({ table, dust, disc }, aboard(END), dir).all > 8e3);
  }
  // All the stars of the night sky give about a thousandth of a lux
  const { all } = lightAhead({ table, dust, disc }, aboard(0), [1, 0, 0]);
  assert.ok(all > 2e-4 && all < 2e-3, `${all}`);
  assert.equal(disc.cells.length, dust.cells.length);
});

test('the numbers in the texts', () => {
  const half = years => 2 * crowded(Math.PI / 2, PUSH * years) * DEG,
    slower = years => missing(PUSH * years) * C;
  near(half(1) / 2, 39, 0.5); // "After a year, half of all stars are within 39 degrees of straight ahead."
  assert.ok(half(6) < 0.52 && half(6) > 0.42); // "After six years, half of the sky fits into a spot the size of the Moon."
  assert.ok(seesAt(PUSH) > 0.8 && seesAt(8 * PUSH) > 1000 && seesAt(7 * PUSH) < 1000); // "After a year, heat becomes visible to you. After eight, microwaves do."
  near(reach() / 1e9, 16.6, 0.05);
  near(lastWord(), 23.5, 0.1);
  assert.equal(Math.floor(LAST_CALL * 365.25), 353);
  // "Until about the 20th year it hardly matters that the universe grows."
  const still = years => (2 * Math.sinh((PUSH * years) / 2) ** 2) / PUSH;
  assert.ok(aboard(20).far / still(20) > 0.95 && aboard(25).far / still(25) < 0.5);
  near(aboard(28).far / reach(), 0.99, 0.002); // the last line of the table: "As far as it goes"
  // There and back
  near(andBack(20).far, 167, 0.5);
  near(andBack(20).gone, 338, 0.5);
  assert.ok(andBack(40).far > GOALS.heart);
  near(andBack(40).gone, 59e3, 500);
  // "170 times the weight of the ship in fuel for five years, and 30,000 times for ten"
  near(aboard(5).squeeze - 1, 170, 5);
  near(aboard(10).squeeze - 1, 30e3, 1e3);
  // The gas between the stars: 0.3 atoms of hydrogen in a cubic centimeter, as there are around the Sun, against 1,361 watts of sunlight on a square meter
  {
    const slow = Math.cosh(2 * PUSH),
      power = 0.3e6 * slow * 1.6735e-27 * C ** 2 * (slow - 1) * Math.tanh(2 * PUSH) * C;
    assert.ok(power / 1361 > 100 && power / 1361 < 200, `${power / 1361}`);
  }
  // "After seven years, light is only faster than you by the speed of sound. After eight, it is the speed of a car, after nine that of a bicycle, and after ten 65 centimeters a second."
  near(slower(7), 330, 20);
  near(slower(8) * 3.6, 145, 5);
  near(slower(9) * 3.6, 18, 1);
  near(slower(10), 0.65, 0.005);
  // The Big Bang looks as hot as the Sun, 5,772 kelvins, from there on
  near(AFTERGLOW * aboard(STAGES.find(s => s.key === 'sun').from).squeeze, 5772, 60);
  near(AFTERGLOW - 273.15, -270, 0.5);
  near(19.7 - 273.15, -253, 0.5);
  // In the README and docs/features.md
  near(aboard(5).far, 84, 0.5);
  near(whenFar(GOALS.andromeda), 15, 0.1);
  // In the search
  near(whenFar(GOALS.heart), 10.5, 0.15);
  near(aboard(whenFar(GOALS.heart)).gone, 27e3, 500);
});

test('the window comes closer all the while, and the Big Bang never fills it', () => {
  let before = fieldOf(0);
  near(before, 100, 6);
  for (let years = 0.1; years <= END; years += 0.1) {
    const push = PUSH * years,
      field = fieldOf(push);
    assert.ok(field < before && field > before * 0.8, `${years}: ${before} → ${field}`);
    // Its disk ends where it looks 800 kelvins hot. Below that, nothing glows
    const by = 800 / AFTERGLOW;
    if (years > 7) assert.ok(2 * crowded(angleOf(by, push), push) * DEG < field, `${years}`);
    before = field;
  }
  near(enlarged(100), 1, 1e-9);
  assert.ok(brightIn(table, 2, PUSH * 8) > brightIn(table, 0, PUSH * 8));
});

test('there is something to say about everything there is to see', () => {
  const good = text => assert.ok(typeof text === 'string' && /^[A-Z0-9“]/.test(text) && /[.!?”]$/.test(text) && !/—|\s-\s/.test(text), text);
  for (const { key, from, best } of STAGES) {
    good(SAY[key].line), good(SAY[key].why);
    assert.equal(stageAt(from).key, key);
    if (key === 'start') continue;
    assert.equal(stageAt(best).key, key);
    good(SEE[key][1]);
  }
  good(SAY.small.line), good(SAY.small.why);
  for (const way of Object.keys(WAYS)) good(WHERE[way][1]);
  for (const key of ['text', 'life', 'mail', 'back', 'built', 'how']) BOOST[key].forEach(good);
  for (const key of ['ask', 'view', 'bright', 'circles', 'small']) good(BOOST[key]);
  for (const [url, name, more] of BOOST.from) assert.ok(/^https:\/\//.test(url) && name && more);
  let before = 0;
  for (const sight of SIGHTS) {
    const years = whenSight(sight);
    assert.ok(LIFE[sight.key] && years > before && years < 40, `${sight.key} after ${years} years`);
    before = years;
  }
  near(aboard(whenSight(SIGHTS.find(s => s.key === 'burnt'))).gone / 1e9, 7.6, 0.02);
  // The same from outside
  const fill = text => text.replace(/\{(gone|years|grown)\}/g, '7');
  for (const { key, from } of PASSED) {
    good(PAST[key].line), good(fill(PAST[key].why));
    assert.equal(passedAt(from).key, key);
    assert.equal(passedAt(readBoost(boostWhat({ out: true, at: from })).at).key, key, 'an address rounds, and still gets there');
  }
  for (const key of Object.keys(PAST)) {
    const [stage, way] = key.split('/');
    assert.ok(PASSED.some(s => s.key === stage) && (!way || Object.hasOwn(WAYS, way)), key);
    assert.ok(PAST[key].line.length <= 62, PAST[key].line);
  }
  OUTSIDE.text.forEach(good);
  for (const key of ['past', 'reach', 'map', 'before']) good(OUTSIDE[key]);
  for (const [url, name, more] of OUTSIDE.from) assert.ok(/^https:\/\//.test(url) && name && more);
});

test('from outside: on the strip of the whole way, all birthdays are equally far apart', () => {
  near(shareAt(0), 0, 1e-9);
  near(shareAt(LAST), 1, 1e-9);
  for (const years of [1e-5, 1e-3, 0.1, 1, 5, 15, 27]) near(yearsAt(shareAt(years)), years, 1e-9 * years + 1e-12);
  const step = years => shareAt(years + 1) - shareAt(years);
  for (let years = 3; years < LAST - 1; years++) near(step(years) / step(20), 1, 0.06, `year ${years}`);
  // The film goes on, never backward, and every birthday gets the same time in it
  let years = 0,
    seconds = 0;
  while (years < LAST) {
    const next = filmOn(years, 0.05);
    assert.ok(next > years);
    [years, seconds] = [next, seconds + 0.05];
  }
  near(seconds, 61, 1);
  near(filmOn(10, 1.6), 11, 1e-9);
});

test('from outside: the camera stays at a right angle to the way, and turns without a jump', () => {
  const ms = Date.UTC(2026, 11, 26),
    ups = [[121.47, 31.23], [-74, 40.7], [151.2, -33.9], [10.7, 59.9], [36.8, -1.3], [0, 89]].flatMap(([lon, lat]) => [0, 6, 12, 18].map(h => standing({ lat, lon }, ms + h * 36e5).up)); // prettier-ignore
  for (const dir of [...ups, ...Object.values(WAYS).filter(Boolean).map(way => fromSky(...way))]) {
    let before = null;
    for (let log = Math.log10(EARTH_R); log < 23.3; log += 0.05) {
      const from = sideOf({ dir, ms }, 10 ** log);
      near(len(from), 1, 1e-6);
      near(dot(from, dir), 0, 1e-6);
      if (before) assert.ok(angle(before, from) * DEG < 5, `${angle(before, from) * DEG} degrees at 10^${log.toFixed(2)} km`);
      before = from;
    }
    // At first one looks at the day side of the Earth, unless the Sun is ahead or behind
    const toSun = unit(mul(earth(ms), -1));
    if (Math.abs(dot(toSun, dir)) < 0.9) assert.ok(dot(sideOf({ dir, ms }, 7000), toSun) > 0.4);
  }
});

test('what one passes: the closest compared to how far out they are, and none next to another', () => {
  const things = [[10, 0.5, 0], [11, 0.1, 0], [100, 0, 20], [100, 5, 0], [-50, 1, 0], [1, 0, 0], [1e7, 4e5, 0], [1e7, 8e5, 0]].map((at, i) => ({ at, text: String(i), act: { star: i } }));
  assert.deepEqual(passing([1, 0, 0], things).map(({ text, along, off }) => [text, along, off]), [['1', 11, 0.1], ['3', 100, 5], ['6', 1e7, 4e5]]); // prettier-ignore
});

test('the numbers in the texts from outside', () => {
  const days = key => whenSight(SIGHTS.find(s => s.key === key)) * 365.25;
  near(9.80665 * 3.6, 35, 0.5); // "Every second you get 35 kilometers an hour faster."
  near(days('moon') * 24, 2.5, 0.1);
  near(days('sun'), 2, 0.1);
  near(days('neptune'), 11, 0.1);
  near(SIGHTS.find(s => s.key === 'neptune').far * (LY / AU), 30, 0.1);
  near(PASSED.find(s => s.key === 'half').from, 0.5, 0.05);
  near(Math.tanh(PUSH * PASSED.find(s => s.key === 'half').from), 0.5, 1e-9);
  // "You are faster now than any spacecraft has ever been." The record is 430,000 miles an hour, by Parker Solar Probe
  assert.ok((Math.tanh((PUSH * days('sun')) / 365.25) * C) / 1000 > 5 * ((430000 * 1.609344) / 3600));
  // "After the first few, every birthday on board takes you 2.8 times as far as the one before. … Only the last ones hardly take you any farther"
  for (let years = 4; years < 18; years++) near(aboard(years + 1).far / aboard(years).far, 2.8, 0.1, `${years}`);
  assert.ok(aboard(27).far / aboard(26).far < 1.06);
  // "Only one in 20 of all the galaxies that we can see is within reach." Toby Ord, 2021: 16.5 billion light-years, and less than 5 percent
  near(1 / inReach(EDGE * 1e6), 20, 1);
  assert.ok(inReach(EDGE * 1e6) > 0.045 && inReach(EDGE * 1e6) < 0.05);
  near(reach() / 1e9, 16.5, 0.1);
  // "Nine out of ten that eyes can see are closer to home than you are."
  const list = file('site/data/stars.bin'),
    facts = file('site/data/starfacts.bin');
  let all = 0,
    close = 0;
  for (let i = 0; i < list.length / 8; i++) {
    const ly = 2 ** (facts.readUInt16LE(i * 8) / 4000);
    if (list.readInt16LE(i * 8 + 4) / 1000 > 6 || ly <= 1) continue;
    all++;
    if (ly < SIGHTS.find(s => s.key === 'night').far) close++;
  }
  assert.ok(all > 4000 && close / all > 0.9 && close / all < 0.96, `${close} of ${all}`);
});

test('addresses', () => {
  for (const what of ['', '5.3', 'heart', 'out/6.5', 'andromeda/0.8', '10']) assert.equal(boostWhat(readBoost(what)), what);
  assert.deepEqual(readBoost(), { to: 'up', at: null, out: false });
  assert.deepEqual(readBoost('up/3'), { to: 'up', at: 3, out: false });
  assert.equal(readBoost('heart/99').at, END);
  // From outside it goes on for longer, and the first weeks are told in days
  for (const what of ['outside', 'outside/15', 'outside/heart', 'outside/out/2.02d', 'outside/0.1d']) assert.equal(boostWhat(readBoost(what)), what);
  assert.equal(readBoost('outside/99').at, LAST);
  near(readBoost('outside/2.02d').at * 365.25, 2.02, 1e-9);
  for (const wrong of ['down', 'heart/there', '-3', '1e5', '100', 'toString', 'constructor', '5.3km']) assert.equal(readBoost(wrong), null, wrong);
});
