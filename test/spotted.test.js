import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HALF, SIZES, WHOLE, YEAR, aimAt, besideSun, cameBy, crossersFrom, crossingOf, filmOf, hosts, inFront, midnightOf, missing, missingAt, momentOf, offAt, paceOf, partAt, planeAt, poleAt, readSpotted, roughly, seesUs, spanOf, spottedWhat, stageAt, turnOf, yearOf,
} from '../site/js/spotted.js';
import { DAY, ECLIPTIC_UP, SUN_R, earth, lookToward, planet } from '../site/js/astro.js';
import { DEG, RAD, add, angle, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';
import { STEP } from '../site/js/stars.js';
import { PARTS, SAY, SPOTTED, TOLD } from '../site/js/about/spotted.js';
import { thingAt } from '../site/js/explore.js';

const NOW = Date.UTC(2026, 11, 26, 14),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  read = name => readFileSync(new URL(`../site/data/${name}`, import.meta.url));

/** The stars of the map, as sky.js puts them together: without a distance, a star has none. */
const stars = (() => {
  const view = b => new DataView(b.buffer, b.byteOffset, b.length),
    [places, facts, moves] = ['stars.bin', 'starfacts.bin', 'starmoves.bin'].map(name => view(read(name))),
    names = new Map(JSON.parse(read('starnames.json')).map(([i, name]) => [i, name])),
    n = places.byteLength / 8,
    wayOf = i => [0, 1, 2].map(k => moves.getInt16((i * 3 + k) * 2, true) * STEP),
    list = Array.from({ length: n }, (_, i) => {
      const far = facts.getUint16(i * 8, true);
      return { i, name: names.get(i), dir: fromSky((places.getUint16(i * 8, true) / 65535) * 360, (places.getInt16(i * 8 + 2, true) / 32767) * 90), mag: places.getInt16(i * 8 + 4, true) / 1000, ly: far ? 2 ** (far / 4000) : undefined, way: wayOf(i) };
    });
  JSON.parse(read('neighbors.json')).forEach(([name, ra, dec, ly, mag], k) => list.push({ i: n + k, name, dir: fromSky(ra, dec), mag, ly, way: wayOf(n + k) }));
  return list;
})();
const called = name => stars.find(s => s.name === name) ?? hosts().find(s => s.name === name);

test('the plane of the Earth’s path tilts as the standard library of astronomers says', () => {
  // The value that ERFA's own test expects for the year -1500 (t_erfa_c.c).
  const then = poleAt(-1500);
  [0.4768625676477096525e-3, -0.4052259533091875112, 0.9142164401096448012].forEach((v, i) => near(then[i], v, 1e-13));
  near(angle(poleAt(2000), ECLIPTIC_UP) * DEG * 3600, 0, 0.1, 'in 2000 it is what the rest of the map takes for up');
  near(angle(poleAt(2000), poleAt(2100)) * DEG * 3600, 47, 0.2, 'seconds of arc in a century');
  for (let k = 0; k < 24; k++) {
    const e = earth(NOW + k * 16 * DAY);
    near(Math.asin(dot(unit(e), poleAt(2027.5))) * DEG * 3600, 0, 1.3, 'the Earth itself is in it');
  }
});

/**
 * From the list of Kaltenegger and Faherty (2021), https://doi.org/10.1038/s41586-021-03596-y, table 2 (https://github.com/jfaherty17/ETZ): right ascension, declination, parallax and motion from Gaia, for 2016, and the first and the last year
 * in which the star is in the zone, counted from 2016. An end at 5,000 years is only the end of their table.
 */
const PUBLISHED = {
  'Ross 128': [176.937688, 0.79912, 296.3053, 607.2991, -1223.0284, -3057, -900],
  'Teegarden’s Star': [43.2696425, 16.8643738, 260.9884, 3429.0828, -3805.5411, 29, 438],
  'GJ 9066': [30.0589871, 13.0440712, 223.7321, 1096.4585, -1771.5261, 846, 1777],
  'TRAPPIST-1': [346.6265216, -5.0435283, 80.2123, 930.7875, -479.0375, 1642, 4012],
  'K2-155': [65.4696439, 21.3532526, 13.7113, 200.1808, -76.7746, null, 3118],
};
const listed = name => {
  const [ra, dec, parallax, east, north] = PUBLISHED[name],
    there = fromSky(ra, dec),
    ly = 3261.5638 / parallax,
    side = unit(cross([0, 0, 1], there)),
    way = mul(add(mul(side, east), mul(cross(there, side), north)), (ly * RAD) / 3.6e6);
  return { dir: unit(sub(mul(there, ly), mul(way, 16))), ly, way };
};
/** Where we see a star in some year: `aimAt` looks as far ahead as light needs for both ways. */
const seenIn = (star, year) => aimAt(star, year - 2 * star.ly);

test('with a path that stays as it is and without thinking of the light, the years are the published ones', () => {
  near(HALF * WHOLE * DEG, 0.264, 1e-3, 'half the width of the zone, in degrees');
  for (const [name, row] of Object.entries(PUBLISHED)) {
    const star = listed(name),
      pole = poleAt(2000),
      inside = years => Math.abs(Math.asin(dot(seenIn(star, 2016 + years), pole))) * DEG < 0.264,
      [from, to] = row.slice(5);
    if (from !== null) assert.ok(!inside(from - 3) && inside(from + 3), `${name} comes in ${from}`);
    assert.ok(inside(to - 3) && !inside(to + 3), `${name} leaves ${to}`);
  }
});

test('light has to be sent to where the star will be, and so Teegarden’s Star finds us in these years', () => {
  const star = listed('Teegarden’s Star');
  // Seen from here, it comes into the strip in the 2040s, as its discoverers said (Zechmeister and others 2019). But we see it late, and our light gets there late.
  const enters = [2030, 2060].map(y => Math.abs(dot(seenIn(star, y), poleAt(y)) / HALF) < 1);
  assert.deepEqual(enters, [false, true]);
  let y = 2030;
  const off = y => Math.abs(dot(seenIn(star, y), poleAt(y))) / HALF,
    touches = 1 + SIZES.earth;
  while (off(y) > touches) y += 0.1;
  near(y, 2044, 0.5, 'the Earth begins to touch the Sun');
  let last = 2400;
  while (off(last) < touches) last += 0.1;
  near(last, 2496, 3, 'and does so for the last time'); // both years after https://www.mpia.de/5356744/2019-04-carmenes
  const { from, to, now } = spanOf(star, 2027);
  assert.equal(now, true);
  near(from, 2019, 1.5, 'the first light that shows all of the Earth leaves');
  near(from + star.ly, 2031.5, 1.5, 'and gets there');
  near(to, 2473, 12);
  near(y - (from - 4), 2 * star.ly, 4.5, 'more than twice as long as light needs');
  // Our own list of stars rounds its place to 4 seconds of arc, and that makes a year at most.
  const ours = spanOf(called('Teegarden’s Star'), 2027);
  near(ours.from, from, 1.6);
  const c = crossingOf(called('Teegarden’s Star'), NOW);
  assert.equal(new Date(c.ms).toISOString().slice(0, 10), '2027-11-08');
  near(Math.abs(c.by), 0.95, 0.02, 'so far from the middle');
  near(c.hours, 4, 0.5);
});

test('others have been there and gone, or are still to come', () => {
  const { from, to, now } = spanOf(listed('Ross 128'), 2027);
  assert.equal(now, false);
  assert.ok(from < -1000 && to > 900 && to < 1200, `${from} to ${to}`);
  const next = spanOf(listed('TRAPPIST-1'), 2027);
  assert.equal(next.now, false);
  assert.ok(next.from > 3300 && next.from < 3650 && next.to > 5700 && next.to < 6200, `${next.from} to ${next.to}`);
  assert.equal(spanOf(called('Sirius'), 2027), null);
  assert.equal(spanOf(called('Regulus'), 2027)?.now ?? false, false, 'close to the strip, but not in it');
});

test('of the stars on the map, some 140 are in the strip, and 10 of them are close', () => {
  const year = yearOf(NOW),
    inside = stars.filter(s => seesUs(s, year)),
    close = most => stars.filter(s => s.ly && s.ly < most);
  near(inside.length, 140, 4);
  near(inside.length / stars.length / HALF, 1, 0.25, 'as many as so narrow a strip would have by chance');
  assert.equal(inside.filter(s => s.ly && s.ly < 40).length, 10);
  near(close(40).length, 525, 3);
  for (const name of ['Wasat', 'Asellus Australis', 'Wolf 359', 'Van Maanen’s Star', 'Teegarden’s Star', 'Ainalrami', 'K2-240', 'K2-155', 'TOI-5082', 'WASP-47']) assert.ok(seesUs(called(name), year), name);
  for (const name of ['Regulus', 'Spica', 'Antares', 'Aldebaran', 'TRAPPIST-1', 'Ross 128', 'Tau Ceti']) if (called(name)) assert.ok(!seesUs(called(name), year), name);
});

/** Where the Sun is by the short formula of the Astronomical Almanac, in degrees along its path, for the equinox of the day. Good to 0.01 degrees until 2050. */
function sunAlong(ms) {
  const n = (ms - Date.UTC(2000, 0, 1, 12)) / DAY,
    g = (357.528 + 0.9856003 * n) * RAD;
  return 280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
}
test('its day is the one on which the star is opposite to the Sun', () => {
  for (const name of ['Wasat', 'Asellus Australis', 'Wolf 359', 'Van Maanen’s Star', 'Ainalrami', 'K2-240']) {
    const star = called(name),
      c = crossingOf(star, NOW),
      dir = aimAt(star, 2027),
      [s, k] = [Math.sin(23.4393 * RAD), Math.cos(23.4393 * RAD)],
      along = Math.atan2(dir[1] * k + dir[2] * s, dir[0]) * DEG + 0.013969 * (yearOf(c.ms) - 2000), // for the equinox of the day
      off = ((((sunAlong(c.ms) - along - 180) % 360) + 540) % 360) - 180;
    near(off, 0, 0.02, name);
    assert.ok(c.ms > NOW && c.ms < NOW + 1.01 * YEAR, name);
    near(crossingOf(star, c.ms + DAY).ms - c.ms, YEAR, 0.1 * DAY, `${name} a year later`);
    near(crossingOf(star, c.ms - 6e4).ms, c.ms, 6e4, `${name} right before it`);
    near(c.by, -offAt(star, yearOf(c.ms)), 2e-3, `${name}: whoever is below the plane sees the Earth above the middle`);
  }
});

test('right through the middle it takes 13 hours, and close to the edge much less', () => {
  const dir = unit(earth(Date.UTC(2027, 5, 20))),
    c = crossingOf({ dir }, NOW);
  near(c.by, 0, 0.01);
  near(c.hours, (2 * (SUN_R + 6371)) / 29.3 / 3600, 0.1);
  near(len(inFront('earth', c, c.enters).concat(0)), 1 + SIZES.earth, 0.002);
  near(len(inFront('earth', c, c.leaves).concat(0)), 1 + SIZES.earth, 0.002);
  assert.ok(inFront('earth', c, c.enters)[0] < 0 && inFront('earth', c, c.leaves)[0] > 0, 'from left to right, with north at the top');
  const [x, y] = inFront('moon', c, c.ms);
  assert.ok(Math.hypot(x, y) < 0.6, 'the Moon is never far from it');
  assert.equal(crossingOf(called('Sirius'), NOW).hours, 0);
});

test('the Sun gets dimmer by a hundredth of a percent', () => {
  // Added up over the face of the Sun, spot by spot.
  const light = r => (r < 1 ? 1 - 0.6 * (1 - Math.sqrt(1 - r * r)) : 0),
    all = Math.PI * (1 - 0.6 / 3),
    sum = (far, k, n = 400) => {
      let gone = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const [x, y] = [i, j].map(v => ((v + 0.5) / n) * 2 - 1);
          if (x * x + y * y < 1) gone += light(Math.hypot(far + x * k, y * k)) * ((2 * k) / n) ** 2;
        }
      return gone / all;
    };
  for (const far of [0, 0.4, 0.8, 0.95, 0.995, 1, 1.004]) near(missing(far, SIZES.earth) * 1e6, sum(far, SIZES.earth) * 1e6, far > 0.98 ? 4 : 0.4, `${far}: millionths`);
  near(missing(0, SIZES.earth) * 1e6, 104.8, 0.5);
  assert.equal(missing(1.01, SIZES.earth), 0);
  const c = crossingOf(called('Wasat'), NOW);
  near(missingAt(c, c.ms) * 1e6, 97, 3);
});

test('some see other planets of ours cross as well', () => {
  const at = Date.UTC(2027, 0, 1),
    poleOf = (key, days) => unit(cross(planet(key, at), planet(key, at + days * DAY))),
    // Where two of those planes meet, both planets pass in front of the Sun.
    meet = key => unit(cross(poleOf('earth', 80), poleOf(key, { venus: 50, mars: 150, jupiter: 900 }[key])));
  for (const key of ['venus', 'mars', 'jupiter']) for (const side of [1, -1]) assert.ok(['earth', key].every(k => crossersFrom(mul(meet(key), side), at).includes(k)), key);
  assert.deepEqual(crossersFrom(ECLIPTIC_UP, at), []);
  // Nobody sees more than three of them (Wells and others 2018).
  let most = 0;
  for (let k = 0; k < 180; k++) most = Math.max(most, crossersFrom(unit(earth(at + k * 2 * DAY)), at).length);
  assert.ok(most >= 2 && most <= 3, `${most}`);
});

test('the light of the crossings is a spiral that comes by each star once a year', () => {
  const plane = planeAt(2027);
  near(dot(plane.x, plane.z), 0, 1e-12);
  near(turnOf(earth(Date.UTC(2026, 8, 24)), plane), 0.002, 0.001, 'in autumn the Earth stands where the Sun does in spring');
  near(turnOf(earth(Date.UTC(2026, 11, 22)), plane), 0.25, 0.003, 'and it goes to where y is');
  for (const name of ['Wolf 359', 'Teegarden’s Star', 'Wasat']) {
    const star = called(name),
      there = crossingOf(star, NOW).ms + star.ly * YEAR; // when its light gets there
    for (const later of [0.1, 0.5, 0.9]) near(cameBy(star, there + later * YEAR), later, 0.012, name);
  }
});

const MARKS = [['wasat', 14], ['asellus-australis', 34], ['wolf-359', 67], ['k2-240', 136], ['ainalrami', 191], ['van-maanens-star', 285], ['teegardens-star', 317]];
test('the film goes through a year of days, and waits for the stars that it tells about', () => {
  for (const marks of [MARKS, MARKS.slice(2, 5), [], [['a', 5], ['b', 9], ['c', 361]]]) {
    const film = filmOf(marks),
      { year, parts, stages, long } = film;
    near(year.at(0), 0, 1e-9);
    near(year.at(parts.disc - parts.year), 365.25, 1e-6);
    let last = -1;
    for (let v = 0; v <= parts.disc - parts.year; v += 1 / 30) {
      assert.ok(year.at(v) >= last, `it goes back at ${v}`);
      last = year.at(v);
    }
    marks.forEach(([key, day], i) => {
      near(year.at(year.marks[i]), day, 0.06, key);
      near(year.at(year.marks[i] + 0.6) - year.at(year.marks[i] - 0.6), 0.45, 0.1, `${key}: it goes slowly through the spot`);
      near(year.when(day), year.marks[i], 0.12);
    });
    assert.ok(stages.every(([, from, best], i) => from >= (stages[i - 1]?.[1] ?? 0) && best >= from && best <= (stages[i + 1]?.[1] ?? long)), 'in order');
    if (marks === MARKS) stages.forEach(([key, from], i) => assert.ok((stages[i + 1]?.[1] ?? long) - from >= 2.4, `${key} is there for too short a time`));
    assert.equal(stageAt(film, 0), 'midnight');
    assert.equal(stageAt(film, long), 'first');
    assert.deepEqual([0, parts.year, parts.disc, parts.there].map(u => partAt(film, u)), ['spot', 'year', 'disc', 'there']);
  }
});

test('at midnight the spot stands highest, and nobody has to wait for longer than a day', () => {
  for (const [name, lat, lon] of [['Shanghai', 31.2, 121.4], ['Quito', -0.2, -78.5], ['Sydney', -33.9, 151.2], ['Reykjavik', 64.1, -21.9]])
    for (const now of [NOW, NOW + 7.3 * 36e5, NOW + 100.6 * DAY]) {
      const place = { lat, lon },
        ms = midnightOf(place, now),
        high = t => lookToward(place, unit(earth(t)), t).el;
      assert.ok(ms >= now - 7.2e6 && ms <= now + 22 * 36e5, name);
      assert.ok(high(ms) >= high(ms - 9e5) - 0.02 && high(ms) >= high(ms + 9e5) - 0.02, name);
    }
});

test('an address says which part, which day or which star', () => {
  for (const [what, page] of [['', {}], ['spot', { part: 'spot' }], ['disc', { part: 'disc' }], ['jan-9', { day: [1, 9] }], ['feb-29', { day: [2, 29] }], ['wasat', { star: 'wasat' }], ['teegardens-star', { star: 'teegardens-star' }], ['96-g-psc', { star: '96-g-psc' }]]) {
    assert.deepEqual(readSpotted(what), { part: null, day: null, star: null, ...page }, what);
    assert.equal(spottedWhat(readSpotted(what)), what);
  }
  for (const wrong of ['jan-0', 'feb-30', 'jun-31', 'wasat/2', 'spot/spot', '%20', 'a b', '-', '<b>']) assert.equal(readSpotted(wrong), null, wrong);
  assert.deepEqual(readSpotted(), readSpotted(''));
});

test('a year is said as exactly as anybody can know it', () => {
  const said = { 2031.4: '2030', 1959: '1960', 2459: '2500', 3541: '3500', 6490: '6500', 900.2: 'the year 900', '-1690.6': '1700 BC', '-3': 'the year 10', 24: 'the year 20', '-849': '800 BC', 2306: '2310' };
  for (const [year, words] of Object.entries(said)) assert.equal(roughly(+year), words, year);
});

test('there are words for each stage of the film, and for whatever is different about a city or a star', () => {
  const { stages, parts } = filmOf([['wasat', 14], ['wolf-359', 70]]);
  for (const [key] of stages) assert.ok(key.startsWith('at ') || SAY[key], key);
  for (const key of Object.keys(parts)) assert.ok(PARTS[key]?.length === 2, key);
  const values = { city: 'San Francisco', n: '136', share: '200', star: 'Asellus Australis', ly: '1,100', date: 'February 28, 2027', part: '16,000', much: '900 million', from: 'the year 900', to: '3500 BC' },
    said = [];
  (function look(o, at) {
    if (typeof o.line === 'string') said.push([at, o.line, 62]);
    if (typeof o.why === 'string') said.push([at, o.why, 90]);
    for (const [key, v] of Object.entries(o)) if (typeof v === 'object') look(v, `${at} ${key}`);
  })(SAY, 'say');
  assert.ok(said.length > 30);
  for (const [at, text, most] of said) {
    const full = text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? assert.fail(`${at}: nobody knows {${name}}`));
    if (text) assert.ok(full.length <= most && /^[A-Z0-9{]/.test(text) && /[.?]$/.test(text), `${at}: ${full.length} ${full}`);
  }
});

test('the stars that it tells about are there, each with its own words', () => {
  const plain = name => name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-'),
    names = new Map([...stars, ...hosts()].filter(s => s.name).map(s => [plain(s.name), s]));
  for (const [key, { why, more, here }] of Object.entries(TOLD)) {
    const star = names.get(key);
    assert.ok(star && seesUs(star, 2027) && star.ly > 0, key);
    assert.ok(why.length <= 90 && more.length > 100, key);
    for (const text of [why, more, here ?? why]) assert.ok(/^[A-Z]/.test(text) && text.endsWith('.') && !/[—–]|\d-\d/.test(text), `${key}: ${text}`);
  }
  // What it says about them: the nearest of all, what light left there, planets of ours that cross as well.
  const inside = [...stars, ...hosts()].filter(s => s.ly && seesUs(s, 2027));
  assert.equal(inside.reduce((a, b) => (b.ly < a.ly ? b : a)).name, 'Wolf 359');
  const nearer = stars.filter(s => s.ly && s.ly < names.get('wolf-359').ly).map(s => s.name);
  assert.ok(nearer.every(name => /Centauri|Barnard|Toliman|Rigil|WISE|Luhman/.test(name)), nearer.join());
  assert.deepEqual(crossersFrom(crossingOf(names.get('k2-240'), NOW).dir, NOW).sort(), ['earth', 'mars', 'mercury']);
});

test('from the card one gets on to other pages', () => {
  for (const [to, name, text] of SPOTTED.more) assert.ok(thingAt(to) && name && text.endsWith('.'), to);
  for (const [url, name, more] of SPOTTED.from) assert.ok(url.startsWith('https://') && name.length <= 25 && more.length <= 26, name);
});
